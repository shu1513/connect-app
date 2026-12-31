/**
 * What follows when a membership is ended at once, and what a bank dispute does.
 *
 * Ending itself is one database step (`endMembership`, state.ts), saved together with whatever
 * caused it. This file is the work after that step: the clean-up, which the helper repeats until
 * all of it is done.
 *
 * Part 1b adds the people who ask for an ending or a pause here (the two stops and their undoing,
 * "Cancel now", the host's own "End membership", the offer of less time).
 */
import { randomUUID } from "node:crypto";
import { cancelsAsOwn } from "@/lib/safety/block-cost";
import { and, eq, gt, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import { readLengths } from "@/lib/booking/rules";
import { reopenForStoppedPayBacks } from "@/lib/disputes/owed-by-hand";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { db, schema } from "@/db";
import type { Membership } from "@/db/schema";
import { blocksMoney } from "@/lib/disputes/status";
import { cancelCall } from "@/lib/payments/cancel";
import { ownPaymentOf } from "@/lib/payments/own";
import { MoneyError, type Tx } from "@/lib/payments/operations";
import { stripe } from "@/lib/payments/stripe";
import { abandonMonth, giveUpInStep, letHoldGo } from "./charge";
import { ACCOUNT_PAUSE, queueLessTimeOfferEmail, queueLessTimeOutcomeEmail, queueMoreTimeAcceptedEmail, queueMoreTimeOfferEmail, queueMoreTimeOutcomeEmail, queueRenewalBackEmail, queueRenewalStoppedEmail } from "./emails";
import { requestOnRecord } from "./fourteen-days";
import { endInvitation, lockPeople, mustBeFreeToAgree, mustBeOpen, stoppedRefusal } from "./join";
import { agreedMoney, lockCalendar, lockForMonth, lockMembership, lockMonth, type LockedMonth } from "./locks";
import { finishIfSettled, owePayBack, setDispute } from "./months";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { fitsMoreTime, wouldKeepPlace } from "./room";
import { afterTheWait, ENDED_BY_DISPUTE, ENDED_BY_HOST, isFrozen, lessTimeWhy, MembershipError, MembershipNotFound, monthTotalCents, moreTimeOpen, moreTimeWhy, NO_MORE_OFFER, refusalOf } from "./rules";
import { switches } from "@/lib/safety/switches";
import { endMessageOf } from "./end-message";
import { endMembership } from "./state";

// Ending at once and pausing (the rulebook's "How the parts connect" hands them over with the clean-up).
export { endMembership, pauseMembership } from "./state";

const months = schema.membershipMonths;

/** Paused because one of its two accounts was paused (plans/53): settled like an ending, and it can be resumed. */
const pausedWithAccount = (membership: Pick<Membership, "status" | "pausedReason">) => membership.status === "paused" && membership.pausedReason === ACCOUNT_PAUSE;
/** A membership that stopped before its time and is tidied up after: ended, or paused with an account. */
const stoppedAtOnce = (membership: Pick<Membership, "status" | "pausedReason">) => membership.status === "ended" || pausedWithAccount(membership);

/**
 * The moment a membership stopped at once: when it ended, or when it was paused with an account,
 * whichever came first (a membership paused that way and ended later stopped at the pause). Null
 * for one that did not stop like that.
 */
function stoppedAt(membership: Pick<Membership, "status" | "pausedReason" | "pausedAt" | "endedAt">): Date | null {
  const paused = (membership.status === "paused" || membership.status === "ended") && membership.pausedReason === ACCOUNT_PAUSE ? membership.pausedAt : null;
  const ended = membership.status === "ended" ? membership.endedAt : null;
  if (paused && ended) return paused < ended ? paused : ended;
  return paused ?? ended;
}

/**
 * THE one place in the clean-up that cancels a membership's upcoming member calls (the rulebook's
 * "How the parts connect"). Part two fills it. In part one there are no member calls, so there is
 * nothing to cancel. Returns whether none is left.
 *
 * `onlyMonthId` keeps it to the calls booked from one month: a cancelling within 14 days is about the first month
 * alone, and must never touch a call of a month that began while it was under way. The clean-up after an ending
 * leaves it out: then every coming call of the membership goes.
 */
export async function cancelUpcomingMemberCalls(membershipId: string, now: Date, onlyMonthId?: string, reason = "the membership ended", upToPeriod?: number): Promise<boolean> {
  const upcoming = await db
    .select({ call: schema.calls, payment: schema.payments })
    .from(schema.payments)
    .innerJoin(months, eq(months.id, schema.payments.monthId))
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(months.membershipId, membershipId), onlyMonthId ? eq(months.id, onlyMonthId) : undefined, upToPeriod === undefined ? undefined : lte(months.period, upToPeriod), eq(schema.payments.kind, "member_call"), isNull(schema.calls.cancelledAt), gt(schema.calls.startsAt, now)));
  let noneLeft = true;
  for (const { call, payment } of upcoming) {
    try {
      // As Connect's cancellation: the money comes back, and with the membership ended it is owed to the card.
      // (Money of a month that is disputed stays set aside until the dispute is won.)
      // One exception (plans/143): the membership ended because the member blocked the host himself. His calls are
      // then his own cancellations, whichever gets to them first, the block's own step or this clean-up.
      // (Every member payment of a coming call is the call's own, or the member's part of a call paid partly with
      // member time, plans/169, rule 18: time added during a call exists only once the call is under way. Such a
      // call is cancelled through its own payment, the card's.)
      const own = payment.extensionId === null ? payment : await ownPaymentOf(call.id);
      await cancelCall({ call, payment: own, by: (await cancelsAsOwn(call)) ? "customer" : "admin", now, reason });
    } catch (error) {
      // A call that started meanwhile is under way: it is left alone and settles in the usual way.
      if (error instanceof MoneyError) continue;
      console.error(`[membership] could not cancel member call ${call.id} of membership ${membershipId}, which has ended or is being cancelled; will retry`, error);
      noneLeft = false;
    }
  }
  return noneLeft;
}

