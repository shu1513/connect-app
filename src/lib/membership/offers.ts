/**
 * The host's one membership: its switch, its member price and its time (the rulebook's "Setting
 * it up", "Changing the membership" and "Switching the offer off").
 *
 * Two functions that share one calculation: `previewOfferChange` works out what a change would do
 * WITHOUT saving anything, for the page that shows it before the host confirms; `saveOffer` works
 * it out again under the host's calendar lock and saves. The preview returns a short mark of the
 * state it was worked out from, and saving refuses if that mark no longer fits, so the host never
 * confirms one thing and gets another.
 *
 * Why a change cannot be saved is a sentence of the area "membership-refusals" (./refusal-words.ts; plans/171,
 * part 4, piece 4b): the calculation hands it back with its blanks (`why`), saving throws it, and a page that only
 * shows it says it in its reader's language (`membershipRefusedFor`, ./refused.ts, then `refusalSaid`).
 */
import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { MembershipOffer } from "@/db/schema";
import { readLengths } from "@/lib/booking/rules";
import type { Tx } from "@/lib/payments/operations";
import { stripeConfigured } from "@/lib/payments/stripe";
import { identityState } from "@/lib/safety/identity";
import { ID_CHECK_REFUSALS } from "@/lib/safety/identity-words";
import { membershipsOnFor } from "@/lib/safety/switches";
import { giveUpInStep, letHoldGo } from "./charge";
import { queueLowerPriceEmail, queueOfferOffEmail } from "./emails";
import { endInvitation } from "./join";
import { agreedInOtherMoney, agreedMoney, lockCalendar, lockMembership, lockMonth } from "./locks";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { hostMinutes } from "./room";
import { lengthFor, loweredMembers, MembershipError, monthTotalCents, NO_MORE_OFFER, offerWhy, refusalOf, why, whyText, type Why } from "./rules";

const NO = MEMBERSHIP_REFUSALS;

type Reader = Pick<typeof db, "select">;

export type OfferInput = { on: boolean; pricePer15Cents: number; includedMinutes: number };

export type OfferChange = {
  /** Why this cannot be saved, in English words for the host, or null. */
  problem: string | null;
  /**
   * The same as its sentence with its blanks, or null: `refusalOf(why)` is the refusal saving throws, and
   * `refusalSaid(membershipRefusedFor(refusalOf(why), language), language)` says it in a reader's language
   * (./refused.ts, src/words/said.ts).
   */
  why: Why | null;
  /** The price or the time of the membership changes (or it is set up for the first time). */
  termsChanged: boolean;
  switchingOn: boolean;
  switchingOff: boolean;
  /** Members whose own price goes down for good, from their next month. */
  lowered: Array<{ membershipId: string; fromPricePer15Cents: number; toPricePer15Cents: number; minutes: number }>;
  /** What those members together pay less a month. */
  lessPerMonthCents: number;
  /** The memberships of open invitations (and of joinings still at the card step) that are taken back, so the page can name them. */
  invitationsTakenBack: string[];
  /** When switching off: members whose month has started. It goes on, their renewal is stopped, and they are paused when it ends. */
  renewalsStopping: string[];
  /** When switching off: members with a payment still open, who are paused at once. */
  pausedAtOnce: string[];
  /** The state this was worked out from. Saving takes it back and refuses if it no longer fits. */
  mark: string;
};

export async function offerOfHost(reader: Reader, hostId: string): Promise<MembershipOffer | null> {
  const [offer] = await reader.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId));
  return offer ?? null;
}

