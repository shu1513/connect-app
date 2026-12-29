/**
 * The money of a call that was booked from a membership, after the booking: used, or come back.
 *
 * Such a call's payment (`member_call`) has no hold and no charge of its own at Stripe: its money
 * is set aside in the month. So nothing here asks Stripe anything. Each step is one database
 * step, with the locks in the one order (the membership, the month, the call, its payments), and
 * closes the payment together with the month's numbers, so neither can change without the other.
 *
 * A month that is frozen (its dispute open or lost) is passed over by every step: its money stays
 * set aside until the dispute is won.
 */
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import type { MemberMoney } from "@/lib/booking/emails";
import type { ChargeReason, FrozenTotals, Lowered } from "@/lib/payments/actions";
import { addLedgerEntry, lockPayment, MoneyError, type Tx } from "@/lib/payments/operations";
import { ownPaymentOf } from "@/lib/payments/own";
import { owedFor } from "@/lib/payments/owed";
import { minChargeOf, splitCharge } from "@/lib/payments/pricing";
import { readyToCollectAt, REVIEW_WINDOW_MS } from "@/lib/payments/rules";
import { standInReferenceOf } from "@/lib/safety/stand-in-words";
import { lockMonthsOfCall, type LockedMonth } from "./locks";
import { memberPartOf } from "./part-call";
import { canBookFrom, comeBack, finishIfSettled, spendSetAside } from "./months";
import { afterTheWait, feeTermsFor, isFrozen, minutesCovered } from "./rules";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";

const months = schema.membershipMonths;

/** What became of a member payment: how much was used, how much came back and where to. Or why nothing moved. */
export type Closed = { usedCents: number; backCents: number; backTo: "free" | "card" | null } | "frozen" | "not_held";

type Close = {
  /** How much of what was set aside the call takes. Never more than was set aside; 0 for nothing. */
  usedCents: number;
  reason?: ChargeReason;
  frozen?: FrozenTotals | null;
  pricedThroughEventId?: number | null;
  lowered?: Lowered;
  /** Shown on the founder's pages when nothing was used. */
  note?: string;
  /** Names the event in the pay-back's source key, so each return is owed once. */
  what: string;
  /**
   * How much of what comes back counts as "because of the host" (the rulebook's list). "all": the
   * host cancelled or was not there, an answer or a review lowered it, or Connect cancelled.
   * "as_booked": the member cancelled in time, so each part goes back where it came from.
   */
  hostCaused: "all" | "as_booked";
};

/** The reason on a pay-back to the card, shown to the member. */
const BACK_REASON = "Membership time that was set aside for a call and not used for it.";

/** The month of a payment with its membership, as they stand now. The caller holds their locks. */
async function monthOf(tx: Tx, monthId: string): Promise<LockedMonth> {
  const [row] = await tx
    .select({ membership: schema.memberships, month: months })
    .from(months)
    .innerJoin(schema.memberships, eq(schema.memberships.id, months.membershipId))
    .where(eq(months.id, monthId));
  if (!row) throw new MoneyError("Month not found.");
  return row;
}

/**
 * Closes a member payment that is still set aside: what the call takes becomes used (and the
 * host's share of it can be collected like any other), and the rest comes back, to the month's
 * free money or to the member's card. One step; the caller holds the locks of the month, the call
 * and this payment.
 */