/**
 * A membership that stopped at once before a month's end (it ended, or it was paused with an
 * account): that month's free money is owed back to the card, once, and nothing of it expires.
 * One that stopped only after the month's end changes nothing for that month. The same test is
 * used by the clean-up and by the closing of a month, so the result is the same whichever gets
 * there first. A frozen month is left as it stands. (One pay-back for a month, whatever stopped
 * the membership: paused with an account and ended afterwards is still one.)
 */
export async function owedAfterEnding(tx: Tx, locked: LockedMonth): Promise<void> {
  const { membership, month } = locked;
  const stopped = stoppedAt(membership);
  if (!stopped || !month.endsAt || stopped >= month.endsAt) return;
  if (month.status !== "running" || isFrozen(month) || month.freeCents < 1) return;
  const reason = membership.status === "ended" ? "Your membership ended, so the time you had not used is paid back." : "Your membership was paused because one of the two accounts was paused, so the time you had not used is paid back.";
  await owePayBack(tx, month, { amountCents: month.freeCents, sourceKey: `ending:${month.id}`, reason });
}

/**
 * The clean-up after an ending, or after a pause with an account, safe to run as often as needed:
 * an open payment is cancelled or its hold let go; upcoming member calls are cancelled; free
 * money is owed back. A call under way and money still set aside are left to settle in the usual
 * way. Returns whether it is all done.
 */
export async function cleanUpEnding(membershipId: string, now: Date = new Date()): Promise<boolean> {
  const [membership] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId));
  if (!membership || !stoppedAtOnce(membership) || membership.cleanupDoneAt) return true;
  const paused = pausedWithAccount(membership);
  // An ended membership is over: everything of it is tidied up. A paused one can be resumed, and then has a new
  // period with a month and calls of its own. So after a pause only what belongs to the period that was paused is
  // touched: a clean-up that runs late, beside a resume, must never give up the new month or cancel a new call.
  const ofThisStop = paused ? lte(months.period, membership.period) : undefined;

  const open = await db.select({ id: months.id }).from(months).where(and(eq(months.membershipId, membershipId), inArray(months.status, ["to_pay", "held"]), ofThisStop));
  for (const month of open) await abandonMonth(month.id, paused ? "account_paused" : "ending", now);

  const callsDone = await cancelUpcomingMemberCalls(membershipId, now, undefined, paused ? "the membership was paused" : "the membership ended", paused ? membership.period : undefined);

  const running = await db.select({ id: months.id }).from(months).where(and(eq(months.membershipId, membershipId), eq(months.status, "running"), ofThisStop));
  for (const month of running) {
    await db.transaction(async (tx) => owedAfterEnding(tx, await lockForMonth(tx, month.id)));
  }

  return db.transaction(async (tx) => {
    const locked = await lockMembership(tx, membershipId);
    if (locked.cleanupDoneAt || !stoppedAtOnce(locked)) return true;
    // Only the stop this clean-up was begun for is marked as done: not a later pause of the same membership, which
    // has its own clean-up to come.
    if (pausedWithAccount(locked) !== paused || (paused && (locked.period !== membership.period || locked.pausedAt?.getTime() !== membership.pausedAt?.getTime()))) return false;
    const [stillOpen] = await tx.select({ id: months.id }).from(months).where(and(eq(months.membershipId, membershipId), inArray(months.status, ["to_pay", "held"]), ofThisStop)).limit(1);
    if (stillOpen || !callsDone) return false;
    await tx.update(schema.memberships).set({ cleanupDoneAt: now, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    return true;
  });
}

/** Memberships that ended, or were paused with an account, and whose clean-up is not done: for the helper. */
export async function runEndings(now: Date): Promise<void> {
  const waiting = await db
    .select({ id: schema.memberships.id })
    .from(schema.memberships)
    .where(and(or(eq(schema.memberships.status, "ended"), and(eq(schema.memberships.status, "paused"), eq(schema.memberships.pausedReason, ACCOUNT_PAUSE))), isNull(schema.memberships.cleanupDoneAt)))
    .limit(50);
  for (const membership of waiting) {
    await cleanUpEnding(membership.id, now).catch((error) => console.error(`[membership] could not finish the clean-up of ended membership ${membership.id}; will retry`, error));
  }
}

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

/**
 * Records where the bank's dispute over a month's charge stands (the rulebook's "Disputes"), in
 * one step with the month:
 *   - open or lost: the month is frozen as it stands;
 *   - won: the month goes on from where it stood, and money that is still free is paid back,
 *     because the membership has ended.
 * Whenever this is the first we record of a dispute on this month, whatever its state already is
 * (and again when a new dispute opens after an earlier one was won),
 * the membership the two people have NOW is ended at once, also when the disputed month belongs
 * to an earlier period or to an earlier, ended membership of the same two. It is the one case
 * where an old month changes a membership.
 */
export async function recordMonthDispute(monthId: string, state: "open" | "won" | "lost", now: Date = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const [found] = await tx
      .select({ membershipId: schema.memberships.id, hostId: schema.memberships.hostId, customerId: schema.memberships.customerId })
      .from(months)
      .innerJoin(schema.memberships, eq(schema.memberships.id, months.membershipId))
      .where(eq(months.id, monthId));
    if (!found) return;
    // The calendar lock first: nobody can make a new membership for these two while we look for the live one.
    await lockCalendar(tx, found.hostId);
    const [live] = await tx
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(and(eq(schema.memberships.hostId, found.hostId), eq(schema.memberships.customerId, found.customerId), ne(schema.memberships.status, "ended")));
    const locked = new Map<string, Membership>();
    for (const id of [...new Set([found.membershipId, ...(live ? [live.id] : [])])].sort()) locked.set(id, await lockMembership(tx, id));
    const month = await lockMonth(tx, monthId);

    const { month: marked, first } = await setDispute(tx, month, state, now);
    // Also a NEW dispute on a charge whose earlier dispute was won (a bank can dispute one payment more
    // than once): it ends the membership the two have by then, like the first one did.
    const again = month.dispute === "won" && state !== "won";
    if ((first || again) && live) await endMembership(tx, locked.get(live.id)!, { by: "connect", reason: ENDED_BY_DISPUTE }, now);
    // A stopped pay-back of this month whose line on "Owed by hand" the founder closed while the month was lost
    // (that closing changed nothing here): it is owed again, so its line is open again (plans/127-paid-by-hand.md).
    if (state === "won" && month.dispute === "lost") await reopenForStoppedPayBacks(tx, monthId);
    if (state === "won") {
      if (marked.freeCents > 0 && (marked.status === "running" || marked.status === "closed")) {
        await owePayBack(tx, marked, { amountCents: marked.freeCents, sourceKey: `won:${marked.id}`, reason: "Your membership ended, so the time you had not used is paid back." });
      } else {
        await finishIfSettled(tx, marked, now);
      }
    }
  });
}

