/**
 * The cards a person keeps in their account for calls (plans/121-saved-cards.md). A card is saved at a call's
 * card step, under a wording that says so (`cardStaysInAccount`), and the next call uses it with nothing typed.
 *
 * Every step that looks at a card or changes it takes the card's lock first (`lockCard`, the one lock all card
 * steps share): asking for a call with a card, removing it, and deleting it at Stripe. So one of two steps that
 * meet always comes first, and the other sees what it did.
 */
import { and, desc, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { db, schema } from "@/db";
import type { SavedCard } from "@/db/schema";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { lockCard } from "@/lib/membership/cards";
import type { Tx } from "@/lib/payments/operations";
import { stripe, stripeConfigured } from "@/lib/payments/stripe";
import { words } from "@/words/areas";
import { cardAllowedForPayAfter } from "./now-rules";
import { isUuid } from "./rules";
import { cardExpired, cardsShown, MAX_SAVED_CARDS, type CardShown } from "./saved-card-rules";

const inList = (userId: string) => and(eq(schema.savedCards.userId, userId), isNull(schema.savedCards.removedAt));

/** Already gone at Stripe is what a delete wanted. */
/**
 * Deletes a card at Stripe. A card that is gone there already is fine: a booking's clean-up and the pass over the
 * saved cards can both come by the same card. Stripe names no code for "not attached to a customer", so after any
 * other refusal it is asked whether the card still hangs on a customer; only if it does is the refusal passed on.
 */
export async function detachCard(paymentMethodId: string): Promise<void> {
  try {
    await stripe().paymentMethods.detach(paymentMethodId);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "resource_missing" || code === "payment_method_unexpected_state") return;
    const now = await stripe()
      .paymentMethods.retrieve(paymentMethodId)
      .catch(() => null);
    if (now && now.customer === null) return;
    throw error;
  }
}

/**
 * A card that looks expired: Stripe is asked whether the bank has renewed it (a bank can give a card a new date,
 * and Stripe then knows it). If so the new date is written down. `asked`: Stripe answered. Without its answer
 * the card stays as it was, and nothing is concluded from its date.
 */
async function renewedOrSame(card: SavedCard): Promise<{ card: SavedCard; asked: boolean }> {
  if (!stripeConfigured()) return { card, asked: false };
  try {
    const now = (await stripe().paymentMethods.retrieve(card.stripePaymentMethodId)).card;
    if (!now) return { card, asked: false };
    if (now.exp_month === card.expMonth && now.exp_year === card.expYear) return { card, asked: true };
    const [fresh] = await db
      .update(schema.savedCards)
      .set({ expMonth: now.exp_month, expYear: now.exp_year, last4: now.last4, brand: now.brand })
      .where(eq(schema.savedCards.id, card.id))
      .returning();
    return { card: fresh ?? card, asked: true };
  } catch {
    return { card, asked: false };
  }
}

/** How long one pass over the saved cards may take (`deleteLeftCards`). */
const SWEEP_MS = 20_000;

/** The person's cards, the one used first on top; one that looks expired as Stripe knows it now (a bank renews cards). */
async function freshCardsOf(userId: string, now: Date): Promise<SavedCard[]> {
  const cards = await db.select().from(schema.savedCards).where(inList(userId)).orderBy(desc(schema.savedCards.usedFirstAt), desc(schema.savedCards.savedAt));
  const fresh: SavedCard[] = [];
  for (const card of cards) fresh.push(cardExpired(card, now) ? (await renewedOrSame(card)).card : card);
  return fresh;
}

/**
 * The person's cards as a page shows them, the one used first on top. `language`: the reader's, for each card's
 * name ("Visa ending 4242": plans/171, piece 2h); English for a caller that names none (the check scripts).
 */
export async function savedCardsOf(userId: string, now: Date, language: Language = ENGLISH): Promise<CardShown[]> {
  return cardsShown(words(language, "small"), await freshCardsOf(userId, now), now, language);
}

/**
 * The same list for a call now (plans/151-call-now-starts-at-accept.md, part 5), and which of the cards cannot pay
 * for one: a prepaid card, or one whose kind Stripe did not name (`cardAllowedForPayAfter`). Only so that the box
 * does not offer them: the card is judged again, from what Stripe says then, when the request is made.
 *
 * `language`: the reader's, for each card's name. The box of a call now hands none yet and so says English
 * (plans/171, piece 2j moves that box).
 */
export async function savedCardsForNow(userId: string, now: Date, language: Language = ENGLISH): Promise<{ cards: CardShown[]; notForNow: string[] }> {
  const fresh = await freshCardsOf(userId, now);
  return { cards: cardsShown(words(language, "small"), fresh, now, language), notForNow: fresh.filter((card) => !cardAllowedForPayAfter(card.funding)).map((card) => card.id) };
}