/** The one calculation. Reads only; the saving step runs it again under the calendar lock. */
async function workOut(reader: Reader, hostId: string, input: OfferInput): Promise<OfferChange & { current: MembershipOffer | null; /** The money of her price: her member price is in it too (plans/182, rule 1). */ money: string }> {
  const current = await offerOfHost(reader, hostId);
  const [profile] = await reader.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents, priceCurrency: schema.hostProfiles.priceCurrency, status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const [settings] = await reader.select({ payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  const members = await reader
    .select({ id: schema.memberships.id, status: schema.memberships.status, own: schema.memberships.ownPricePer15Cents, minutes: schema.memberships.ownMinutes, inviteId: schema.memberships.inviteId, offerId: schema.memberships.offerId, moreOfferId: schema.memberships.moreOfferId, stopped: schema.memberships.offerStoppedAt, monthId: schema.memberships.currentMonthId, monthStatus: schema.membershipMonths.status, agreedIn: schema.membershipAgreements.currency })
    .from(schema.memberships)
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    // (What each member agreed to last says the money of their own price: locks.ts, `agreedMoney`.)
    .leftJoin(schema.membershipAgreements, eq(schema.membershipAgreements.id, schema.memberships.agreementId))
    .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.status, ["invited", "joining", "active", "unpaid"])))
    .orderBy(schema.memberships.id);
  const hours = await hostMinutes(reader, hostId);
  const open = await membershipsOnFor(hostId, reader);

  // Switching off keeps the price and the time as they are; only the switch moves.
  const price = input.on || !current ? input.pricePer15Cents : current.pricePer15Cents;
  const minutes = input.on || !current ? input.includedMinutes : current.includedMinutes;
  const switchingOn = input.on && !(current?.on ?? false);
  const switchingOff = !input.on && (current?.on ?? false);
  // Her member price is in the money of her price (plans/182, rule 1). A membership written in another money (only
  // after the money of her price changed, part 11) is a membership with other terms: its numbers are never compared
  // with the new ones, and no member's price is "lowered" from one money into another.
  const money = profile?.priceCurrency ?? current?.currency ?? "usd";
  const otherMoney = Boolean(current) && current!.currency !== money;
  const termsChanged = input.on && (!current || otherMoney || price !== current.pricePer15Cents || minutes !== current.includedMinutes);
  const onlyLowersThePrice = Boolean(current) && !otherMoney && input.on && !switchingOn && minutes === current!.includedMinutes && price <= current!.pricePer15Cents;

  let problem: Why | null = null;
  if (!profile) problem = why(NO.noHostPage);
  else if (!input.on && !current) problem = why(NO.nothingToSwitchOff);
  else if (input.on) {
    // (Her shortest call is asked about when the time included is set or changed, never for a membership that is
    // only kept as it is or made cheaper.)
    const settingTime = switchingOn || !current || minutes !== current.includedMinutes;
    const [calendar] = settingTime ? await reader.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)) : [];
    const offered = readLengths(calendar?.lengths ?? "");
    problem = offerWhy({ pricePer15Cents: price, includedMinutes: minutes, regularPricePer15Cents: profile.pricePer15Cents, shortestCallMinutes: offered.length > 0 ? Math.min(...offered) : null, currency: money });
    if (!problem && (!settings?.payoutsReady || !stripeConfigured())) problem = why(NO.payoutsNotReady);
    // Switching a membership on is for a host whose page is approved. (One that is already on can still be looked after while her page waits: a lower price, or switching it off.)
    if (!problem && (switchingOn || !current) && profile.status !== "approved") problem = why(NO.pageNotApproved);
    // A member's booking is fixed with no yes from her, and a member pays every month: only a host who has passed the
    // identity check switches a membership on (plans/82-id-check-before-the-first-call.md).
    // (The sentence stands among what the identity check refuses with, the area "id-check-refusals": a sentence stands once.)
    if (!problem && (switchingOn || !current) && !(await identityState(hostId, reader)).passed) problem = why(ID_CHECK_REFUSALS.beforeMembership);
    // While memberships are not open for this host she can still look after what exists: lower her price, or switch her membership off.
    if (!problem && !open && !onlyLowersThePrice) problem = why(NO.notOpenNow);
    // An offer that does not fit even once is refused. A lower price can always be saved: it promises nobody a new place.
    if (!problem && (switchingOn || !current || minutes !== current.includedMinutes) && hours < minutes) {
      problem = why(NO.hoursTooFew, { ...lengthFor("offered", hours), ...lengthFor("member", minutes) });
    }
  }

  const paying = members.filter((member) => member.status === "active" || member.status === "unpaid");
  // Each member by the money THEY agreed to, not by the money of her old offer (plans/182, part 11): after a move
  // her offer is in her new money from her first save on, while a member from before still has a price in the old
  // one. Mia's A$20.00 is never "above" a member price of US$15.00, on the first save or on any later one.
  const lowered = input.on && !otherMoney ? loweredMembers(paying, price, money) : [];
  const mark = createHash("sha256")
    // (The money is part of what she confirms: plans/182, part 7. Named only when it is not US dollars, so every mark of today stays what it is.)
    .update(JSON.stringify({ ...(money === "usd" ? {} : { money }), confirms: [input.on, price, minutes], current: current ? [current.on, current.pricePer15Cents, current.includedMinutes, current.version] : null, regular: profile?.pricePer15Cents ?? null, hours, open, members: members.map((member) => [member.id, member.status, member.own, member.minutes, member.inviteId, member.offerId, member.moreOfferId, member.stopped?.getTime() ?? null, member.monthId, member.monthStatus]) }))
    .digest("hex")
    .slice(0, 24);
  return {
    current,
    money,
    problem: problem ? whyText(problem) : null,
    why: problem,
    termsChanged,
    switchingOn,
    switchingOff,
    lowered,
    lessPerMonthCents: lowered.reduce((sum, member) => sum + monthTotalCents(member.fromPricePer15Cents - member.toPricePer15Cents, member.minutes), 0),
    invitationsTakenBack: termsChanged || switchingOff ? members.filter((member) => member.status === "invited" || member.status === "joining").map((member) => member.id) : [],
    // A payment that is still open (a renewal just written down, or one being tried again) is cancelled; a month that has started goes on.
    renewalsStopping: switchingOff ? paying.filter((member) => member.monthStatus !== "to_pay").map((member) => member.id) : [],
    pausedAtOnce: switchingOff ? paying.filter((member) => member.monthStatus === "to_pay").map((member) => member.id) : [],
    mark,
  };
}