/**
 * Asks Stripe where the disputes over a month's charge stand, all of them together, and records
 * it: lost if any is lost, open if any is still with the bank, otherwise won. Stripe is asked
 * once more after recording, so an answer that went stale while we waited is not the last word.
 *
 * Called by Stripe's messages, and by the helper every hour for as long as a month's dispute is
 * open, so that a month can never stay frozen because one message was lost or came out of order.
 */
export async function refreshMonthDispute(monthId: string, now: Date = new Date()): Promise<void> {
  const [month] = await db.select({ intentId: months.stripePaymentIntentId }).from(months).where(eq(months.id, monthId));
  if (!month?.intentId) return;
  let recorded: string | null = null;
  for (let round = 0; round < 3; round++) {
    const disputes = await stripe().disputes.list({ payment_intent: month.intentId, limit: 100 }).autoPagingToArray({ limit: 300 });
    if (disputes.length === 0) break;
    const state = disputes.some((dispute) => dispute.status === "lost") ? "lost" : disputes.some((dispute) => blocksMoney(dispute.status)) ? "open" : "won";
    if (state === recorded) break;
    await recordMonthDispute(monthId, state, now);
    recorded = state;
  }
  // Marked as looked at, so the helper's hourly look goes round all open disputes in turn.
  await db.update(months).set({ updatedAt: now }).where(eq(months.id, monthId));
}

/** For the helper: every month whose dispute is open is asked about again once an hour. */
export async function runDisputeLooks(now: Date): Promise<void> {
  const open = await db
    .select({ id: months.id })
    .from(months)
    .where(and(eq(months.dispute, "open"), lte(months.updatedAt, new Date(now.getTime() - 3_600_000))))
    .orderBy(months.updatedAt)
    .limit(25);
  for (const { id } of open) {
    await refreshMonthDispute(id, now).catch(async (error) => {
      console.error(`[membership] could not ask about the dispute over month ${id}; will retry in an hour`, error);
      // It still takes its turn, so one that keeps failing cannot keep the others from being asked about.
      await db.update(months).set({ updatedAt: now }).where(eq(months.id, id)).catch(() => undefined);
    });
  }
}

// ---------------------------------------------------------------------------
// Part 1b: the people who ask for a stop, a pause or an ending
// ---------------------------------------------------------------------------

// What these steps refuse with: the area "membership-refusals" (./refusal-words.ts), each thrown with its entry, so
// that whoever catches it says it in the reader's language (plans/171, part 4, piece 4b).
const NO = MEMBERSHIP_REFUSALS;
const NOT_FOUND = NO.notFound;
/** No open offer, of less time or of more: whatever closes the one closes the other (the two are never open together). */
const noOffer = { offerId: null, offerMonthId: null, offeredMinutes: null, offeredAt: null, ...NO_MORE_OFFER } as const;

/** The membership with the host's calendar and itself locked, for the person who may act on it. Someone else's and one that does not exist look the same. */
async function lockedFor(tx: Tx, membershipId: string, actor: { as: "member" | "host"; id: string }): Promise<Membership> {
  const [found] = await tx.select({ hostId: schema.memberships.hostId, customerId: schema.memberships.customerId }).from(schema.memberships).where(eq(schema.memberships.id, membershipId));
  if (!found || (actor.as === "member" ? found.customerId : found.hostId) !== actor.id) throw new MembershipError(NOT_FOUND);
  await lockCalendar(tx, found.hostId);
  // The two people before the membership, as everywhere (the steps that pause or close an account take them in that order too).
  await lockPeople(tx, [found.hostId, found.customerId]);
  return lockMembership(tx, membershipId);
}

/**
 * The renewal is stopped: by the member ("Cancel membership", the normal way) or by the host
 * ("Pause after this month"). Nothing else changes: the paid month, its bookings and booking from
 * it all go on, and the membership is paused when the month ends. The two stops are kept apart,
 * and each side can only undo its own.
 *
 * A member who has no running month because a payment failed is paused at once instead, and the
 * open payment is cancelled.
 *
 * `expected` is what the person was shown and said yes to, when the press came from the phone
 * app's host screen (plans/45-phone-apps/13b-a-hosts-memberships.md): the month, and which of the
 * two things the press would do. It is compared once the locks are held: a month that moved on
 * while the question was open (a renewal written down, a payment that went through) is never
 * paused in another way than the one that was agreed to. Nothing is changed then. The website
 * passes none, and behaves as it always has.
 */
