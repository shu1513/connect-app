/**
 * The only code that changes a month's numbers.
 *
 * A month's money is always in exactly one of six places: free, set aside,
 * used, expired, to be paid back, paid back (the rulebook's "Where a month's
 * money can be"). Each function here is one movement between two of them. It
 * runs inside the caller's database step, with the month already locked
 * (locks.ts), changes both places in ONE statement (the database checks after
 * every statement that the six add up), and is safe to run twice.
 *
 * None of them asks Stripe anything.
 *
 * Part two adds the three movements of a call here: set aside, used, come back.
 */
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { schema } from "@/db";
import type { MembershipMonth, MembershipRefund, Payment } from "@/db/schema";
import { moneyText } from "@/lib/format";
import { addLedgerEntry, lockPayment, MoneyError, type Tx } from "@/lib/payments/operations";
import { hostWayFeeCents } from "@/lib/payments/pay-way";
import { readyToCollectAt } from "@/lib/payments/rules";
import { splitAfterRefunds, splitCharge } from "@/lib/payments/pricing";
import { COLLECT_EXPIRED_AFTER_MS, feeTermsFor, isFrozen, monthEndReason, onlyHostCancels, splitAtEnd } from "./rules";

const months = schema.membershipMonths;

// The month's lock (the rulebook's "How the parts connect" hands it over from this file).
export { lockForMonth, lockMonth, type LockedMonth } from "./locks";
import type { LockedMonth } from "./locks";

async function reread(tx: Tx, monthId: string): Promise<MembershipMonth> {
  const [month] = await tx.select().from(months).where(eq(months.id, monthId));
  return month;
}

/**
 * The one payment of a month that was charged in the host's own name
 * (plans/78-six-more-host-countries/05-memberships.md). The month's whole money went into the host's own Stripe
 * account at the taking, less the fee. So it is written down as ONE earning of the host's, with the fee Stripe was
 * told at the taking: what arrived in the host's money is read from Stripe for it, a pay-back to the member takes
 * its part back out of the host's account, and the host collects it once the month is over. The member calls of
 * such a month are a record of the time used and carry no money of their own. Written once for a month.
 */
async function writeOwnPayment(tx: Tx, month: MembershipMonth, at: Date): Promise<void> {
  if (!month.sellerCountry) return;
  const feeCents = hostWayFeeCents(month, month.totalCents);
  const hostShareCents = month.totalCents - feeCents;
  const [payment] = await tx
    .insert(schema.payments)
    .values({
      kind: "member_month",
      monthId: month.id,
      currency: month.currency,
      // No call. The stretch it stands for is the month itself.
      coversFrom: month.startsAt ?? at,
      coversUntil: month.endsAt ?? at,
      pricePer15Cents: month.pricePer15Cents,
      bookedCents: month.totalCents,
      feePercentBps: month.feePercentBps,
      feeFixedCents: month.feeFixedCents,
      feeForeignCardBps: month.feeForeignCardBps,
      feeNearCardBps: month.feeNearCardBps,
      sellerCountry: month.sellerCountry,
      sellerAccountId: month.sellerAccountId,
      status: "charged",
      chargedCents: month.totalCents,
      chargeReason: "month",
      chargedAt: at,
      // The month's charge is this payment's charge at Stripe. The month keeps its PaymentIntent to itself.
      stripeChargeId: month.stripeChargeId,
      cardCountry: month.cardCountry,
      originalFeeCents: feeCents,
      originalHostShareCents: hostShareCents,
      // Not collectable while the month runs: it has no day yet from which it can be collected.
      transferStatus: hostShareCents > 0 ? "not_due" : "not_owed",
      transferDueAt: null,
    })
    .onConflictDoNothing()
    .returning({ id: schema.payments.id });
  if (!payment) return;
  // No "charged to the customer" line here: the month has the only one.
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: feeCents, stripeRef: month.stripeChargeId, note: "membership month" });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: hostShareCents, stripeRef: month.stripeChargeId, note: "membership month" });
}