/** What saving this would do, without saving anything: for the page that shows it before the host confirms. */
export async function previewOfferChange(hostId: string, input: OfferInput): Promise<OfferChange> {
  const { current, ...change } = await workOut(db, hostId, input);
  void current;
  return change;
}

/**
 * Saves the host's membership, with everything the change means, in one step:
 *   - open invitations are taken back when the price or the time changes, or the membership is
 *     switched off (an invitation is for the membership as it stood), and a joining or resuming
 *     that is still at the card step is undone;
 *   - members whose own price is higher than a new, lower member price get the lower price for
 *     good, from the next month that is written down for them, and are told;
 *   - switching off pauses at once a member whose payment is still open (it is cancelled). A
 *     member whose month has started goes on to its end; their renewal is stopped, and only they
 *     can take that back, once the membership is on again. An open offer of less time is closed.
 */
export async function saveOffer(hostId: string, input: OfferInput, mark: string, now: Date = new Date()): Promise<OfferChange> {
  const saved = await db.transaction(async (tx) => {
    await lockCalendar(tx, hostId);
    const { current, money, ...change } = await workOut(tx, hostId, input);
    if (change.why) throw refusalOf(change.why);
    if (mark !== change.mark) throw new MembershipError(NO.changedMeanwhile);

    const price = input.on || !current ? input.pricePer15Cents : current.pricePer15Cents;
    const minutes = input.on || !current ? input.includedMinutes : current.includedMinutes;
    const version = (current?.version ?? 0) + (change.termsChanged || !current ? 1 : 0);
    await tx
      .insert(schema.membershipOffers)
      .values({ hostId, on: input.on, pricePer15Cents: price, currency: money, includedMinutes: minutes, version, updatedAt: now })
      // (Switching off keeps the price as it is, and so its money.)
      .onConflictDoUpdate({ target: schema.membershipOffers.hostId, set: { on: input.on, pricePer15Cents: price, ...(input.on ? { currency: money } : {}), includedMinutes: minutes, version, updatedAt: now } });

    const letGo = await applyToMembers(tx, hostId, change, now);
    await lowerPrices(tx, change.lowered, version, money, now);
    return { change, letGo };
  });
  for (const monthId of saved.letGo) {
    await letHoldGo(monthId, now).catch((error) => console.error(`[membership] could not let go of month ${monthId} yet; the helper will retry`, error));
  }
  return saved.change;
}