export async function closeMemberPayment(tx: Tx, call: Pick<Call, "id" | "endsAt">, payment: Payment, how: Close, now: Date): Promise<Closed> {
  if (payment.kind !== "member_call" || !payment.monthId) throw new MoneyError("This payment is not part of a membership.");
  if (payment.status !== "held") return "not_held";
  const locked = await monthOf(tx, payment.monthId);
  const { month } = locked;
  if (isFrozen(month)) return "frozen";

  const usedCents = Math.max(0, Math.min(how.usedCents, payment.bookedCents));
  const backCents = payment.bookedCents - usedCents;
  if (usedCents > 0) {
    // The fee by the rulebook's "The fee": the month's percentages, and its fixed part on the first amount of the month that is used or expires.
    const terms = feeTermsFor(month);
    // A month paid in the host's name has one payment of its own that carries the month's whole money (months.ts,
    // writeOwnPayment). Its calls are a record of the time used: no fee and no share of their own.
    const ownMonth = month.sellerCountry !== null;
    const split = ownMonth ? { feeCents: 0, hostShareCents: 0 } : splitCharge(usedCents, terms, payment.cardCountry !== null && payment.cardCountry !== "US");
    const [asked] = split.hostShareCents > 0 ? await tx.select({ id: schema.refundRequests.id }).from(schema.refundRequests).where(eq(schema.refundRequests.callId, call.id)).limit(1) : [];
    await tx
      .update(schema.payments)
      .set({
        status: "charged",
        needsReview: false,
        chargedCents: usedCents,
        chargeReason: how.reason ?? "attendance",
        chargedAt: now,
        // The month's charge is the charge the host's transfer names.
        stripeChargeId: month.stripeChargeId,
        feeFixedCents: terms.fixedCents,
        originalFeeCents: split.feeCents,
        originalHostShareCents: split.hostShareCents,
        frozenHostSeconds: how.frozen?.hostSeconds ?? null,
        frozenCustomerSeconds: how.frozen?.customerSeconds ?? null,
        frozenTogetherSeconds: how.frozen?.togetherSeconds ?? null,
        pricedThroughEventId: how.pricedThroughEventId ?? null,
        recordCents: how.lowered?.recordCents ?? null,
        loweredBy: how.lowered?.by ?? null,
        transferStatus: split.hostShareCents > 0 ? "not_due" : "not_owed",
        transferDueAt: split.hostShareCents > 0 ? readyToCollectAt({ callEndsAt: call.endsAt, chargedAt: now, refundAsked: Boolean(asked) }) : null,
        updatedAt: now,
      })
      .where(eq(schema.payments.id, payment.id));
    // No "charged to the customer" line: the month has the only one.
    if (!ownMonth) {
      await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: split.feeCents, stripeRef: month.stripeChargeId, note: how.reason ?? "attendance" });
      await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: split.hostShareCents, stripeRef: month.stripeChargeId, note: how.reason ?? "attendance" });
    }
    await spendSetAside(tx, month.id, usedCents, !month.fixedFeePlaced);
  } else {
    await tx
      .update(schema.payments)
      .set({ status: "closed_uncharged", needsReview: false, transferStatus: "not_owed", reviewReason: how.note ?? null, recordCents: how.lowered?.recordCents ?? null, loweredBy: how.lowered?.by ?? null, updatedAt: now })
      .where(eq(schema.payments.id, payment.id));
  }

  let backTo: "free" | "card" | null = null;
  if (backCents > 0) {
    backTo = await comeBack(tx, locked, {
      cents: backCents,
      hostCausedCents: how.hostCaused === "all" ? backCents : Math.min(payment.hostCausedCents, backCents),
      sourceKey: `callreturn:${payment.id}:${how.what}`,
      reason: BACK_REASON,
      paymentId: payment.id,
      now,
    });
  }
  // A month that had ended and was only waiting for this call may be finished now.
  await finishIfSettled(tx, (await monthOf(tx, month.id)).month, now);
  return { usedCents, backCents, backTo };
}

/** One step for one call, with the locks in order: its months, the call, then whatever `work` locks of its payments. */
async function inCallStep<T>(callId: string, work: (tx: Tx, call: Call) => Promise<T>): Promise<T | null> {
  return db.transaction(async (tx) => {
    await lockMonthsOfCall(tx, callId);
    const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
    return call ? work(tx, call) : null;
  });
}

/** Whether the month of this payment is frozen. (Without a lock it is a first look, so the settle jobs pass over such a month cheaply; inside a locked step it is the answer.) */
export async function monthIsFrozen(monthId: string, reader: Pick<Tx, "select"> = db): Promise<boolean> {
  const [month] = await reader.select({ dispute: months.dispute }).from(months).where(eq(months.id, monthId));
  return !month || isFrozen(month);
}

/**
 * For the page of a member's call, a first look without a lock: the end of this month while its member can still
 * book from it, or null when they no longer can (what comes back from a cancelled call then goes to the card at
 * once). The same question the step that cancels asks under its lock (`canBookFrom`).
 */
export async function bookableUntil(monthId: string, now: Date, reader: Pick<Tx, "select"> = db): Promise<Date | null> {
  const [row] = await reader.select({ membership: schema.memberships, month: months }).from(months).innerJoin(schema.memberships, eq(schema.memberships.id, months.membershipId)).where(eq(months.id, monthId));
  return row && canBookFrom(row, now) ? row.month.endsAt : null;
}

/** The last moment a member's call can wait for the founder's decision or for its record: 3 days after the call. There is no hold that could end sooner. */
export const memberDecisionDeadline = (call: Pick<Call, "endsAt">): Date => new Date(call.endsAt.getTime() + REVIEW_WINDOW_MS);