/** The one payment of a month that was charged in the host's own name, if the month has one. */
export async function ownPaymentOf(tx: Tx, monthId: string): Promise<Payment | undefined> {
  const [own] = await tx.select().from(schema.payments).where(and(eq(schema.payments.monthId, monthId), eq(schema.payments.kind, "member_month")));
  return own;
}

/**
 * Stripe took a pay-back's money out of the host's own Stripe account (a try that asked for it was accepted;
 * plans/78, piece 5b). Written down once for a line, with the month locked, whatever becomes of the pay-back
 * itself: the line is marked, so that no later try asks for it again, and the month's own payment says that this
 * much of it is refunded. Its fee and the host's share shrink in proportion, as for a call's refund; the helper
 * then gives the fee back to the cent and reads what is the host's anew (payments/host-side.ts,
 * settleHostSideAfterRefund).
 */
export async function noteTakenFromHost(tx: Tx, line: Pick<MembershipRefund, "id" | "monthId" | "amountCents">, now: Date): Promise<void> {
  const marked = await tx
    .update(schema.membershipRefunds)
    .set({ hostSideTaken: true })
    .where(and(eq(schema.membershipRefunds.id, line.id), eq(schema.membershipRefunds.hostSideTaken, false)))
    .returning({ id: schema.membershipRefunds.id });
  if (marked.length === 0) return;
  const seen = await ownPaymentOf(tx, line.monthId);
  if (!seen) return;
  const own = await lockPayment(tx, seen.id);
  if (own.chargedCents === null || own.originalHostShareCents === null) return;
  const split = (refundedCents: number) => splitAfterRefunds({ chargeCents: own.chargedCents!, refundedCents, originalHostShareCents: own.originalHostShareCents! });
  const before = split(own.refundedCents);
  const refundedCents = Math.min(own.chargedCents, own.refundedCents + line.amountCents);
  const after = split(refundedCents);
  // (A share that was sent stays "sent": nothing asks for the host's account after that, see payback.ts.)
  await tx
    .update(schema.payments)
    .set({ refundedCents, transferStatus: after.hostShareCents === 0 && own.transferStatus !== "sent" ? "not_owed" : own.transferStatus, updatedAt: now })
    .where(eq(schema.payments.id, own.id));
  await addLedgerEntry(tx, { paymentId: own.id, kind: "platform_fee", amountCents: after.feeCents - before.feeCents, stripeRef: null, note: "paid back to the member" });
  await addLedgerEntry(tx, { paymentId: own.id, kind: "host_share", amountCents: after.hostShareCents - before.hostShareCents, stripeRef: null, note: "paid back to the member" });
}

/**
 * The whole monthly amount is confirmed taken: the month runs, and all of it is free. Writes the
 * month's one "charged to the customer" line. Does nothing unless the month is still only held.
 */
export async function openMonth(tx: Tx, month: MembershipMonth, taken: { chargeId: string | null; at: Date }): Promise<MembershipMonth> {
  const opened = await tx
    .update(months)
    .set({ status: "running", freeCents: month.totalCents, takenAt: taken.at, takenCents: month.totalCents, stripeChargeId: taken.chargeId ?? month.stripeChargeId, updatedAt: taken.at })
    .where(and(eq(months.id, month.id), eq(months.status, "held")))
    .returning();
  if (opened.length === 0) return reread(tx, month.id);
  await addLedgerEntry(tx, { monthId: month.id, kind: "customer_charge", amountCents: month.totalCents, stripeRef: opened[0].stripeChargeId, note: "membership month" });
  await writeOwnPayment(tx, opened[0], taken.at);
  return opened[0];
}

/**
 * Owes money back to the member's card, once: `sourceKey` names the one event that owes it, and a
 * second call with the same key changes nothing. The money leaves "free" (its host-caused part
 * first, since that part is the one that is paid back anyway). Refused for a frozen month.
 * Returns the line, and whether this call is the one that made it.
 */
