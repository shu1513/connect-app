/**
 * Cards. A card at Stripe belongs to a membership, a booking or a contribution, never two of them, and that has to
 * hold when both sides act at the same instant. So everything that takes or removes a card takes
 * one lock on the card's id first:
 *   - a membership taking a card (when its hold is accepted),
 *   - a booking learning its card (bookings.ts, and the booking job before it removes one),
 *   - the helper removing a membership's retired card.
 *
 * A booking forgets its card when the card is removed, so booking_cards remembers every card a
 * booking ever had. A membership's cards are remembered in membership_cards: the one in use, and
 * the retired ones until (and after) they are removed. A retired card is never used again.
 */
import { and, eq, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MembershipCard } from "@/db/schema";
import { MoneyError, type Tx } from "@/lib/payments/operations";
import { stripe } from "@/lib/payments/stripe";

type Reader = Pick<Tx, "select">;

/** One lock per card, held to the end of the caller's database step. */
export async function lockCard(tx: Tx, paymentMethodId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`card:${paymentMethodId}`}))`);
}

/** The membership's card in use, or null. */
export async function cardInUse(reader: Reader, membershipId: string): Promise<MembershipCard | null> {
  const [card] = await reader.select().from(schema.membershipCards).where(and(eq(schema.membershipCards.membershipId, membershipId), isNull(schema.membershipCards.retiredAt)));
  return card ?? null;
}

/**
 * A membership takes this card as its card in use. Under the card's lock: it must not be, or ever
 * have been, a booking's card, and must not be a card that was retired. Taking a different card
 * than the one in use retires the old one. Throws MoneyError when the card may not be taken.
 */
export async function takeCardForMembership(tx: Tx, membershipId: string, paymentMethodId: string, now: Date): Promise<MembershipCard> {
  await lockCard(tx, paymentMethodId);
  const [booked] = await tx.select({ id: schema.bookingCards.bookingId }).from(schema.bookingCards).where(eq(schema.bookingCards.stripePaymentMethodId, paymentMethodId));
  const [onBooking] = await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.stripePaymentMethodId, paymentMethodId)).limit(1);
  if (booked || onBooking) throw new MoneyError("This card was saved for a booking, so it cannot be a membership's card.");
  // Nor a card that is, or ever was, a contribution's (src/lib/contributions/cards.ts).
  const [contributed] = await tx.select({ id: schema.contributionCards.id }).from(schema.contributionCards).where(eq(schema.contributionCards.stripePaymentMethodId, paymentMethodId));
  if (contributed) throw new MoneyError("This card was saved for a contribution, so it cannot be a membership's card.");
  const [known] = await tx.select().from(schema.membershipCards).where(eq(schema.membershipCards.stripePaymentMethodId, paymentMethodId));
  if (known) {
    if (known.membershipId !== membershipId || known.retiredAt) throw new MoneyError("This card can no longer be used for a membership.");
    return known;
  }
  await tx.update(schema.membershipCards).set({ retiredAt: now }).where(and(eq(schema.membershipCards.membershipId, membershipId), isNull(schema.membershipCards.retiredAt)));
  const [card] = await tx.insert(schema.membershipCards).values({ membershipId, stripePaymentMethodId: paymentMethodId, savedAt: now }).returning();
  return card;
}

/** The membership stops using its card for anything new (it is paused or ended). The card is removed later, when nothing needs it. */
export async function retireCard(tx: Tx, membershipId: string, now: Date): Promise<void> {
  await tx.update(schema.membershipCards).set({ retiredAt: now }).where(and(eq(schema.membershipCards.membershipId, membershipId), isNull(schema.membershipCards.retiredAt)));
}

/**
 * A booking has learned which card it has. Under the card's lock: a card a membership has, and has
 * not removed, is refused (returns false, and nothing is recorded); otherwise the card is
 * remembered as a booking's for good.
 */
export async function bookingCardSeen(tx: Tx, bookingId: string, paymentMethodId: string): Promise<boolean> {
  await lockCard(tx, paymentMethodId);
  const [members] = await tx.select({ id: schema.membershipCards.id }).from(schema.membershipCards).where(and(eq(schema.membershipCards.stripePaymentMethodId, paymentMethodId), isNull(schema.membershipCards.removedAt)));
  if (members) return false;
  // The same for a card a contribution has, and has not removed.
  const [contributed] = await tx.select({ id: schema.contributionCards.id }).from(schema.contributionCards).where(and(eq(schema.contributionCards.stripePaymentMethodId, paymentMethodId), isNull(schema.contributionCards.removedAt)));
  if (contributed) return false;
  await tx.insert(schema.bookingCards).values({ stripePaymentMethodId: paymentMethodId, bookingId }).onConflictDoNothing();
  return true;
}

/**
 * Whether a booking's clean-up has removed this card at Stripe, or is removing it (`bookingMayRemoveCard` marks it
 * first, under the card's lock). Asked under that same lock, after `bookingCardSeen`, by every step that is about
 * to write a card on a booking: a card that is gone is never written down.
 */
export async function bookingCardRemoved(tx: Tx, paymentMethodId: string): Promise<boolean> {
  const [line] = await tx.select({ removedAt: schema.bookingCards.removedAt }).from(schema.bookingCards).where(eq(schema.bookingCards.stripePaymentMethodId, paymentMethodId));
  return Boolean(line?.removedAt);
}

/**
 * A card typed in by hand to pay for a call, which Stripe now keeps for the customer
 * (plans/64-a-card-typed-in-again-is-kept.md): it is written down as the booking's card, the place a booking's
 * saved card is written down, so that it is removed like one when the call is over (`removeSavedCards` in
 * src/lib/booking/jobs.ts) and can never become a membership's or a contribution's card. Under the card's lock,
 * like every step that learns a booking's card. A card a membership or a contribution has stays theirs: nothing
 * is written down then. (The card saved when the call was asked for is still found through the booking's card
 * set-up at Stripe, and is removed with this one.)
 *
 * A customer can pay one call with the saved card of another of their bookings (Stripe lets a customer use any
 * card it keeps for them). Two bookings then name one card: see `bookingMayRemoveCard`. A card that another
 * booking's clean-up has already removed, or is removing, is not written down: it is gone.
 */
export async function keepTypedCardForCall(tx: Tx, callId: string, paymentMethodId: string): Promise<void> {
  const [booking] = await tx.select({ id: schema.bookings.id, stripePaymentMethodId: schema.bookings.stripePaymentMethodId }).from(schema.bookings).where(eq(schema.bookings.callId, callId));
  if (!booking || booking.stripePaymentMethodId === paymentMethodId) return;
  if (!(await bookingCardSeen(tx, booking.id, paymentMethodId))) return;
  if (await bookingCardRemoved(tx, paymentMethodId)) return;
  await tx.update(schema.bookings).set({ stripePaymentMethodId: paymentMethodId }).where(eq(schema.bookings.id, booking.id));
}

/**
 * The booking job is about to remove this card at Stripe. False means: leave it. A membership has it; or another
 * booking still names it as its card (plans/65-approve-with-the-saved-card.md): that booking may still need it
 * for more time during its call, and its own clean-up removes the card when it is over. Looked at under the
 * card's lock, which every step that writes a card on a booking takes too.
 *
 * A booking whose card step is not finished names its card only at Stripe so far, and is not seen here. If this
 * clean-up removes the card first, that booking's card step finds it marked as removed and ends the request
 * (`bookingCardRemoved` in `finishCardStep`), so no booking ever names a card that is gone.
 */
export async function bookingMayRemoveCard(tx: Tx, bookingId: string, paymentMethodId: string, now: Date): Promise<boolean> {
  if (!(await bookingCardSeen(tx, bookingId, paymentMethodId))) return false;
  // A card the person keeps in their account (plans/121-saved-cards.md) is not a card of one booking: it stays
  // while it is in their list. (The booking forgets it all the same; a card that left the list is deleted below,
  // or by the pass over the saved cards themselves, `deleteLeftCards`.)
  const [kept] = await tx.select({ id: schema.savedCards.id }).from(schema.savedCards).where(and(eq(schema.savedCards.stripePaymentMethodId, paymentMethodId), isNull(schema.savedCards.removedAt)));
  if (kept) return false;
  const [other] = await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(and(eq(schema.bookings.stripePaymentMethodId, paymentMethodId), ne(schema.bookings.id, bookingId))).limit(1);
  if (other) return false;
  await tx.update(schema.bookingCards).set({ removedAt: now }).where(eq(schema.bookingCards.stripePaymentMethodId, paymentMethodId));
  // A card that left someone's list and is deleted here is marked as gone there too.
  await tx.update(schema.savedCards).set({ deletedAt: now }).where(and(eq(schema.savedCards.stripePaymentMethodId, paymentMethodId), isNull(schema.savedCards.deletedAt)));
  return true;
}

/**
 * Removes retired cards at Stripe once nothing open needs them: no month of the membership is
 * still to be paid or held. Checked under the card's lock, as the last thing before
 * the card is detached, which cannot be undone.
 */
export async function removeRetiredCards(now: Date): Promise<number> {
  const retired = await db
    .select()
    .from(schema.membershipCards)
    .where(
      and(
        isNotNull(schema.membershipCards.retiredAt),
        isNull(schema.membershipCards.removedAt),
        lte(schema.membershipCards.retiredAt, now),
        // Cards that are still needed are left out here already, so they never fill the batch. (Checked again under the lock below.)
        sql`not exists (select 1 from ${schema.membershipMonths} where ${schema.membershipMonths.membershipId} = ${schema.membershipCards.membershipId} and ${schema.membershipMonths.status} in ('to_pay', 'held'))`,
      ),
    )
    .limit(25);
  let removed = 0;
  for (const card of retired) {
    try {
      const free = await db.transaction(async (tx) => {
        await lockCard(tx, card.stripePaymentMethodId);
        const [still] = await tx.select().from(schema.membershipCards).where(eq(schema.membershipCards.id, card.id)).for("update");
        if (!still || !still.retiredAt || still.removedAt) return false;
        const [open] = await tx
          .select({ id: schema.membershipMonths.id })
          .from(schema.membershipMonths)
          // Any month of that membership that is still to be paid or held may be using it (a try in
          // flight has not written the card onto its month yet).
          .where(and(eq(schema.membershipMonths.membershipId, card.membershipId), inArray(schema.membershipMonths.status, ["to_pay", "held"])))
          .limit(1);
        return !open;
      });
      if (!free) continue;
      await stripe()
        .paymentMethods.detach(card.stripePaymentMethodId)
        .catch((error: { code?: string }) => {
          // Already gone at Stripe: that is what we wanted.
          if (error?.code !== "resource_missing" && error?.code !== "payment_method_unexpected_state") throw error;
        });
      await db.update(schema.membershipCards).set({ removedAt: new Date() }).where(eq(schema.membershipCards.id, card.id));
      removed++;
    } catch (error) {
      console.error(`[membership] could not remove retired card ${card.id} yet; will retry`, error);
    }
  }
  return removed;
}