/** What a call's record says about one payment's stretch right now: not final yet, for the founder to review, or an amount (owed.ts, the one rule every money step asks). */
async function recordOf(reader: Pick<Tx, "select">, call: Call, payment: Payment, now: Date): Promise<{ is: "not_final" } | { is: "review"; reason: string } | { is: "amount"; cents: number; customerLeftFree: boolean }> {
  return owedFor(call, payment, now, reader);
}

/**
 * What the helper does with a member payment of a call that has ended (the counterpart of
 * `settleOne` in payments/jobs.ts). Gives back "ordinary" when the record is final and gives an
 * amount: that money is then used at the call's moment, with the call's other charges (take.ts).
 *
 * A first look is taken without locks. Whatever it leads to is decided again inside the locked
 * step, from the record as it is then: a late message from the video service that arrives in
 * between must never make money come back, or go to review, on a record that no longer says so.
 */
export async function settleMemberOne(found: Payment, call: Call, now: Date): Promise<"ordinary" | void> {
  if (found.kind !== "member_call" || found.status !== "held" || !found.monthId) return;
  if (await monthIsFrozen(found.monthId)) return;

  /** One locked step for this payment, if it still stands as it was seen (held, and under review or not). */
  const inStep = (underReview: boolean, work: (tx: Tx, locked: Call, payment: Payment) => Promise<void>) =>
    inCallStep(call.id, async (tx, locked) => {
      const payment = await lockPayment(tx, found.id);
      if (payment.status === "held" && payment.needsReview === underReview) await work(tx, locked, payment);
    });
  const allBack = (tx: Tx, locked: Call, payment: Payment, what: string, note: string, hostCaused: "all" | "as_booked" = "all") => closeMemberPayment(tx, locked, payment, { usedCents: 0, note, what, hostCaused }, now).then(() => undefined);

  // The member's part of a call paid partly with member time (plans/169, rule 9): it waits until the call's own
  // card payment is decided. If that was closed without ever being held, the call was never paid for: nobody could
  // enter it, it costs nothing, and the time comes back as it was booked (it was the member's card).
  if (found.extensionId && (await memberPartOf(db, call.id))?.payment.id === found.id) {
    const own = await ownPaymentOf(call.id);
    if (!own || own.status === "awaiting_payment") return;
    if (own.status === "closed_uncharged" && !own.heldAt) {
      await inStep(found.needsReview, (tx, locked, payment) => allBack(tx, locked, payment, "never_paid", "The call's card payment was never held, so the time set aside came back.", "as_booked"));
      return;
    }
  }

  const deadline = memberDecisionDeadline(call);
  if (found.needsReview) {
    if (now >= deadline) await inStep(true, (tx, locked, payment) => allBack(tx, locked, payment, "undecided", "No decision was made in time, so the time set aside came back."));
    return;
  }

  const seen = await recordOf(db, call, found, now);
  if (seen.is === "not_final") {
    if (now < deadline) return;
    await inStep(false, async (tx, locked, payment) => {
      if ((await recordOf(tx, locked, payment, now)).is === "not_final") await allBack(tx, locked, payment, "not_final", "The call's record was not final in time, so the time set aside came back.");
    });
    return;
  }
  if (seen.is === "amount") {
    if (seen.cents > 0) return "ordinary";
    await inStep(false, async (tx, locked, payment) => {
      const fresh = await recordOf(tx, locked, payment, now);
      // (A member who ended the call before its start, while cancelling was free: the time comes back as it was booked, like a cancellation in time.)
      if (fresh.is === "amount" && fresh.cents === 0) await allBack(tx, locked, payment, "nothing_owed", "Nothing was owed for this call.", fresh.customerLeftFree ? "as_booked" : "all");
    });
    return;
  }

  // The record is incomplete or contradicts itself: the founder reviews it, as for a card payment.
  await inStep(false, async (tx, locked, payment) => {
    const fresh = await recordOf(tx, locked, payment, now);
    if (fresh.is !== "review") return;
    await tx.update(schema.payments).set({ needsReview: true, reviewReason: fresh.reason, updatedAt: new Date() }).where(eq(schema.payments.id, payment.id));
  });
}

/**
 * The money of a cancelled member call, inside a step that already holds the locks of its months
 * and of the call. A late cancellation by the member uses everything that was set aside; any other
 * cancellation gives it back. Returns where the money went, for the email, or null when there was
 * nothing to settle.
 */