export async function owePayBack(
  tx: Tx,
  month: MembershipMonth,
  input: { amountCents: number; sourceKey: string; reason: string; paymentId?: string | null },
): Promise<{ refund: MembershipRefund; created: boolean }> {
  const [existing] = await tx.select().from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, input.sourceKey));
  if (existing) return { refund: existing, created: false };
  if (isFrozen(month)) throw new MoneyError("This month's charge is disputed at the member's bank, so nothing is paid back from it now.");
  if (!Number.isInteger(input.amountCents) || input.amountCents < 1 || input.amountCents > month.freeCents) throw new MoneyError("That is more than this month has free.");
  const [refund] = await tx
    .insert(schema.membershipRefunds)
    .values({ monthId: month.id, sourceKey: input.sourceKey, amountCents: input.amountCents, reason: input.reason, paymentId: input.paymentId ?? null })
    .returning();
  await tx
    .update(months)
    .set({
      freeCents: sql`${months.freeCents} - ${input.amountCents}`,
      hostCausedCents: sql`greatest(${months.hostCausedCents} - ${input.amountCents}, 0)`,
      toPayBackCents: sql`${months.toPayBackCents} + ${input.amountCents}`,
      updatedAt: new Date(),
    })
    .where(eq(months.id, month.id));
  return { refund, created: true };
}

/** Stripe confirmed a pay-back: the money moves from "to be paid back" to "paid back", once. */
export async function payBackDone(tx: Tx, refund: MembershipRefund, stripeRefundId: string, now: Date): Promise<boolean> {
  const marked = await tx
    .update(schema.membershipRefunds)
    .set({ status: "done", stripeRefundId, finishedAt: now })
    .where(and(eq(schema.membershipRefunds.id, refund.id), sql`${schema.membershipRefunds.status} <> 'done'`))
    .returning({ id: schema.membershipRefunds.id });
  if (marked.length === 0) return false;
  await tx
    .update(months)
    .set({ toPayBackCents: sql`${months.toPayBackCents} - ${refund.amountCents}`, paidBackCents: sql`${months.paidBackCents} + ${refund.amountCents}`, updatedAt: now })
    .where(eq(months.id, refund.monthId));
  await addLedgerEntry(tx, { monthId: refund.monthId, kind: "customer_refund", amountCents: -refund.amountCents, stripeRef: stripeRefundId, note: refund.reason });
  return true;
}

/**
 * The founder closes by hand a pay-back whose tries ended for good (plans/127-paid-by-hand.md), with the month
 * locked: Connect paid the member another way ("paid"), or nothing is owed after all ("not_owed"). Either way the
 * money leaves "to be paid back" for "paid back": the month has no other place for money that is neither the host's
 * nor time the member can still use. Only a line that is owed and stopped, so it happens once. The line carries no
 * refund number of Stripe's, so no message of Stripe's can ever undo it (`payBackUndone`). A payment by hand is
 * written into the books like a pay-back, with the founder's note; a line closed as not owed moved no money, and the
 * books get no line for it (the record of the founder's actions has the note).
 */
export async function payBackClosedByHand(tx: Tx, refund: Pick<MembershipRefund, "id" | "monthId" | "amountCents">, how: "paid" | "not_owed", note: string, now: Date): Promise<boolean> {
  const marked = await tx
    .update(schema.membershipRefunds)
    .set({ status: "done", byHand: how, finishedAt: now })
    .where(and(eq(schema.membershipRefunds.id, refund.id), eq(schema.membershipRefunds.status, "owed"), isNotNull(schema.membershipRefunds.stoppedAt)))
    .returning({ id: schema.membershipRefunds.id });
  if (marked.length === 0) return false;
  await tx
    .update(months)
    .set({ toPayBackCents: sql`${months.toPayBackCents} - ${refund.amountCents}`, paidBackCents: sql`${months.paidBackCents} + ${refund.amountCents}`, updatedAt: now })
    .where(eq(months.id, refund.monthId));
  if (how === "paid") await addLedgerEntry(tx, { monthId: refund.monthId, kind: "customer_refund", amountCents: -refund.amountCents, stripeRef: null, note: `Paid by hand, not through Stripe (pay-back ${refund.id}). The founder's note: ${note.slice(0, 500)}` });
  return true;
}

/**
 * The other way round, with the month locked: a pay-back that was recorded as paid and that Stripe then says failed
 * after all (the member's bank sent it back). The member got nothing, so it is owed again, as its next try: the
 * month has it "to be paid back" once more, what was written as gone back is written back, and a month that was
 * finished is closed again so that the pay-back job sends it. Only for the very refund of Stripe's the line carries,
 * and only while the line says it is done: so it happens once. Returns false when there was nothing to undo.
 */