export async function stopRenewal(input: { membershipId: string; by: "member" | "host"; actorId: string; expected?: { monthId: string; effect: "now" | "after_month"; /** The offer of less time the screen showed for this member (null: none). Left out: not compared. */ offerId?: string | null }; now: Date }): Promise<void> {
  const { membershipId, by, now } = input;
  const letGo = await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: by, id: input.actorId });
    if (!membership.currentMonthId || !["active", "unpaid"].includes(membership.status)) throw new MembershipError(membership.status === "paused" ? NO.alreadyPaused : NO.cannotCancelNow);
    const month = await lockMonth(tx, membership.currentMonthId);
    // Asked under the locks: neither the month nor what pausing does to it can change between this look and the step below.
    if (input.expected && (input.expected.monthId !== month.id || input.expected.effect !== (month.status === "to_pay" ? "now" : "after_month"))) throw new MembershipError(NO.movedOn);
    // A pause closes an open offer of less time, and "Undo" does not bring it back: so the offer the screen showed
    // (or that it showed none) is part of what was agreed to. One made or replaced since is never closed unseen.
    if (input.expected && input.expected.offerId !== undefined && (membership.offerId ?? null) !== input.expected.offerId) throw new MembershipError(NO.movedOn);
    if (month.status === "to_pay") {
      // No month that has started (a payment being tried again, or a renewal only just written down):
      // paused at once, and the open payment is cancelled. Judged by the month, not by the membership's word for it.
      return (await giveUpInStep(tx, { membership, month }, "given_up", now, by === "member" ? "cancel_now" : "host")) ? month.id : null;
    }
    if (by === "member" ? membership.memberStoppedAt : membership.hostStoppedAt) return null; // pressed twice
    // The member's own cancelling, and the host's pause, both close an open offer of less time.
    await tx
      .update(schema.memberships)
      .set({ ...(by === "member" ? { memberStoppedAt: now } : { hostStoppedAt: now, pausedReason: null }), ...noOffer, updatedAt: now })
      .where(eq(schema.memberships.id, membershipId));
    if (month.endsAt) await queueRenewalStoppedEmail(tx, membership, by, month.endsAt, now);
    return null;
  });
  if (letGo) await letHoldGo(letGo, now).catch((error) => console.error(`[membership] could not let go of month ${letGo} yet; the helper will retry`, error));
}

/**
 * "Keep my membership", and the host undoing her pause: strictly before the paid month ends, and
 * only when everything joining needs is true and there is room for this member's next month.
 * Each side clears only its own stop. The member's side has two marks: their own cancelling, and
 * the stop that came when the host switched her membership off; "Keep my membership" clears both,
 * and the host can clear neither. Nothing is charged.
 */
export async function undoStop(input: { membershipId: string; by: "member" | "host"; actorId: string; /** The moment of the host's pause that her screen in the phone app showed. Left out: not compared. */ shownStopAt?: Date; /** The amount of the next month that the member's button showed, in cents (plans/133). */ shownCents?: number; /** Asked from the phone app: only the words of a refusal for a bank dispute differ. */ fromApp?: boolean; now: Date }): Promise<void> {
  const { membershipId, by, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: by, id: input.actorId });
    if (membership.status !== "active" || !membership.currentMonthId) throw new MembershipError(NO.cannotSwitchBack);
    if (!(by === "member" ? membership.memberStoppedAt || membership.offerStoppedAt : membership.hostStoppedAt)) return; // nothing of this side's to undo
    // From the phone app's host screen: "Undo" is for the pause that screen showed. A newer pause of hers (made on
    // the website since) is never undone by a screen that was left open.
    if (by === "host" && input.shownStopAt !== undefined && membership.hostStoppedAt?.getTime() !== input.shownStopAt.getTime()) throw new MembershipError(NO.movedOn);
    // A member's "No thanks" to an offer of less time always stands (the founder's decision): the host cannot undo that
    // pause. The member is paused when the month ends, and can resume later, at the price they had (rules.ts, resumeTerms).
    if (by === "host" && membership.pausedReason === "offer") {
      throw new MembershipError(NO.noThanksStands);
    }
    const [month] = await tx.select({ endsAt: months.endsAt, totalCents: months.totalCents }).from(months).where(eq(months.id, membership.currentMonthId));
    if (!month?.endsAt || afterTheWait(now) >= month.endsAt) throw new MembershipError(NO.monthEnded);
    const offer = await mustBeOpen(tx, membership.hostId, membership.customerId, { forTheHost: by === "host" });
    // A renewal is never promised across two moneys (plans/182-a-hosts-own-currency.md, part 11): what this member
    // agreed to is in another money than her membership of today, so there is no next month to switch back on
    // (close.ts pauses them when this one ends). Refused as while her membership is off: for this member it is.
    // They resume afterwards, at her member price of that day.
    if ((await agreedMoney(tx, membership)) !== offer.currency) throw new MembershipError(by === "host" ? NO.renewalNotBack : NO.hostNotOffering);
    // "Keep my membership" is a promise to pay the next month, so it carries the amount its button showed (plans/133:
    // the member may have accepted more time since the page was drawn). Never more than that is agreed to. A button
    // that sends no amount (an app from before this rule) keeps a membership only while its next month costs no more
    // than the month that was paid.
    if (by === "member") {
      const next = monthTotalCents(Math.min(membership.ownPricePer15Cents ?? 0, offer.pricePer15Cents), membership.ownMinutes ?? 0);
      if (input.shownCents === undefined ? next > month.totalCents : !Number.isInteger(input.shownCents) || next > input.shownCents) throw new MembershipError(input.shownCents === undefined ? NO.keepAmountUnseen : NO.keepAmountChanged);
    }
    // Renewals back on is a new promise to pay: it is the member who is looked at, also when the host presses.
    await mustBeFreeToAgree(tx, membership.customerId, { forTheHost: by === "host", forApp: input.fromApp });
    // What still stops the renewal afterwards, if anything. Room is needed only if nothing does.
    const left = by === "member" ? (membership.hostStoppedAt ? (membership.pausedReason === "offer" ? ("declined" as const) : ("host" as const)) : null) : membership.memberStoppedAt ? ("member" as const) : membership.offerStoppedAt ? ("offer_off" as const) : null;
    if (!left && !(await wouldKeepPlace(tx, membership, membership.ownMinutes ?? 0))) {
      throw new MembershipError(by === "member" ? NO.noRoomToKeep : NO.noRoomForNextMonth);
    }
    await tx
      .update(schema.memberships)
      .set({ ...(by === "member" ? { memberStoppedAt: null, offerStoppedAt: null } : { hostStoppedAt: null, pausedReason: null }), updatedAt: now })
      .where(eq(schema.memberships.id, membershipId));
    // The email says how things really stand: with another stop still there, nothing renews, and it names whose stop that is.
    await queueRenewalBackEmail(tx, membership, by, now, left);
  });
}