/**
 * What a change of her membership means for the people in it, in the step that saves the change: the part that
 * `saveOffer` and a switching off with a move (`switchOffForMoneyChange`) have in common, so that there is one
 * copy of it. The caller holds the host's calendar lock. Gives back the months whose open payment is cancelled
 * at Stripe once the step is saved.
 */
async function applyToMembers(tx: Tx, hostId: string, what: { termsChanged: boolean; switchingOff: boolean; /** Switched off because the money of her price changes: a member is not told that they can keep theirs. */ moneyChanges?: boolean }, now: Date): Promise<string[]> {
  // Every membership this touches is locked first, in one order; their months only after.
  const touched = await tx
    .select({ id: schema.memberships.id })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.status, ["invited", "joining", "active", "unpaid"])))
    .orderBy(schema.memberships.id);
  const locked = [];
  for (const { id } of touched) locked.push(await lockMembership(tx, id));

  const letGo: string[] = [];
  for (const membership of locked) {
    if (what.termsChanged || what.switchingOff) {
      if (membership.status === "joining" && membership.currentMonthId) {
        // Still at the card step under the old terms: undone, and its payment cancelled after this step.
        const month = await lockMonth(tx, membership.currentMonthId);
        if (await giveUpInStep(tx, { membership, month }, "card_step", now)) letGo.push(month.id);
        const after = await lockMembership(tx, membership.id);
        if (after.status === "invited") await endInvitation(tx, after, "taken_back", now);
      } else if (membership.status === "invited") {
        await endInvitation(tx, membership, "taken_back", now);
      }
    }
    if (what.switchingOff && (membership.status === "active" || membership.status === "unpaid") && membership.currentMonthId) {
      const month = await lockMonth(tx, membership.currentMonthId);
      if (month.status === "to_pay") {
        // A payment that is still open: cancelled, and the member paused at once.
        if (await giveUpInStep(tx, { membership, month }, "given_up", now, "offer_off")) letGo.push(month.id);
      } else {
        // (A member the move already stopped, whose price is in another money than her membership of today,
        // keeps that stop and its email, plans/182, part 11: not told a second time, and never that they can
        // keep theirs.)
        if (membership.offerStoppedAt && (await agreedInOtherMoney(tx, membership))) continue;
        // A month that has started goes on to its end. Its renewal is stopped, with a mark of its own that only
        // the member can take back ("Keep my membership", once the membership is on again): switching it
        // on again charges nobody by itself. An open offer of less time is closed, and so is one of more time.
        await tx
          .update(schema.memberships)
          .set({ offerStoppedAt: now, offerId: null, offerMonthId: null, offeredMinutes: null, offeredAt: null, ...NO_MORE_OFFER, updatedAt: now })
          .where(eq(schema.memberships.id, membership.id));
        if (month.endsAt) await queueOfferOffEmail(tx, membership, month.endsAt, now, what.moneyChanges === true);
      }
    }
  }
  return letGo;
}