export async function settleCancelledMemberIn(
  tx: Tx,
  call: Pick<Call, "id" | "endsAt" | "cancelledBy" | "cancelledLate">,
  now: Date,
  /** Why the call was cancelled, when the cancelling step itself asks. Left out by the helper: it is then read from the booking, where that step wrote it. */
  reason?: string,
): Promise<MemberMoney | null> {
  const own = await ownPaymentOf(call.id, tx);
  // The call's own payment, or the member's part of a call paid partly with member time (plans/169), whose own payment is a card's.
  const found = own?.kind === "member_call" ? own : ((await memberPartOf(tx, call.id))?.payment ?? null);
  if (!found) return null;
  const payment = await lockPayment(tx, found.id);
  // A call that was cancelled because its card could not be held in time (plans/169, rule 9): Connect cancelled it,
  // but it was the member's card. The time comes back as it was booked, not "because of the host". Read from the
  // booking when the helper settles it later (a month that was frozen then), so both moments give one answer.
  const [booking] = reason === undefined ? await tx.select({ endedReason: schema.bookings.endedReason }).from(schema.bookings).where(eq(schema.bookings.callId, call.id)) : [];
  const unpaid = (reason ?? booking?.endedReason) === "unpaid";
  // Money that waits for the founder's review is only ever decided by the founder (or by the review's time limit).
  // One exception: time that waits because the member reported that someone else took the call (plans/62-stand-in-hosts.md,
  // part 1), on a call that is then cancelled at no charge. He can report from the room in the minutes before the
  // booked start, and the block that follows his report cancels that call: its time comes back like any free
  // cancellation's. (Left waiting, nothing would ever give it back: the review's time limit passes over a cancelled call.)
  if (payment.needsReview && (call.cancelledLate || standInReferenceOf(payment.reviewReason) === null)) return null;
  const closed = call.cancelledLate
    ? await closeMemberPayment(tx, call, payment, { usedCents: payment.bookedCents, reason: "late_cancel", frozen: null, what: "late_cancel", hostCaused: "all" }, now)
    : await closeMemberPayment(tx, call, payment, { usedCents: 0, note: "The call was cancelled.", what: "cancelled", hostCaused: call.cancelledBy === "customer" || unpaid ? "as_booked" : "all" }, now);
  if (closed === "frozen") return "kept";
  if (closed === "not_held") return null;
  return closed.usedCents > 0 ? "used" : closed.backTo;
}

/** For the helper: the money of a cancelled member call that could not be settled when it was cancelled (its month was frozen then). Safe to run again. */
export async function settleCancelledMemberCall(callId: string, now: Date): Promise<void> {
  await inCallStep(callId, async (tx, call) => {
    if (call.cancelledAt) await settleCancelledMemberIn(tx, call, now);
  });
}

/**
 * The founder's decision on a member payment under review: use an amount, or let everything come
 * back. The same ceilings a card payment has: what was set aside, the time before the call was
 * stopped (`maxCents`), and an answer to a refund request that was accepted before the review.
 */
export async function decideMemberReview(input: { paymentId: string; amountCents: number | null; maxCents?: number; frozen: FrozenTotals | null; now: Date }): Promise<void> {
  const [seen] = await db.select({ callId: schema.payments.callId }).from(schema.payments).where(eq(schema.payments.id, input.paymentId));
  if (!seen?.callId) throw new MoneyError("Payment not found.");
  const done = await inCallStep(seen.callId, async (tx, call) => {
    const payment = await lockPayment(tx, input.paymentId);
    // The deadline is judged by when the step happens, not by when the button was pressed: the clock is read again now that the locks are held.
    const now = afterTheWait(input.now);
    if (payment.kind !== "member_call") throw new MoneyError("This payment is not part of a membership.");
    if (payment.status !== "held") throw new MoneyError("This payment is not waiting any more.");
    if (!payment.needsReview) throw new MoneyError("This payment is not waiting for review.");
    if (now >= memberDecisionDeadline(call)) throw new MoneyError("The deadline for deciding this call has passed.");
    if (input.amountCents === null) {
      return closeMemberPayment(tx, call, payment, { usedCents: 0, note: `Released by ${APP_NAME} after review.`, what: "review", hostCaused: "all" }, now);
    }
    const amountCents = input.amountCents;
    // Time added to a call counts only if the host accepted that request.
    if (payment.extensionId) {
      const [extension] = await tx.select({ status: schema.callExtensions.status }).from(schema.callExtensions).where(eq(schema.callExtensions.id, payment.extensionId));
      if (extension?.status !== "accepted") throw new MoneyError("This request for more time was not accepted, so nothing can be used for it.");
    }
    // An answer to a refund request that was accepted for this charge before the review stays the most the member pays.
    const [answer] = await tx
      .select({ choice: schema.refundRequestAnswers.choice, maxCents: schema.refundRequestAnswers.maxCents })
      .from(schema.refundRequestAnswers)
      .innerJoin(schema.refundRequests, eq(schema.refundRequests.id, schema.refundRequestAnswers.requestId))
      .where(and(eq(schema.refundRequestAnswers.paymentId, payment.id), eq(schema.refundRequests.status, "answered")));
    if (answer?.choice === "nothing") throw new MoneyError("The answer to this call's refund request was \"Full refund\" for this charge. Release it instead.");
    if (answer?.choice === "less" && amountCents > (answer.maxCents ?? 0)) throw new MoneyError(`The answer to this call's refund request was a partial refund: no more than ${moneyText(answer.maxCents ?? 0, payment.currency)} for this charge. Use that or less.`);
    if (!Number.isInteger(amountCents) || amountCents < minChargeOf(payment.currency)) throw new MoneyError("The amount is below the minimum that can be used.");
    if (amountCents > payment.bookedCents) throw new MoneyError("The amount is more than was set aside for this call.");
    if (input.maxCents !== undefined && amountCents > input.maxCents) throw new MoneyError("The amount is more than the time before the call was stopped allows.");
    return closeMemberPayment(tx, call, payment, { usedCents: amountCents, reason: "admin", frozen: input.frozen, what: "review", hostCaused: "all" }, now);
  });
  if (done === "frozen") throw new MoneyError("This month's charge is disputed at the member's bank, so nothing of it moves until that is decided.");
  if (done === null) throw new MoneyError("Call not found.");
}