/**
 * "Cancel now, nothing is charged": while the month's amount is only held. The hold is let go,
 * the month given up and the membership paused today. It, the taking and a first booking all take
 * the membership's lock, so exactly one of them wins; the server accepts it until the money has
 * really been taken.
 *
 * `shownMonthId` is the month the member's page showed, when the press came from a page: it is
 * compared with the current month once the lock is held, so a renewal that was written down
 * while the press was on its way is never the month that is given up.
 */
export async function cancelNow(input: { membershipId: string; memberId: string; shownMonthId?: string; now: Date }): Promise<void> {
  const { membershipId, now } = input;
  const monthId = await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "member", id: input.memberId });
    // Asked under the lock: no other month can become the current one between this look and the giving up below.
    if (input.shownMonthId && input.shownMonthId !== membership.currentMonthId) throw new MembershipError(NO.movedOnCancel);
    if (!membership.currentMonthId || !["active", "unpaid"].includes(membership.status)) throw new MembershipError(membership.status === "paused" ? NO.alreadyPaused : NO.cannotCancelNow);
    const month = await lockMonth(tx, membership.currentMonthId);
    if (month.status !== "held" && month.status !== "to_pay") {
      throw new MembershipError(NO.alreadyTaken);
    }
    // If the money is being taken at this very moment, its outcome is not known yet: nothing is promised until it is.
    const [taking] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.monthId, month.id), eq(schema.moneyOperations.kind, "capture"), eq(schema.moneyOperations.status, "started")));
    if (taking) throw new MembershipError(NO.beingTaken);
    await giveUpInStep(tx, { membership, month }, "cancel_now", now);
    return month.id;
  });
  await letHoldGo(monthId, now).catch((error) => console.error(`[membership] could not let go of month ${monthId} yet; the helper will retry`, error));
}

/**
 * The host's own "End membership": at once and for good. An invitation that is still open is taken back instead.
 *
 * `memberOnly` is for the phone app's host screen (plans/45-phone-apps/13b-a-hosts-memberships.md),
 * which shows no invitation and must never take one back: a first joining whose card step ran out
 * is an invitation again, under the very same id, and that can happen while the question before
 * "End membership" is open. Looked at on the locked row: an invitation, and a membership that has
 * ended already, are "not found" there, and nothing is changed. The website passes nothing, and
 * behaves as it always has.
 *
 * `message`: the few words she sends with it, as she typed them (./end-message.ts;
 * plans/196-a-message-when-she-ends-a-membership.md). One that is too long or holds a word messages do not allow
 * ends nothing, before anything is locked; so does any message while messages between hosts and customers are
 * switched off (read under the locks). Taking an invitation back carries none: the invited person is not written to by her.
 */
export async function endByHost(input: { membershipId: string; hostId: string; memberOnly?: boolean; now: Date; message?: unknown }): Promise<void> {
  const message = endMessageOf(input.message);
  const ended = await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, input.membershipId, { as: "host", id: input.hostId });
    // Her own words are a message from a host to a customer: with the founder's switch "No messages between hosts
    // and customers" on, they do not go. The membership can still be ended, without them. Read once the locks are
    // held, so a switch that was set while this press waited for them counts.
    if (message !== null && (await switches(tx)).conversationsOff) throw new MembershipError(NO.endMessageOff);
    if (input.memberOnly && (membership.status === "invited" || membership.status === "ended")) throw new MembershipNotFound(NOT_FOUND);
    if (membership.status === "invited") {
      await endInvitation(tx, membership, "taken_back", input.now);
      return false;
    }
    // The moment is taken now that the locks are held: which side of a month's end it falls on decides whether unused money is paid back.
    return endMembership(tx, membership, { by: "host", reason: ENDED_BY_HOST, hostMessage: message }, new Date(Math.max(input.now.getTime(), Date.now())));
  });
  if (ended) await cleanUpEnding(input.membershipId, input.now).catch((error) => console.error(`[membership] the clean-up of ended membership ${input.membershipId} did not finish; the helper will retry`, error));
}

// ---------------------------------------------------------------------------
// The offer of less time (the rulebook's row 16). It is made in the step that cuts the host's
// hours (booking/calendar.ts); here are the answers.
// ---------------------------------------------------------------------------