export async function payBackUndone(tx: Tx, refundId: string, stripeRefundId: string, reason: string, now: Date): Promise<boolean> {
  const reopened = await tx
    .update(schema.membershipRefunds)
    .set({ status: "owed", stripeRefundId: null, attempt: sql`${schema.membershipRefunds.attempt} + 1`, lastFailedAt: now, finishedAt: null })
    .where(and(eq(schema.membershipRefunds.id, refundId), eq(schema.membershipRefunds.status, "done"), eq(schema.membershipRefunds.stripeRefundId, stripeRefundId)))
    .returning();
  if (reopened.length === 0) return false;
  const [refund] = reopened;
  await tx
    .update(months)
    .set({ toPayBackCents: sql`${months.toPayBackCents} + ${refund.amountCents}`, paidBackCents: sql`${months.paidBackCents} - ${refund.amountCents}`, status: sql`case when ${months.status} = 'finished' then 'closed' else ${months.status} end`, updatedAt: now })
    .where(eq(months.id, refund.monthId));
  await addLedgerEntry(tx, { monthId: refund.monthId, kind: "customer_refund", amountCents: refund.amountCents, stripeRef: stripeRefundId, note: `The pay-back ${refund.id} failed at Stripe after it had been confirmed (${reason.slice(0, 200)}). It is owed again.` });
  return true;
}

/**
 * The reason on the amount that goes back to the card at a month's end
 * (plans/130-host-warned-before-cancelling-a-members-call.md): when all of it came from calls the host cancelled
 * herself, that is what it says.
 */
async function endReason(tx: Tx, month: MembershipMonth): Promise<string> {
  if (month.hostCallsPausedAt) return monthEndReason({ hostPaused: true, onlyCancelled: false });
  const calls = await tx
    .select({ status: schema.payments.status, bookedCents: schema.payments.bookedCents, chargedCents: schema.payments.chargedCents, refundedCents: schema.payments.refundedCents, cancelledBy: schema.calls.cancelledBy })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(schema.payments.monthId, month.id), eq(schema.payments.kind, "member_call")));
  return monthEndReason({ hostPaused: false, onlyCancelled: onlyHostCancels(calls) });
}

/**
 * The end of a month (the rulebook's step 5): it is closed for bookings, and its free money is
 * split. The host-caused part is owed back to the card; the rest has expired, and becomes the
 * month's one "expired time" payment, which the host collects like any other share.
 * Does nothing unless the month is running. A frozen month is closed but its money is not moved.
 */
