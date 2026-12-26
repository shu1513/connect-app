/**
 * The money of a call reported with "Someone else took my call", decided by the app and not by
 * staff (plans/179-someone-else-took-my-call-without-staff.md, part 1).
 *
 * The founder's rule: in the call together for 3 minutes or less, and the customer is not
 * charged; longer, and the call is charged as usual. It is read from the call's finished record,
 * so the step is tried right after the report and then by the helper on every round, until the
 * record is final and nothing of the call's money is in between. Only then is the outcome written
 * on the report, and the customer emailed it. Every step can be run again.
 */
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { errorSummary, queueEmail } from "@/lib/email";
import { loadAttendance } from "@/lib/attendance/load";
import { total } from "@/lib/attendance/calc";
import { wereTogether } from "@/lib/attendance/together";
import { releasePayment } from "@/lib/payments/actions";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { REVIEW_WINDOW_MS } from "@/lib/payments/rules";
import { ordinaryPayments } from "@/lib/payments/take";
import { receiverLanguages } from "@/lib/receiver-language";
import { safetyEmailSaid } from "./email-said";
import { reportMoneyEmail, type ReportFound } from "./person-emails";
import { chargeAsUsual, giveCallBack } from "./stand-in";
import { standInOutcome, standInStep, type StandInStep } from "./stand-in-rules";
import { STAND_IN, STAND_IN_NEVER_TOGETHER, STAND_IN_WORDS, standInReferenceOf, type StandInMoney } from "./stand-in-words";

type Report = typeof schema.reports.$inferSelect;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_FOUND: Record<Exclude<StandInMoney, "with_bank">, ReportFound> = { not_charged: "notCharged", charged: "charged", nothing_left: "nothingLeft" };

/**
 * What the call's record says to do now (stand-in-rules.ts). "Final" is the money code's own test
 * (payments/owed.ts): the wait after the room's end is over AND the room is written down as closed.
 * The time for deciding ends 3 days after the call's booked end, like the review of every call.
 */
async function stepFor(call: Call, now: Date): Promise<StandInStep> {
  const attendance = await loadAttendance(call, now);
  const events = attendance.events.map((event) => ({ type: event.type, identity: event.participantIdentity, sessionId: event.participantSessionId, time: event.providerTime.getTime() }));
  return standInStep({
    cancelled: call.cancelledAt !== null,
    final: attendance.final && call.closedAt !== null,
    addsUp: attendance.result.status === "complete",
    everTogether: wereTogether(call, events, now.getTime()),
    togetherSeconds: total(attendance.result.togetherIntervals),
    pastCutOff: now.getTime() >= call.endsAt.getTime() + REVIEW_WINDOW_MS,
  });
}

/**
 * At the cut-off, with a record that never added up: a part of a call that is paid for afterwards and has no hold
 * is closed, so that nothing is asked of the customer's bank and nothing stays owed. (A hold is let go at its own
 * cut-off by the helper, payments/jobs.ts and membership/calls.ts; only these parts had none.)
 */
async function closeUnheldParts(callId: string, reference: number): Promise<void> {
  for (const payment of await ordinaryPayments(db, callId)) {
    if (payment.status !== "awaiting_payment" || !payment.payAfter || !payment.needsReview || standInReferenceOf(payment.reviewReason) !== reference) continue;
    await releasePayment({ paymentId: payment.id, note: STAND_IN_WORDS.letGoUnclear });
  }
}

/** What stands on the call's payments right now, for `standInOutcome`. */
async function standsNow(callId: string, reference: number): Promise<{ moving: boolean; marked: boolean; taken: boolean; toCharge: boolean }> {
  const payments = await ordinaryPayments(db, callId);
  const ids = payments.map((payment) => payment.id);
  const open = (payment: (typeof payments)[number]) => payment.status === "held" || (payment.status === "awaiting_payment" && payment.payAfter);
  if (ids.length === 0) return { moving: false, marked: false, taken: false, toCharge: false };
  // (A hold whose own recording is not finished is a hold all the same; only money on its way out or back is "moving".)
  const [operation] = await db
    .select({ id: schema.moneyOperations.id })
    .from(schema.moneyOperations)
    .where(and(inArray(schema.moneyOperations.paymentId, ids), eq(schema.moneyOperations.status, "started"), ne(schema.moneyOperations.kind, "hold")))
    .limit(1);
  const [refund] = await db
    .select({ id: schema.refunds.id })
    .from(schema.refunds)
    .where(and(inArray(schema.refunds.paymentId, ids), eq(schema.refunds.status, "in_progress")))
    .limit(1);
  return {
    moving: operation !== undefined || refund !== undefined,
    marked: payments.some((payment) => open(payment) && payment.needsReview && standInReferenceOf(payment.reviewReason) === reference),
    taken: payments.some((payment) => payment.status === "charged" && (payment.chargedCents ?? 0) > payment.refundedCents),
    toCharge: payments.some((payment) => open(payment) && !(payment.needsReview && standInReferenceOf(payment.reviewReason) === reference)),
  };
}