/** The member's open offer, checked to be the one the button was shown for and still answerable: strictly before their month ends. */
async function openOffer(tx: Tx, membership: Membership, offerId: string, now: Date): Promise<{ offeredMinutes: number }> {
  if (!membership.offerId || membership.offerId !== offerId || !membership.offeredMinutes || membership.status !== "active" || membership.offerMonthId !== membership.currentMonthId) {
    throw new MembershipError(NO.offerNotOpen);
  }
  const [month] = await tx.select({ endsAt: months.endsAt }).from(months).where(eq(months.id, membership.offerMonthId!));
  // Judged by the moment the answer is really taken (the membership is locked by now), not by when it was sent.
  if (!month?.endsAt || afterTheWait(now) >= month.endsAt) throw new MembershipError(NO.offerNotOpen);
  return { offeredMinutes: membership.offeredMinutes };
}

/**
 * The member accepts less time: recorded as a new agreement, charges nothing, and takes effect
 * with the next month that is written down. It never clears the member's own cancellation.
 */
export async function acceptLessTime(input: { membershipId: string; memberId: string; offerId: string; /** Asked from the phone app: only the words of a refusal for a bank dispute differ. */ fromApp?: boolean; now: Date }): Promise<void> {
  const { membershipId, offerId, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "member", id: input.memberId });
    // The offer's own id names the agreement, so a button pressed twice agrees once.
    const [before] = await tx
      .select({ id: schema.membershipAgreements.id })
      .from(schema.membershipAgreements)
      .where(and(eq(schema.membershipAgreements.requestId, offerId), eq(schema.membershipAgreements.membershipId, membershipId), eq(schema.membershipAgreements.kind, "less_time")));
    if (before) return;
    // Taking the host's offer writes a new agreement to pay: a member with a chargeback cannot (plans/47, decision 9).
    // Asked after the look above, so a press repeated after it went through is still answered "done".
    const stopped = await whyNoNewPayment(tx, input.memberId, { forApp: input.fromApp === true });
    if (stopped) throw stoppedRefusal(stopped);
    const { offeredMinutes } = await openOffer(tx, membership, offerId, now);
    // The time must still be one he can book a call with: her shortest call may have grown since she offered (plans/134).
    const shortest = await shortestCallOf(tx, membership.hostId);
    if (shortest !== null && offeredMinutes < shortest) throw new MembershipError(NO.offerGone);
    const [last] = await tx.select({ number: sql<number>`coalesce(max(${months.number}), 0)::int` }).from(months).where(eq(months.membershipId, membershipId));
    const [offer] = await tx.select({ version: schema.membershipOffers.version }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, membership.hostId));
    // Less time at the member's own price: in the money that price was agreed in (plans/182, part 7).
    const currency = await agreedMoney(tx, membership);
    if (!currency) throw new MembershipError(NO.offerGone);
    const [agreement] = await tx
      .insert(schema.membershipAgreements)
      .values({ membershipId, requestId: offerId, kind: "less_time", offerVersion: offer?.version ?? 0, pricePer15Cents: membership.ownPricePer15Cents ?? 0, currency, minutes: offeredMinutes, firstMonthNumber: last.number + 1, at: now })
      .returning();
    await tx.update(schema.memberships).set({ ownMinutes: offeredMinutes, agreementId: agreement.id, ...noOffer, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueLessTimeOutcomeEmail(tx, membership, { offerId, outcome: "accepted", offeredMinutes });
  });
}

/** "No thanks": the member keeps the month they paid for and is paused when it ends. */
export async function declineLessTime(input: { membershipId: string; memberId: string; offerId: string; now: Date }): Promise<void> {
  const { membershipId, offerId, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "member", id: input.memberId });
    const { offeredMinutes } = await openOffer(tx, membership, offerId, now);
    // The stop that came with the offer. Its reason is kept, so the pause at the month's end says why.
    await tx.update(schema.memberships).set({ hostStoppedAt: now, pausedReason: "offer", ...noOffer, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueLessTimeOutcomeEmail(tx, membership, { offerId, outcome: "declined", offeredMinutes });
  });
}

/**
 * The host takes an unanswered offer back, by the id her button was shown for and only while it
 * can still be answered (strictly before the member's month ends): the member is kept with their
 * old time, if everything a new promise needs is true and there is room again, or paused after
 * this month.
 */
export async function takeBackLessTime(input: { membershipId: string; hostId: string; offerId: string; keep: boolean; now: Date }): Promise<void> {
  const { membershipId, offerId, keep, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "host", id: input.hostId });
    const { offeredMinutes } = await openOffer(tx, membership, offerId, now);
    if (keep) {
      await mustBeOpen(tx, membership.hostId, membership.customerId, { forTheHost: true });
      if (!(await wouldKeepPlace(tx, membership, membership.ownMinutes ?? 0))) throw new MembershipError(NO.noRoomForFullTime);
    }
    await tx
      .update(schema.memberships)
      .set({ ...(keep ? {} : { hostStoppedAt: now, pausedReason: null }), ...noOffer, updatedAt: now })
      .where(eq(schema.memberships.id, membershipId));
    await queueLessTimeOutcomeEmail(tx, membership, { offerId, outcome: keep ? "taken_back_kept" : "taken_back_paused", offeredMinutes });
  });
}

// ---------------------------------------------------------------------------
// The host's own button "Offer less time" (plans/134-offer-less-time-to-one-member.md): for a member who has more
// than her membership's time, never below that time. It makes the offer of less time that a cut in hours makes
// (the same fields, email, answers and pause), so everything above about such an offer holds for it.
// ---------------------------------------------------------------------------