/**
 * A card was typed at a call's card step, under a wording that says it is kept: it joins the person's cards, and
 * is used first from now on. Called under the card's lock, in the step that learns the booking's card.
 *
 * The same card typed again (Stripe gives a card's number one mark, and makes a new copy each time it is typed):
 * the copy typed now takes the older one's place, since it may carry the new date of a renewed card. The older
 * copy is treated like a card the person removed. With `MAX_SAVED_CARDS` in the list already, the card is not
 * saved: it is then a card of its call only, and is deleted after it as such cards always were.
 */
export async function keepCard(tx: Tx, input: { userId: string; paymentMethodId: string; card: Stripe.PaymentMethod.Card | null | undefined; version: string; now: Date }): Promise<void> {
  if (!input.card) return;
  // One at a time for one person's list: two cards saved at the same moment must both see the other.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`saved-cards:${input.userId}`}))`);
  const [known] = await tx.select({ id: schema.savedCards.id }).from(schema.savedCards).where(eq(schema.savedCards.stripePaymentMethodId, input.paymentMethodId));
  if (known) return;
  const mark = input.card.fingerprint;
  // The copy typed now takes the place of an older copy of the same card; beside the OTHER cards it needs a free
  // place. (A card that looks expired takes none: it is not offered, and the helper takes it off the list once
  // Stripe has said so.) Looked at before the older copy is touched: without a place, that copy stays as it is.
  const listed = await tx.select().from(schema.savedCards).where(inList(input.userId));
  if (listed.filter((card) => !(mark && card.fingerprint === mark) && !cardExpired(card, input.now)).length >= MAX_SAVED_CARDS) return;
  if (mark) {
    await tx
      .update(schema.savedCards)
      .set({ removedAt: input.now })
      .where(and(inList(input.userId), eq(schema.savedCards.fingerprint, mark)));
  }
  await tx.insert(schema.savedCards).values({
    userId: input.userId,
    stripePaymentMethodId: input.paymentMethodId,
    brand: input.card.brand,
    last4: input.card.last4,
    expMonth: input.card.exp_month,
    expYear: input.card.exp_year,
    funding: input.card.funding ?? null,
    fingerprint: input.card.fingerprint ?? null,
    consentVersion: input.version,
    savedAt: input.now,
    usedFirstAt: input.now,
  });
}

/**
 * The card a request is about to be made with: exactly the one the page showed (point 11 of the plan). Under the
 * card's lock it must be this person's, in their list, and not expired; otherwise null, and nothing is made.
 * Returns Stripe's id of the card.
 */
export async function cardToUse(tx: Tx, input: { userId: string; savedCardId: string; now: Date }): Promise<string | null> {
  if (!isUuid(input.savedCardId)) return null;
  const [seen] = await tx.select({ id: schema.savedCards.stripePaymentMethodId }).from(schema.savedCards).where(and(eq(schema.savedCards.id, input.savedCardId), eq(schema.savedCards.userId, input.userId)));
  if (!seen) return null;
  await lockCard(tx, seen.id);
  const [card] = await tx.select().from(schema.savedCards).where(eq(schema.savedCards.id, input.savedCardId));
  if (!card || card.removedAt || cardExpired(card, input.now)) return null;
  return card.stripePaymentMethodId;
}

/** Whether this card has left someone's cards (removed, expired, or replaced by a newer copy): such a card is used for nothing new. Asked under the card's lock. */
export async function leftACardList(tx: Tx, paymentMethodId: string): Promise<boolean> {
  const [card] = await tx.select({ removedAt: schema.savedCards.removedAt }).from(schema.savedCards).where(eq(schema.savedCards.stripePaymentMethodId, paymentMethodId));
  return Boolean(card?.removedAt);
}

/** "Use first": this card is the one a new call uses. False when it is not this person's card, no longer in the list, or expired. */
export async function putCardFirst(userId: string, savedCardId: string, now: Date): Promise<boolean> {
  if (!isUuid(savedCardId)) return false;
  // Not a card that has expired since the page was drawn (the month changed, say): it would not be the one used.
  const [card] = await db.select().from(schema.savedCards).where(and(inList(userId), eq(schema.savedCards.id, savedCardId)));
  if (!card || cardExpired(card, now)) return false;
  const changed = await db.update(schema.savedCards).set({ usedFirstAt: now }).where(and(inList(userId), eq(schema.savedCards.id, savedCardId))).returning({ id: schema.savedCards.id });
  return changed.length > 0;
}

/**
 * "Remove": the card leaves the list at once and is used for nothing new. It is deleted at Stripe when no request
 * or call names it any more (`deleteLeftCards`). `stillNeeded`: a request or a call of the person's still names
 * it, so the page can say that it is deleted after that.
 */
export async function removeCard(userId: string, savedCardId: string, now: Date): Promise<{ removed: boolean; stillNeeded: boolean }> {
  if (!isUuid(savedCardId)) return { removed: false, stillNeeded: false };
  return db.transaction(async (tx) => {
    const [seen] = await tx.select({ id: schema.savedCards.stripePaymentMethodId }).from(schema.savedCards).where(and(inList(userId), eq(schema.savedCards.id, savedCardId)));
    if (!seen) return { removed: false, stillNeeded: false };
    await lockCard(tx, seen.id);
    const gone = await tx.update(schema.savedCards).set({ removedAt: now }).where(and(inList(userId), eq(schema.savedCards.id, savedCardId))).returning({ id: schema.savedCards.id });
    if (gone.length === 0) return { removed: false, stillNeeded: false };
    const [named] = await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.stripePaymentMethodId, seen.id)).limit(1);
    return { removed: true, stillNeeded: Boolean(named) };
  });
}