export async function closeAtEnd(tx: Tx, month: MembershipMonth, now: Date): Promise<MembershipMonth> {
  if (month.status !== "running") return month;
  if (isFrozen(month)) {
    const [closed] = await tx.update(months).set({ status: "closed", updatedAt: now }).where(and(eq(months.id, month.id), eq(months.status, "running"))).returning();
    return closed ?? reread(tx, month.id);
  }
  const { expiredCents, payBackCents } = splitAtEnd(month);
  if (payBackCents > 0) await owePayBack(tx, month, { amountCents: payBackCents, sourceKey: `monthend:${month.id}`, reason: await endReason(tx, month) });

  // What reaches the host of the expired money, by the rulebook's "The fee": the percentages, and the
  // month's fixed part if no amount of this month has carried it yet.
  const terms = feeTermsFor(month);
  const split = splitCharge(expiredCents, terms, month.cardCountry !== null && month.cardCountry !== "US");
  const [closed] = await tx
    .update(months)
    .set({
      status: "closed",
      freeCents: sql`${months.freeCents} - ${expiredCents}`,
      expiredCents: sql`${months.expiredCents} + ${expiredCents}`,
      fixedFeePlaced: month.fixedFeePlaced || expiredCents > 0,
      updatedAt: now,
    })
    .where(and(eq(months.id, month.id), eq(months.status, "running")))
    .returning();
  if (!closed) return reread(tx, month.id);
  // (A month paid in the host's name has its one payment already, written at the taking: expired money is part of it.)
  if (expiredCents > 0 && !month.sellerCountry) {
    const [payment] = await tx
      .insert(schema.payments)
      .values({
        kind: "member_expired",
        monthId: month.id,
        currency: month.currency,
        // No call. The stretch it stands for is the month itself.
        coversFrom: month.startsAt ?? now,
        coversUntil: month.endsAt ?? now,
        pricePer15Cents: month.pricePer15Cents,
        bookedCents: expiredCents,
        feePercentBps: terms.percentBps,
        feeFixedCents: terms.fixedCents,
        feeForeignCardBps: terms.foreignCardBps,
        status: "charged",
        chargedCents: expiredCents,
        chargeReason: "expired",
        chargedAt: now,
        // The month's charge is the charge the host's transfer names. The month keeps its PaymentIntent to itself.
        stripeChargeId: month.stripeChargeId,
        cardCountry: month.cardCountry,
        originalFeeCents: split.feeCents,
        originalHostShareCents: split.hostShareCents,
        transferStatus: split.hostShareCents > 0 ? "not_due" : "not_owed",
        transferDueAt: split.hostShareCents > 0 ? new Date((month.endsAt ?? now).getTime() + COLLECT_EXPIRED_AFTER_MS) : null,
      })
      .returning({ id: schema.payments.id });
    // No "charged to the customer" line here: the month has the only one.
    await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: split.feeCents, stripeRef: month.stripeChargeId, note: "expired member time" });
    await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: split.hostShareCents, stripeRef: month.stripeChargeId, note: "expired member time" });
  }
  return closed;
}

/** A closed month with nothing set aside and nothing owed back, and no dispute holding it, is finished. */
export async function finishIfSettled(tx: Tx, month: MembershipMonth, now: Date): Promise<MembershipMonth> {
  if (month.status !== "closed" || isFrozen(month) || month.setAsideCents !== 0 || month.toPayBackCents !== 0 || month.freeCents !== 0) return month;
  const [finished] = await tx.update(months).set({ status: "finished", updatedAt: now }).where(and(eq(months.id, month.id), eq(months.status, "closed"))).returning();
  if (finished) await setOwnPaymentReady(tx, finished, now);
  return finished ?? reread(tx, month.id);
}

/**
 * A month charged in the host's own name is finished: its own payment (writeOwnPayment) gets the day from which
 * the host can collect it (plans/78-six-more-host-countries/05-memberships.md, piece 5c). That is a day after the
 * month's end, as for expired time, and not before any of its calls could be collected if it were paid by card
 * (a day after the call, two after a refund request). Written anew each time the month is finished: a month can
 * be opened again by time given back, and is then not collectable until it is finished once more (collect.ts).
 */
async function setOwnPaymentReady(tx: Tx, month: MembershipMonth, now: Date): Promise<void> {
  if (!month.sellerCountry) return;
  const seen = await ownPaymentOf(tx, month.id);
  if (!seen) return;
  const own = await lockPayment(tx, seen.id);
  if (own.transferStatus !== "not_due" && own.transferStatus !== "due") return;
  const calls = await tx
    .select({ endsAt: schema.calls.endsAt, asked: sql<boolean>`exists (select 1 from ${schema.refundRequests} where ${schema.refundRequests.callId} = ${schema.calls.id})` })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(schema.payments.monthId, month.id), eq(schema.payments.kind, "member_call"), eq(schema.payments.status, "charged")));
  const chargedAt = own.chargedAt ?? now;
  const days = [(month.endsAt ?? now).getTime() + COLLECT_EXPIRED_AFTER_MS, ...calls.map((call) => readyToCollectAt({ callEndsAt: call.endsAt, chargedAt, refundAsked: call.asked }).getTime())];
  await tx.update(schema.payments).set({ transferDueAt: new Date(Math.max(...days)), updatedAt: now }).where(eq(schema.payments.id, own.id));
}

/**
 * A charge first found after the fact (plans/20, syncMonth): Stripe took a month's whole amount
 * although we had not opened it. It is recorded once, and all of it is owed back. The month
 * becomes "closed", so the six places hold. Gives no time.
 */