/**
 * Her membership is switched off because the money of her price changes (plans/182-a-hosts-own-currency.md, part
 * 11): Tom moves from Sydney to London, where only US dollars can be paid, and his membership is in Australian
 * dollars. Called inside the step that makes the move, which holds his calendar lock. It does exactly what his
 * own "switch off" does (`saveOffer`): open invitations are taken back, a joining at its card step is undone, a
 * member whose payment is still open is paused at once, and a member whose month has started keeps it to its end
 * with the renewal stopped and is told by the email that exists (without its sentence about keeping the
 * membership: that member cannot keep one in another money). Nobody's price is touched and nothing is turned
 * into another money: he saves a member price in his new money himself, and each member agrees to it afresh.
 *
 * Called AFTER the step has written the new money of his price: a member who is paused at once is told by email
 * what resuming gives, and that is read from the money of his price as it stands in this step (locks.ts,
 * `agreedInOtherMoney`).
 *
 * Nothing happens when he has no membership that is on. A payment that was still open is cancelled at Stripe by
 * the helper within minutes (jobs.ts): this step cannot ask Stripe before it is saved.
 */
export async function switchOffForMoneyChange(tx: Tx, hostId: string, now: Date): Promise<void> {
  // (Held by the caller already; taken again costs nothing, and nothing here is done without it.)
  await lockCalendar(tx, hostId);
  const current = await offerOfHost(tx, hostId);
  if (!current?.on) return;
  // Only the switch moves: the price, its money, the time and the version stay as they are, as when she switches it off herself.
  await tx.update(schema.membershipOffers).set({ on: false, updatedAt: now }).where(eq(schema.membershipOffers.hostId, hostId));
  await applyToMembers(tx, hostId, { termsChanged: false, switchingOff: true, moneyChanges: true }, now);
}

/** A lower member price: each member's own price goes down for good, with a line of its own on record and an email. */
async function lowerPrices(tx: Tx, lowered: OfferChange["lowered"], offerVersion: number, currency: string, now: Date): Promise<void> {
  for (const change of lowered) {
    // Never from one money into another (plans/182, part 11): asked again here, in the step that writes it.
    const [before] = await tx.select({ agreementId: schema.memberships.agreementId }).from(schema.memberships).where(eq(schema.memberships.id, change.membershipId));
    if (!before || (await agreedMoney(tx, before)) !== currency) continue;
    const [member] = await tx
      .update(schema.memberships)
      .set({ ownPricePer15Cents: change.toPricePer15Cents, updatedAt: now })
      // Still a paying member under the lock (an account can be closed at any moment), and still at a higher price.
      .where(and(eq(schema.memberships.id, change.membershipId), inArray(schema.memberships.status, ["active", "unpaid"]), sql`${schema.memberships.ownPricePer15Cents} > ${change.toPricePer15Cents}`))
      .returning();
    if (!member) continue;
    const [last] = await tx.select({ number: sql<number>`coalesce(max(${schema.membershipMonths.number}), 0)::int` }).from(schema.membershipMonths).where(eq(schema.membershipMonths.membershipId, member.id));
    // No new agreement is needed (the one the member ticked allows a lower price for the same time); this line says from which month it applies.
    await tx.insert(schema.membershipAgreements).values({ membershipId: member.id, requestId: randomUUID(), kind: "price_lowered", offerVersion, pricePer15Cents: change.toPricePer15Cents, currency, minutes: change.minutes, firstMonthNumber: last.number + 1, at: now });
    const [open] = member.currentMonthId ? await tx.select({ status: schema.membershipMonths.status, totalCents: schema.membershipMonths.totalCents, endsAt: schema.membershipMonths.endsAt }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, member.currentMonthId)) : [];
    // An offer of less time whose month has just ended without an answer: this member is paused within minutes, and is
    // told so then. An email that calls the offer open, or promises a next month, would be wrong.
    if (member.offerId && open?.endsAt && open.endsAt <= now) continue;
    // A month whose payment is still open keeps the amount it was written down with, whatever the member's price was in between.
    await queueLowerPriceEmail(tx, member, { fromPricePer15Cents: change.fromPricePer15Cents, toPricePer15Cents: change.toPricePer15Cents, currency, minutes: change.minutes, offerVersion, openMonthCents: open?.status === "to_pay" ? open.totalCents : null });
  }
}