// ---------------------------------------------------------------------------
// Part 2b: time added during a member's call
// ---------------------------------------------------------------------------

/**
 * For a request for more time on a member's call: the month the call was booked from, and up to
 * how many more minutes the membership would pay for right now. A request is paid from the
 * membership only when the month's free money covers ALL of it and the longer call still ends
 * before the month ends; anything else is paid by card, in full (one request is never split).
 * Zero when that month can no longer be booked from (ended, paused, frozen, over).
 * Null for a call that was not booked with a membership.
 */
export async function membershipForMoreTime(reader: Pick<Tx, "select">, call: Pick<Call, "id" | "endsAt">, now: Date): Promise<{ own: Payment; locked: LockedMonth; coversMinutes: number } | null> {
  const own = await ownPaymentOf(call.id, reader);
  if (!own || own.kind !== "member_call" || !own.monthId) return null;
  const [row] = await reader
    .select({ membership: schema.memberships, month: months })
    .from(months)
    .innerJoin(schema.memberships, eq(schema.memberships.id, months.membershipId))
    .where(eq(months.id, own.monthId));
  if (!row) return null;
  if (!canBookFrom(row, now) || !row.month.endsAt) return { own, locked: row, coversMinutes: 0 };
  const byMoney = minutesCovered(row.month.freeCents, row.month.pricePer15Cents);
  const byMonthEnd = Math.floor((row.month.endsAt.getTime() - call.endsAt.getTime()) / 60_000);
  return { own, locked: row, coversMinutes: Math.max(0, Math.min(byMoney, byMonthEnd)) };
}

/**
 * A request for more time that was paid from the membership ended without being accepted
 * (declined, not answered, failed): its money goes back to where it came from, once, in a step of
 * its own with the month's locks. Never for an accepted request, and never before the request is
 * marked as ended. Safe to run again: the helper's scan repeats it until it is done (a frozen
 * month keeps the money set aside until its dispute is won).
 */
export async function returnEndedRequestMoney(extensionId: string, now: Date): Promise<void> {
  const [seen] = await db.select({ id: schema.payments.id, callId: schema.payments.callId }).from(schema.payments).where(and(eq(schema.payments.extensionId, extensionId), eq(schema.payments.kind, "member_call")));
  if (!seen?.callId) return;
  await inCallStep(seen.callId, async (tx, call) => {
    const payment = await lockPayment(tx, seen.id);
    // (A request only changes state with its call locked, which this step holds.)
    const [extension] = await tx.select({ status: schema.callExtensions.status }).from(schema.callExtensions).where(eq(schema.callExtensions.id, extensionId));
    if (payment.status !== "held" || !extension || !["declined", "ran_out", "failed"].includes(extension.status)) return;
    await closeMemberPayment(tx, call, payment, { usedCents: 0, note: "The request for more time was not accepted, so nothing was used for it.", what: "request_ended", hostCaused: "as_booked" }, afterTheWait(now));
  });
}