export async function offerLessTime(input: { membershipId: string; hostId: string; minutes: number; now: Date }): Promise<void> {
  const { membershipId, minutes, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "host", id: input.hostId });
    if (membership.status === "unpaid") throw new MembershipError(NO.lessAfterPayment);
    if (membership.status !== "active" || !membership.currentMonthId || !membership.ownMinutes || !membership.ownPricePer15Cents) throw new MembershipError(NO.lessOnlyStarted);
    if (membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt) throw new MembershipError(NO.lessNoNextMonth);
    if (membership.offerId) throw new MembershipError(NO.lessAlreadyOffered);
    const month = await lockMonth(tx, membership.currentMonthId);
    if (month.status === "to_pay") throw new MembershipError(NO.nextMonthStarting);
    if ((month.status !== "running" && month.status !== "held") || !month.endsAt || afterTheWait(now) >= month.endsAt) throw new MembershipError(NO.lessOnlyStarted);
    if (month.problem || isFrozen(month) || requestOnRecord(membership, month.id)) throw new MembershipError(NO.lessNotNow);
    if (moreTimeOpen(membership, month, afterTheWait(now)) !== null) throw new MembershipError(NO.lessAfterMore);
    const offer = await mustBeOpen(tx, membership.hostId, membership.customerId, { forTheHost: true });
    // (Nothing is offered for a next month that cannot come: the member's price is in another money than her
    // membership of today, plans/182, part 11.)
    if ((await agreedMoney(tx, membership)) !== offer.currency) throw new MembershipError(NO.lessNotNow);
    // An offer he could not accept would only pause him: he must be free to agree to a new amount at all.
    // (Its own sentence for a host speaks of switching a renewal back on, which is not what she pressed.)
    await mustBeFreeToAgree(tx, membership.customerId, { forTheHost: true }).catch((error: unknown) => {
      throw error instanceof MembershipError ? new MembershipError(NO.lessNotNow) : error;
    });
    if (membership.ownMinutes <= offer.includedMinutes) throw new MembershipError(NO.lessOnlyAboveOwn);
    const problem = lessTimeWhy({ offeredMinutes: minutes, minutesNow: membership.ownMinutes, shortestCallMinutes: await shortestCallOf(tx, membership.hostId), lowestMinutes: offer.includedMinutes });
    if (problem) throw refusalOf(problem);
    const offerId = randomUUID();
    // (An offer of more time that ran out may still be written on the row: the two are never there together.)
    await tx.update(schema.memberships).set({ offerId, offerMonthId: month.id, offeredMinutes: minutes, offeredAt: now, ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueLessTimeOfferEmail(tx, membership, { offerId, offeredMinutes: minutes, minutesNow: membership.ownMinutes, pricePer15Cents: membership.ownPricePer15Cents, currency: month.currency, answerBy: month.endsAt });
  });
}

// ---------------------------------------------------------------------------
// The offer of more time to one member (plans/133-offer-more-time-to-one-member.md). The host makes it whenever
// she likes during the member's month; it changes nothing unless the member accepts, and then the bigger time
// and the bigger amount start with the member's next month.
// ---------------------------------------------------------------------------

const MORE_NOT_OPEN = NO.offerNotOpen;

/** The shortest call the host offers, or null where she offers none. */
async function shortestCallOf(tx: Tx, hostId: string): Promise<number | null> {
  const [row] = await tx.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  const offered = readLengths(row?.lengths ?? "");
  return offered.length > 0 ? Math.min(...offered) : null;
}

/**
 * The member's open offer of more time, checked to be the one the button was shown for and still answerable:
 * made in the month that is the current one, and strictly before that month ends.
 */
async function openMoreOffer(tx: Tx, membership: Membership, offerId: string, now: Date): Promise<{ minutes: number; endsAt: Date }> {
  if (!membership.moreOfferId || membership.moreOfferId !== offerId || !membership.currentMonthId) throw new MembershipError(MORE_NOT_OPEN);
  const [month] = await tx.select({ id: months.id, status: months.status, endsAt: months.endsAt }).from(months).where(eq(months.id, membership.currentMonthId));
  // Judged by the moment the answer is really taken (the membership is locked by now), not by when it was sent.
  const minutes = moreTimeOpen(membership, month ?? null, afterTheWait(now));
  if (minutes === null || !month?.endsAt) throw new MembershipError(MORE_NOT_OPEN);
  return { minutes, endsAt: month.endsAt };
}

/**
 * The host offers one member more time a month, at the member's own price. Any time during a month of theirs that
 * has started (also while its amount is only held). Not to a member whose renewal is stopped by anyone, whose
 * payment did not go through, or who has an offer open already. The room is kept from this moment.
 */
export async function offerMoreTime(input: { membershipId: string; hostId: string; minutes: number; now: Date }): Promise<void> {
  const { membershipId, minutes, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "host", id: input.hostId });
    if (membership.status === "unpaid") throw new MembershipError(NO.moreAfterPayment);
    if (membership.status !== "active" || !membership.currentMonthId || !membership.ownMinutes || !membership.ownPricePer15Cents) throw new MembershipError(NO.moreOnlyStarted);
    if (membership.memberStoppedAt || membership.hostStoppedAt || membership.offerStoppedAt) throw new MembershipError(NO.moreNoNextMonth);
    if (membership.offerId) throw new MembershipError(NO.moreAfterLess);
    const month = await lockMonth(tx, membership.currentMonthId);
    if (month.status === "to_pay") throw new MembershipError(NO.nextMonthStarting);
    if ((month.status !== "running" && month.status !== "held") || !month.endsAt || afterTheWait(now) >= month.endsAt) throw new MembershipError(NO.moreOnlyStarted);
    // A month Connect has to look at, one a bank disputes, and one its member has asked to cancel within 14 days: nothing new is promised on top.
    if (month.problem || isFrozen(month) || requestOnRecord(membership, month.id)) throw new MembershipError(NO.moreNotNow);
    if (moreTimeOpen(membership, month, afterTheWait(now)) !== null) throw new MembershipError(NO.moreAlreadyOffered);
    const offer = await mustBeOpen(tx, membership.hostId, membership.customerId, { forTheHost: true });
    // The two prices are only compared in one money (plans/182, part 11): a member whose price is in another money
    // than her membership of today is offered nothing, as the accepting already refuses.
    if ((await agreedMoney(tx, membership)) !== offer.currency) throw new MembershipError(NO.moreNotNow);
    const pricePer15Cents = Math.min(membership.ownPricePer15Cents, offer.pricePer15Cents);
    const problem = moreTimeWhy({ offeredMinutes: minutes, minutesNow: membership.ownMinutes, pricePer15Cents, shortestCallMinutes: await shortestCallOf(tx, membership.hostId), currency: offer.currency });
    if (problem) throw refusalOf(problem);
    if (!(await fitsMoreTime(tx, membership, minutes, now))) throw new MembershipError(NO.noRoomForThisMuch);
    const offerId = randomUUID();
    await tx.update(schema.memberships).set({ moreOfferId: offerId, moreOfferMonthId: month.id, moreOfferMinutes: minutes, moreOfferedAt: now, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueMoreTimeOfferEmail(tx, membership, { offerId, offeredMinutes: minutes, minutesNow: membership.ownMinutes, pricePer15Cents, currency: month.currency, answerBy: month.endsAt });
  });
}