export async function recordChargeOwedBack(tx: Tx, month: MembershipMonth, taken: { chargeId: string | null; at: Date }): Promise<MembershipMonth> {
  if (month.status !== "to_pay" && month.status !== "held" && month.status !== "given_up") return month;
  const [recorded] = await tx
    .update(months)
    .set({ status: "closed", toPayBackCents: month.totalCents, takenAt: taken.at, takenCents: month.totalCents, stripeChargeId: taken.chargeId ?? month.stripeChargeId, updatedAt: taken.at })
    .where(and(eq(months.id, month.id), eq(months.status, month.status)))
    .returning();
  if (!recorded) return reread(tx, month.id);
  await addLedgerEntry(tx, { monthId: month.id, kind: "customer_charge", amountCents: month.totalCents, stripeRef: recorded.stripeChargeId, note: "membership month, taken after it was given up" });
  // In the host's name the money is in the host's own Stripe account all the same: written down, so the books know of it.
  await writeOwnPayment(tx, recorded, taken.at);
  await tx
    .insert(schema.membershipRefunds)
    .values({ monthId: month.id, sourceKey: `late:${month.id}`, amountCents: month.totalCents, reason: "This payment went through after the month had been given up, so all of it is paid back." })
    .onConflictDoNothing();
  return recorded;
}

/**
 * Stripe took a different amount than the month's whole amount. The month stays out of the six
 * places (they are all zero), remembers what Stripe really took, and waits for the founder.
 */
const oddAmount = (cents: number, currency: string): string => (currency === "usd" ? `$${(cents / 100).toFixed(2)}` : moneyText(cents, currency));

export async function recordOddCharge(tx: Tx, month: MembershipMonth, taken: { cents: number; chargeId: string | null; at: Date }): Promise<MembershipMonth> {
  if (month.takenAt) return month;
  const [marked] = await tx
    .update(months)
    .set({
      // (In the month's money: plans/182, part 7. For US dollars exactly as it always read.)
      problem: `Stripe took ${oddAmount(taken.cents, month.currency)} for this month, not the whole ${oddAmount(month.totalCents, month.currency)}. Nothing was given for it. Please settle it by hand.`,
      takenCents: taken.cents,
      takenAt: taken.at,
      stripeChargeId: taken.chargeId ?? month.stripeChargeId,
      updatedAt: taken.at,
    })
    .where(eq(months.id, month.id))
    .returning();
  await addLedgerEntry(tx, { monthId: month.id, kind: "customer_charge", amountCents: taken.cents, stripeRef: marked.stripeChargeId, note: "membership month, an amount that does not match" });
  return marked;
}

/** Records where a month's bank dispute stands. Returns the month, and whether this is the first we record of a dispute on it. */
export async function setDispute(tx: Tx, month: MembershipMonth, state: "open" | "won" | "lost", now: Date): Promise<{ month: MembershipMonth; first: boolean }> {
  if (month.dispute === state) return { month, first: false };
  const [updated] = await tx.update(months).set({ dispute: state, updatedAt: now }).where(eq(months.id, month.id)).returning();
  return { month: updated, first: month.dispute === "none" };
}

// ---------------------------------------------------------------------------
// Part two: the movements of a call. Set aside, used, come back, and time given back.
// Each runs in the caller's step with the month locked, changes its places in ONE statement,
// and asks Stripe nothing. None of them runs for a frozen month: the callers pass over those.
// ---------------------------------------------------------------------------

/** Whether a member can still book from this month: the current month of an active membership, running, not frozen, and not yet over. */
export function canBookFrom(locked: LockedMonth, now: Date): boolean {
  const { membership, month } = locked;
  return membership.currentMonthId === month.id && membership.period === month.period && membership.status === "active" && month.status === "running" && !isFrozen(month) && Boolean(month.endsAt && now < month.endsAt);
}

/**
 * A booking sets money aside: free becomes set aside. Money that would expire is taken first;
 * money that came back because of the host is used last. Returns how much of it was host-caused
 * money, which the booking's payment remembers, so each part can go back where it came from.
 */