/**
 * Decides the money of one such report, if it can be decided now. Answers what is written on the
 * report, or "later" while the call's record is not final or a money step is still under way.
 *
 * `tell`: whether the customer is emailed the outcome. Not when the thank-you right after his
 * report says it already (as few emails as possible).
 */
export async function settleStandInMoney(reportId: string, now: Date, options: { tell: boolean } = { tell: true }): Promise<StandInMoney | "later"> {
  const [report] = UUID.test(reportId) ? await db.select().from(schema.reports).where(eq(schema.reports.id, reportId)) : [];
  if (!report || report.reason !== STAND_IN || report.context !== "call") return "later";
  if (report.moneyOutcome) return report.moneyOutcome as StandInMoney;
  const [call] = UUID.test(report.contextId) ? await db.select().from(schema.calls).where(eq(schema.calls.id, report.contextId)) : [];
  // (A call that is gone has no money left to decide.)
  if (!call) return write(report, "nothing_left", false, false, now);
  // A call with no price has no money to decide, and nothing to email about.
  if (call.pricePer15Cents === 0) return write(report, "nothing_left", false, false, now);

  const step = await stepFor(call, now);
  if (step === "wait") return "later";
  let withBank = false;
  try {
    if (step === "give_back") ({ withBank } = await giveCallBack({ callId: call.id, now }));
    else if (step === "cut_off") await closeUnheldParts(call.id, report.reference);
    else await chargeAsUsual(call.id, report.reference);
  } catch (error) {
    // A money step that cannot be done right now (Stripe's answer to an earlier step is still out, a refund
    // failed): nothing is written, and the next round tries again.
    if (error instanceof MoneyError || error instanceof OutcomeUnknownError) {
      console.error(`[safety] the money of report R-${report.reference} could not be settled just now (${errorSummary(error)}); will retry`);
      return "later";
    }
    throw error;
  }
  const outcome = standInOutcome(step, { ...(await standsNow(call.id, report.reference)), withBank });
  if (outcome === "later") return "later";
  return write(report, outcome, step === "never_met", options.tell, now);
}

/**
 * Writes the outcome on the report, once. A report that was let in on a guess (the two never met)
 * closes by itself in the same step, with its reason. The customer's one email about this report
 * goes out with it; none when his bank decides the charge.
 */
async function write(report: Report, outcome: StandInMoney, neverMet: boolean, tell: boolean, now: Date): Promise<StandInMoney> {
  return db.transaction(async (tx) => {
    const [written] = await tx
      .update(schema.reports)
      .set({ moneyDecidedAt: now, moneyOutcome: outcome })
      .where(and(eq(schema.reports.id, report.id), isNull(schema.reports.moneyDecidedAt)))
      .returning({ id: schema.reports.id });
    if (!written) {
      // Another step wrote it a moment ago: that one stands.
      const [again] = await tx.select({ outcome: schema.reports.moneyOutcome }).from(schema.reports).where(eq(schema.reports.id, report.id));
      return (again?.outcome as StandInMoney | null) ?? outcome;
    }
    if (neverMet) await tx.update(schema.reports).set({ status: "closed", adminNote: STAND_IN_NEVER_TOGETHER, closedAt: now }).where(and(eq(schema.reports.id, report.id), eq(schema.reports.status, "open")));
    if (tell && outcome !== "with_bank") {
      const [reporter] = await tx.select().from(schema.user).where(eq(schema.user.id, report.reporterId));
      if (reporter) {
        const said = safetyEmailSaid(await receiverLanguages(tx).of(reporter));
        await queueEmail(tx, { to: reporter.email, ...reportMoneyEmail(said, { name: reporter.name, reference: report.reference, found: EMAIL_FOUND[outcome] }), key: `report-money:${report.id}` });
      }
    }
    return outcome;
  });
}

/**
 * The helper's round: every such report whose money is not decided yet, open or closed. One
 * report's trouble never holds up the next. `only`: just these reports (the check scripts).
 */
export async function runStandInMoney(now: Date, only?: string[]): Promise<void> {
  if (only?.length === 0) return;
  const waiting = await db
    .select({ id: schema.reports.id, reference: schema.reports.reference })
    .from(schema.reports)
    .where(and(eq(schema.reports.reason, STAND_IN), eq(schema.reports.context, "call"), isNull(schema.reports.moneyDecidedAt), only ? inArray(schema.reports.id, only) : undefined))
    .orderBy(schema.reports.createdAt);
  for (const report of waiting) {
    await settleStandInMoney(report.id, now).catch((error) => console.error(`[safety] deciding the money of report R-${report.reference} ran into an error (${errorSummary(error)}); will retry`));
  }
}