/**
 * The helper's pass over the saved cards themselves (a booking's clean-up only finds a card through a booking):
 *
 * 0. A card of an account that is closed leaves the list (plans/121-saved-cards.md, decision 10).
 * 1. A card that has expired, and that the bank has not renewed (Stripe is asked, and must answer), leaves the list by itself (decision 9).
 * 2. A card that left the list (removed, expired, or replaced by a newer copy) is deleted at Stripe once no
 *    request or call names it. Looked at under the card's lock, as the last thing before the delete, which
 *    cannot be undone; a step that is about to write this card on a booking finds it marked as gone
 *    (`bookingCardRemoved`) and makes nothing.
 */
export async function deleteLeftCards(now: Date, /** For the check scripts: only this person's cards. */ onlyUserId?: string): Promise<number> {
  const whose = onlyUserId ? eq(schema.savedCards.userId, onlyUserId) : undefined;
  // The helper has other work in the same round (a call that is paid for afterwards is looked at every few
  // minutes): when Stripe is slow, this pass stops and goes on in the next round.
  const began = Date.now();
  const inTime = () => Date.now() - began < SWEEP_MS;
  // The cards of an account that is closed, by its owner or by staff, leave the list: none is used for anything
  // new, and each is deleted at Stripe below once no request or call names it (a call that is still being paid
  // for keeps its card until then). Done here, by the helper, so that it also happens for an account that was
  // closed before this was written, and is repeated if a round fails.
  await db
    .update(schema.savedCards)
    .set({ removedAt: now })
    .where(and(whose, isNull(schema.savedCards.removedAt), sql`exists (select 1 from ${schema.user} where ${schema.user.id} = ${schema.savedCards.userId} and ${schema.user.closedAt} is not null)`));
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const expired = await db
    .select()
    .from(schema.savedCards)
    .where(and(whose, isNull(schema.savedCards.removedAt), or(lt(schema.savedCards.expYear, year), and(eq(schema.savedCards.expYear, year), lt(schema.savedCards.expMonth, month)))))
    // In no fixed order: cards that cannot be dealt with (Stripe refuses, say) never keep the others waiting for ever.
    .orderBy(sql`random()`)
    .limit(25);
  for (const card of expired) {
    if (!inTime()) break;
    // Only on Stripe's own word: if Stripe could not be asked just now, the card waits for the next round.
    const { card: fresh, asked } = await renewedOrSame(card);
    // And only while the row still carries the date Stripe was asked about: a renewal written down meanwhile stands.
    if (asked && cardExpired(fresh, now)) {
      await db
        .update(schema.savedCards)
        .set({ removedAt: now })
        .where(and(eq(schema.savedCards.id, card.id), isNull(schema.savedCards.removedAt), eq(schema.savedCards.expMonth, fresh.expMonth), eq(schema.savedCards.expYear, fresh.expYear)));
    }
  }

  const left = await db
    .select()
    .from(schema.savedCards)
    .where(
      and(
        whose,
        isNotNull(schema.savedCards.removedAt),
        isNull(schema.savedCards.deletedAt),
        // A card a request or a call still names is left out here already, so it never fills the batch. (Checked again under the lock below.)
        sql`not exists (select 1 from ${schema.bookings} where ${schema.bookings.stripePaymentMethodId} = ${schema.savedCards.stripePaymentMethodId})`,
      ),
    )
    .orderBy(sql`random()`)
    .limit(25);
  let deleted = 0;
  for (const card of left) {
    if (!inTime()) break;
    try {
      const free = await db.transaction(async (tx) => {
        await lockCard(tx, card.stripePaymentMethodId);
        const [still] = await tx.select().from(schema.savedCards).where(eq(schema.savedCards.id, card.id)).for("update");
        if (!still || !still.removedAt || still.deletedAt) return false;
        const [named] = await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.stripePaymentMethodId, card.stripePaymentMethodId)).limit(1);
        if (named) return false;
        // From here on no booking takes this card: the line every card step reads says it is gone.
        await tx.update(schema.bookingCards).set({ removedAt: now }).where(eq(schema.bookingCards.stripePaymentMethodId, card.stripePaymentMethodId));
        return true;
      });
      if (!free) continue;
      if (stripeConfigured()) await detachCard(card.stripePaymentMethodId);
      await db.update(schema.savedCards).set({ deletedAt: new Date() }).where(eq(schema.savedCards.id, card.id));
      deleted++;
    } catch (error) {
      console.error(`[saved cards] could not delete card ${card.id} yet; will retry`, error);
    }
  }
  return deleted;
}