export async function setAside(tx: Tx, month: MembershipMonth, cents: number): Promise<{ hostCausedCents: number }> {
  if (!Number.isInteger(cents) || cents < 1) throw new MoneyError("There is nothing to set aside.");
  if (month.status !== "running" || isFrozen(month)) throw new MoneyError("This month cannot be booked from at the moment.");
  if (cents > month.freeCents) throw new MoneyError("There is not enough membership time left for this.");
  const hostCausedCents = Math.max(0, cents - (month.freeCents - month.hostCausedCents));
  const moved = await tx
    .update(months)
    .set({ freeCents: sql`${months.freeCents} - ${cents}`, hostCausedCents: sql`${months.hostCausedCents} - ${hostCausedCents}`, setAsideCents: sql`${months.setAsideCents} + ${cents}`, updatedAt: new Date() })
    .where(and(eq(months.id, month.id), eq(months.status, "running"), sql`${months.freeCents} >= ${cents}`))
    .returning({ id: months.id });
  if (moved.length === 0) throw new MoneyError("There is not enough membership time left for this.");
  return { hostCausedCents };
}

/**
 * A call took this much of what was set aside for it: set aside becomes used. Marks the month's
 * fixed 30 cents as placed when this is the amount that carries it.
 */
export async function spendSetAside(tx: Tx, monthId: string, cents: number, placesFixedFee: boolean): Promise<void> {
  if (cents < 1) return;
  await tx
    .update(months)
    .set({ setAsideCents: sql`${months.setAsideCents} - ${cents}`, usedCents: sql`${months.usedCents} + ${cents}`, ...(placesFixedFee ? { fixedFeePlaced: true } : {}), updatedAt: new Date() })
    .where(eq(months.id, monthId));
}

type Return = { cents: number; hostCausedCents: number; sourceKey: string; reason: string; paymentId: string; now: Date; /** Never free again, also while the member can still book: owed to the card (time given back after the host collected its share). */ toCard?: boolean };

/**
 * Money comes back from one of two places (set aside, for a call that was cancelled or used less
 * than was set aside; used, for time a host or the founder gives back afterwards). It goes to
 * one of two places, by the rulebook's step 4: free again, for as long as the member can still
 * book from that month; otherwise owed to the member's card, once, under `sourceKey`.
 * Returns where it went, or null if this very return was already recorded.
 */
async function returnFrom(tx: Tx, locked: LockedMonth, from: "setAsideCents" | "usedCents", input: Return): Promise<"free" | "card" | null> {
  const { month } = locked;
  if (input.cents < 1) return null;
  const column = months[from];
  if (!input.toCard && canBookFrom(locked, input.now)) {
    await tx
      .update(months)
      .set({ [from]: sql`${column} - ${input.cents}`, freeCents: sql`${months.freeCents} + ${input.cents}`, hostCausedCents: sql`${months.hostCausedCents} + ${Math.min(input.hostCausedCents, input.cents)}`, updatedAt: input.now })
      .where(eq(months.id, month.id));
    return "free";
  }
  const owed = await tx
    .insert(schema.membershipRefunds)
    .values({ monthId: month.id, sourceKey: input.sourceKey, amountCents: input.cents, reason: input.reason, paymentId: input.paymentId })
    .onConflictDoNothing()
    .returning({ id: schema.membershipRefunds.id });
  if (owed.length === 0) return null;
  // A month that was already finished has something owed back again (time given back before the host collected):
  // it is "closed" once more, so the pay-back job sends it, and it is finished again when Stripe has confirmed.
  await tx
    .update(months)
    .set({ [from]: sql`${column} - ${input.cents}`, toPayBackCents: sql`${months.toPayBackCents} + ${input.cents}`, status: sql`case when ${months.status} = 'finished' then 'closed' else ${months.status} end`, updatedAt: input.now })
    .where(eq(months.id, month.id));
  return "card";
}

/** Set aside comes back: a call was cancelled, or used less than was set aside for it. */
export const comeBack = (tx: Tx, locked: LockedMonth, input: Return) => returnFrom(tx, locked, "setAsideCents", input);

/** Used comes back: a host or the founder gives time back after the money was used. */
export const giveUsedBack = (tx: Tx, locked: LockedMonth, input: Return) => returnFrom(tx, locked, "usedCents", input);