/**
 * The member accepts more time: recorded as a new agreement in this very step, charges nothing today, and the next
 * month that is written down has the bigger time and the bigger amount. `shownCents` is the monthly amount the
 * button showed: never more than that is agreed to (a lower amount, after the host lowered her price, is fine).
 */
export async function acceptMoreTime(input: { membershipId: string; memberId: string; offerId: string; shownCents: number; /** Asked from the phone app: only the words of a refusal for a bank dispute differ. */ fromApp?: boolean; now: Date }): Promise<void> {
  const { membershipId, offerId, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "member", id: input.memberId });
    // The offer's own id names the agreement, so a button pressed twice agrees once.
    const [before] = await tx
      .select({ id: schema.membershipAgreements.id })
      .from(schema.membershipAgreements)
      .where(and(eq(schema.membershipAgreements.requestId, offerId), eq(schema.membershipAgreements.membershipId, membershipId), eq(schema.membershipAgreements.kind, "more_time")));
    if (before) return;
    const { minutes, endsAt } = await openMoreOffer(tx, membership, offerId, now);
    const month = await lockMonth(tx, membership.currentMonthId!);
    if (month.problem || isFrozen(month) || requestOnRecord(membership, month.id)) throw new MembershipError(NO.offerNotNow);
    // A bigger promise to pay needs everything a new one needs: the host's membership open, and a member free to agree.
    const offer = await mustBeOpen(tx, membership.hostId, membership.customerId);
    await mustBeFreeToAgree(tx, membership.customerId, { forApp: input.fromApp });
    if (!(await fitsMoreTime(tx, membership, minutes, now))) throw new MembershipError(NO.noRoomForMore);
    // (The two prices are only compared in one money: plans/182, part 7.)
    if ((await agreedMoney(tx, membership)) !== offer.currency) throw new MembershipError(NO.offerNotNow);
    const pricePer15Cents = Math.min(membership.ownPricePer15Cents ?? 0, offer.pricePer15Cents);
    // The offer must still be one she could make today: her shortest call may have grown since, or his time changed.
    if (moreTimeWhy({ offeredMinutes: minutes, minutesNow: membership.ownMinutes ?? 0, pricePer15Cents, shortestCallMinutes: await shortestCallOf(tx, membership.hostId) })) throw new MembershipError(NO.offerGone);
    const monthlyCents = monthTotalCents(pricePer15Cents, minutes);
    if (!Number.isInteger(input.shownCents) || monthlyCents > input.shownCents) throw new MembershipError(NO.moreAmountChanged);
    const [last] = await tx.select({ number: sql<number>`coalesce(max(${months.number}), 0)::int` }).from(months).where(eq(months.membershipId, membershipId));
    const [agreement] = await tx
      .insert(schema.membershipAgreements)
      .values({ membershipId, requestId: offerId, kind: "more_time", offerVersion: offer.version, pricePer15Cents, currency: offer.currency, minutes, firstMonthNumber: last.number + 1, at: now })
      .returning();
    await tx.update(schema.memberships).set({ ownMinutes: minutes, agreementId: agreement.id, ...noOffer, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueMoreTimeAcceptedEmail(tx, membership, { offerId, minutes, monthlyCents, currency: offer.currency, from: endsAt });
  });
}

/** "No thanks" to more time: nothing changes. The host is told. */
export async function declineMoreTime(input: { membershipId: string; memberId: string; offerId: string; now: Date }): Promise<void> {
  const { membershipId, offerId, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "member", id: input.memberId });
    const { minutes } = await openMoreOffer(tx, membership, offerId, now);
    await tx.update(schema.memberships).set({ ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueMoreTimeOutcomeEmail(tx, membership, { offerId, outcome: "declined", offeredMinutes: minutes });
  });
}

/** The host takes an unanswered offer of more time back, by the id her button was shown for: nothing else changes. The member is told. */
export async function takeBackMoreTime(input: { membershipId: string; hostId: string; offerId: string; now: Date }): Promise<void> {
  const { membershipId, offerId, now } = input;
  await db.transaction(async (tx) => {
    const membership = await lockedFor(tx, membershipId, { as: "host", id: input.hostId });
    const { minutes } = await openMoreOffer(tx, membership, offerId, now);
    await tx.update(schema.memberships).set({ ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membershipId));
    await queueMoreTimeOutcomeEmail(tx, membership, { offerId, outcome: "taken_back", offeredMinutes: minutes });
  });
}
