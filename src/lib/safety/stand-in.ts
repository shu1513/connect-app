/**
 * The report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1;
 * plans/179-someone-else-took-my-call-without-staff.md): who may make it, how the customer's
 * money waits because of it, the two things that can become of that money, and the count behind
 * the pause at the second report. The report itself, its closing and the pause are in reports.ts,
 * which calls in here. The app decides the money by itself, by the call's record
 * (stand-in-money.ts, which calls the two money steps below).
 *
 * A payment that waits carries the review mark that exists, with one fixed sentence that names
 * the report (stand-in-words.ts); the helper then leaves it alone, and lets it go at the cut-off
 * that exists if the record never becomes final (payments/jobs.ts, membership/calls.ts).
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, gte, isNotNull, isNull, ne, or, sql, type SQLWrapper } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { holdsIdentityNotice } from "@/legal/accept";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { loadAttendance, type LoadedAttendance } from "@/lib/attendance/load";
import { secondsTogetherInRoom, wereTogether } from "@/lib/attendance/together";
import { roomClosesAt, roomOpensAt } from "@/lib/calls";
import { decideMemberReview, memberDecisionDeadline, monthIsFrozen } from "@/lib/membership/calls";
import { giveTimeBack } from "@/lib/membership/give-back";
import { lockMonthsOfCall } from "@/lib/membership/locks";
import { refundPayment, releasePayment } from "@/lib/payments/actions";
import { FAILED_BY_DISPUTE, takesNoMoreRefunds } from "@/lib/payments/refund-tries";
import { lockPayment, MoneyError, WithBankError, type Tx } from "@/lib/payments/operations";
import { decisionDeadline } from "@/lib/payments/rules";
import { ordinaryPayments } from "@/lib/payments/take";
import { Refusal } from "@/lib/home/refusal";
import { AUTO_PAUSE } from "./auto-pause-rules";
import { REPORT_REFUSALS } from "./report-sentences";
import { reallyPaidCall } from "./paid-call";
import { standInCount, standInInTime } from "./stand-in-rules";
import { STAND_IN, STAND_IN_CONFIRMED, STAND_IN_REPORT_HOURS, STAND_IN_WORDS, standInReviewReason, stripeIdentityUrl } from "./stand-in-words";

type Reader = Pick<typeof db, "select">;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Why this person cannot choose the reason for this call, as a refusal that knows its sentence (the area
 * "report-refusals": whoever catches it says it in the reader's language); null when they can. Only the call's customer, once for each call, and only when the room's log shows him
 * and the host in the room at the same moment (decision 2; `wereTogether` says what counts). And only for a day
 * after the call's booked end (plans/179, decision 3): the money is decided with nobody looking, so a report weeks
 * later must not take money back from a host.
 */
export async function standInRefusal(reader: Reader, reporterId: string, call: Pick<Call, "id" | "hostId" | "customerId" | "endsAt">, now: Date): Promise<Refusal | null> {
  if (call.customerId !== reporterId) return new Refusal(REPORT_REFUSALS.standInNotForYou);
  const [earlier] = await reader
    .select({ reference: schema.reports.reference })
    .from(schema.reports)
    .where(and(eq(schema.reports.reporterId, reporterId), eq(schema.reports.reason, STAND_IN), eq(schema.reports.context, "call"), eq(schema.reports.contextId, call.id)));
  if (earlier) return new Refusal(REPORT_REFUSALS.standInAlready, { reference: String(earlier.reference) });
  if (!standInInTime(call.endsAt, now)) return new Refusal(REPORT_REFUSALS.standInTooLate, { hours: STAND_IN_REPORT_HOURS });
  const events = await reader
    .select({ type: schema.attendanceEvents.type, identity: schema.attendanceEvents.participantIdentity, sessionId: schema.attendanceEvents.participantSessionId, at: schema.attendanceEvents.providerTime })
    .from(schema.attendanceEvents)
    .where(eq(schema.attendanceEvents.callId, call.id));
  const together = wereTogether(call, events.map((event) => ({ type: event.type, identity: event.identity, sessionId: event.sessionId, time: event.at.getTime() })), now.getTime());
  return together ? null : new Refusal(REPORT_REFUSALS.standInNotForYou);
}

/** Whether the report form offers this person the reason for this call. (The server decides again when the report is sent.) */
export async function mayReportStandIn(reporterId: string, callId: string, now: Date): Promise<boolean> {
  if (!UUID.test(callId)) return false;
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
  return call !== undefined && (await standInRefusal(db, reporterId, call, now)) === null;
}

/**
 * The money waits (decision 3): every payment of the call that is on hold is marked for review
 * with the report's sentence. One that is under review already (its record did not add up) gets
 * the sentence put before its own reason, so that the review list sends staff to the report
 * instead of offering "Charge", and the reason is there again if staff find it was the host.
 * Called in the report's own step,
 * which holds the call's months and its row; the payments are held here, in the order the money
 * step uses (take.ts), so the report comes before the money is taken or after it, never in the
 * middle. A charge that is already on its way to Stripe is left alone and counts as taken.
 *
 * Says what it found: `waits`, money is on hold and now waits for the app's decision; `taken`, money was taken
 * already, and stays taken until then.
 */
export async function holdMoneyForStandIn(tx: Tx, callId: string, reference: number): Promise<{ waits: boolean; taken: boolean }> {
  let waits = false;
  let taken = false;
  for (const { id } of await ordinaryPayments(tx, callId)) {
    const payment = await lockPayment(tx, id);
    if (payment.status === "charged" && (payment.chargedCents ?? 0) > payment.refundedCents) taken = true;
    // A part of a call that is paid for afterwards (plans/85-call-now-pay-after.md) and is not held yet waits too:
    // the bank is not asked for it, and nothing is written down as owed, until staff have decided (pay-after.ts).
    const notAskedYet = payment.status === "awaiting_payment" && payment.payAfter;
    if (payment.status !== "held" && !notAskedYet) continue;
    // (Only money on its way OUT is left alone. A hold whose own recording is not finished yet is a hold all the
    // same, and is marked: more time added in a call can be accepted in that state, extend.ts.)
    const [inFlight] = await tx
      .select({ kind: schema.moneyOperations.kind })
      .from(schema.moneyOperations)
      .where(and(eq(schema.moneyOperations.paymentId, id), eq(schema.moneyOperations.status, "started"), ne(schema.moneyOperations.kind, "hold")));
    if (inFlight) {
      if (inFlight.kind === "capture") taken = true;
      continue;
    }
    waits = true;
    const reason = payment.needsReview && payment.reviewReason ? `${standInReviewReason(reference)} ${payment.reviewReason}` : standInReviewReason(reference);
    await tx.update(schema.payments).set({ needsReview: true, reviewReason: reason, updatedAt: new Date() }).where(eq(schema.payments.id, id));
  }
  return { waits, taken };
}

/**
 * The two were in the call together for 3 minutes or less (plans/179, decision 1): every hold of
 * the call is let go, as the "Release" button of the review list does, and money already taken is
 * given back in full, with the calls the founder's refund page makes (which settle what a host
 * then owes). Nobody decided it: the refund is written with no person in "decided by".
 *
 * Each payment is its own step, and the whole can be run again: what is already let go or given
 * back is passed over. Throws what the money steps throw (`MoneyError`, `OutcomeUnknownError`)
 * when one of them cannot be done right now; the helper's next round then tries again.
 *
 * `withBank`: the payments of the call that the customer's bank decides, because he disputed the
 * charge (or the month of a member's call) there: each was left as it is, and is not given back as
 * well (plans/47-bank-disputes.md).
 *
 * Throws `RefundFailedError` when Stripe took a refund and then said it failed, or refuses any
 * further refund of the charge: trying again cannot help, and staff finish it by hand.
 */
export class RefundFailedError extends MoneyError {}

export async function giveCallBack(input: { callId: string; now: Date }): Promise<{ withBank: string[] }> {
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, input.callId));
  if (!call) return { withBank: [] };
  const withBank: string[] = [];
  // (The reason says what happened. It names no ground of the founder's refund page: the app found no mistake,
  // fraud or broken rule, it applied the 3-minute rule to a report.)
  const reason = STAND_IN_WORDS.refundSentence;
  for (const payment of await ordinaryPayments(db, call.id)) {
    const fromMembership = payment.kind === "member_call";
    if (payment.status === "held") {
      if (!fromMembership) await releasePayment({ paymentId: payment.id, note: STAND_IN_WORDS.letGo });
      // A member's time whose month he has disputed at his bank: nothing of that month moves until the bank has
      // decided (membership/calls.ts), so it is left as it is.
      else if (payment.monthId && (await monthIsFrozen(payment.monthId))) withBank.push(payment.id);
      // (Past its cut-off the helper is about to give a member's time back by itself; there is nothing left to decide.)
      else if (input.now < memberDecisionDeadline(call)) await decideMemberReview({ paymentId: payment.id, amountCents: null, frozen: null, now: input.now });
      continue;
    }
    // A part that is paid for afterwards and was never held, also one the customer was told he owes: closed, so
    // that nothing is asked of his bank and nothing is owed. (While the bank's answer to a try is still out, this
    // throws, and the next round tries again.)
    if (payment.status === "awaiting_payment" && payment.payAfter) {
      await releasePayment({ paymentId: payment.id, note: STAND_IN_WORDS.letGo });
      continue;
    }
    if (payment.status !== "charged") continue;
    // What is left to give back, without what is already on its way back.
    const [pending] = await db
      .select({ cents: sql<number>`coalesce(sum(${schema.refunds.amountCents}), 0)::int` })
      .from(schema.refunds)
      .where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.status, "in_progress")));
    const left = (payment.chargedCents ?? 0) - payment.refundedCents - pending.cents;
    if (left <= 0) continue;
    const refund = { paymentId: payment.id, amountCents: left, decidedBy: null, decidedAs: "admin" as const, reason, afterCollection: true, requestId: randomUUID() };
    try {
      if (fromMembership) {
        await giveTimeBack({ ...refund, now: input.now });
        continue;
      }
      await refundPayment(refund);
    } catch (error) {
      // Stripe takes no further refund of a charge one of whose refunds failed at the customer's bank (refund-tries.ts).
      if (error instanceof MoneyError && takesNoMoreRefunds(error.message)) throw new RefundFailedError(error.message);
      if (!(error instanceof WithBankError)) throw error;
      withBank.push(payment.id);
      continue;
    }
    // Stripe can answer a refund with "failed" without refusing the request. Then nothing went back, and Stripe's
    // own guide says another way must be found: staff finish it by hand.
    const [line] = await db.select({ status: schema.refunds.status, failure: schema.refunds.failure }).from(schema.refunds).where(eq(schema.refunds.id, refund.requestId));
    // (He disputed the charge at his bank while the refund was on its way: the bank decides it, like any disputed charge.)
    if (line?.status === "failed" && line.failure === FAILED_BY_DISPUTE) withBank.push(payment.id);
    else if (line?.status === "failed") throw new RefundFailedError("Stripe did not make the refund for this call. Nothing was given back.");
  }
  return { withBank };
}

/**
 * The two were in the call together for more than 3 minutes (plans/179, decision 1): the review
 * mark comes off the payments that carry this report's sentence, and the helper takes the money as
 * for every call. A payment that was under review for another reason before the report goes back
 * to that review, with its own reason. Answers whether anything of the call is still charged or
 * to be charged.
 *
 * Never after the cut-off: a payment whose time for deciding has passed stays marked, and the
 * helper lets it go on its next round. Undecided by the cut-off means never charged.
 */
export async function chargeAsUsual(callId: string, reference: number): Promise<{ charged: boolean }> {
  return db.transaction(async (tx) => {
    await lockMonthsOfCall(tx, callId);
    const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
    if (!call) return { charged: false };
    const mark = standInReviewReason(reference);
    let charged = false;
    for (const { id } of await ordinaryPayments(tx, callId)) {
      const payment = await lockPayment(tx, id);
      if (payment.status === "charged" && (payment.chargedCents ?? 0) > payment.refundedCents) charged = true;
      // A part that is paid for afterwards and is not held: its mark comes off (nothing of it is held, so no hold
      // can run out), and the helper asks the bank as for every such call.
      if (payment.status === "awaiting_payment" && payment.payAfter) {
        if (payment.needsReview && payment.reviewReason?.startsWith(mark)) {
          const own = payment.reviewReason.slice(mark.length).trim();
          await tx.update(schema.payments).set({ needsReview: own !== "", reviewReason: own || null, updatedAt: new Date() }).where(eq(schema.payments.id, id));
        }
        charged = true;
        continue;
      }
      if (payment.status !== "held") continue;
      if (!payment.needsReview || !payment.reviewReason?.startsWith(mark)) {
        charged = true;
        continue;
      }
      // (The clock is read with the locks held: the step may have waited for them.)
      const cutOff = payment.kind === "member_call" ? memberDecisionDeadline(call) : decisionDeadline({ callEndsAt: call.endsAt, holdExpiresAt: payment.holdExpiresAt ?? call.endsAt });
      if (new Date() >= cutOff) continue;
      const own = payment.reviewReason.slice(mark.length).trim();
      await tx.update(schema.payments).set({ needsReview: own !== "", reviewReason: own || null, updatedAt: new Date() }).where(eq(schema.payments.id, id));
      charged = true;
    }
    return { charged };
  });
}

/**
 * How many different customers' reports of this reason about a host count toward a hold right
 * now: 0, 1, or 2, which puts her on hold (plans/179, part 3, decision 12; the rule itself is
 * `standInCount`, stand-in-rules.ts). A report counts while it is open, when staff closed it the
 * earlier way with "Someone else took this call", and when her own passed check closed it; only
 * from a call with a price; and only since her last lifted hold and the last pause staff lifted.
 * A second customer counts within her next 10 calls or 90 days after the first report. A report
 * of hers about the customer changes nothing here.
 */
export async function standInReporters(hostId: string, reader: Reader = db): Promise<number> {
  const reports = await reader
    .select({ reporterId: schema.reports.reporterId, createdAt: schema.reports.createdAt, callStartsAt: schema.calls.startsAt })
    .from(schema.reports)
    .innerJoin(schema.calls, sql`${schema.calls.id}::text = ${schema.reports.contextId}`)
    .innerJoin(schema.user, eq(schema.user.id, schema.reports.reportedId))
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.reports.reportedId))
    .where(
      and(
        eq(schema.reports.reportedId, hostId),
        eq(schema.reports.reason, STAND_IN),
        eq(schema.reports.context, "call"),
        // (A report the host's own check closed still counts: a pass says nothing about the earlier call, plans/179, decision 9.)
        or(eq(schema.reports.status, "open"), eq(schema.reports.adminNote, STAND_IN_CONFIRMED), isNotNull(schema.reports.passedCheck)),
        gt(schema.calls.pricePer15Cents, 0),
        // Where the count starts: at the last pause staff lifted, and at the last lift of a hold (decision 15).
        or(isNull(schema.user.autoPauseFrom), gt(schema.reports.createdAt, schema.user.autoPauseFrom)),
        or(isNull(schema.hostProfiles.holdLiftedAt), gt(schema.reports.createdAt, schema.hostProfiles.holdLiftedAt)),
      ),
    );
  // (One customer never makes two, however many calls she has had.)
  if (new Set(reports.map((report) => report.reporterId)).size < 2) return reports.length > 0 ? 1 : 0;
  // "Her next 10 calls": a call counts when it was not cancelled and the two were really in its room (D.4).
  const earliest = new Date(Math.min(...reports.map((report) => report.callStartsAt.getTime())));
  const joined = (who: SQLWrapper) => sql`exists (select 1 from ${schema.attendanceEvents} a where a.call_id = ${schema.calls.id} and a.type = 'participant_joined' and a.participant_identity = ${who})`;
  const calls = await reader
    .select({ startsAt: schema.calls.startsAt })
    .from(schema.calls)
    .where(and(eq(schema.calls.hostId, hostId), isNull(schema.calls.cancelledAt), gte(schema.calls.startsAt, earliest), joined(schema.calls.hostId), joined(schema.calls.customerId)));
  return standInCount(reports, calls.map((call) => call.startsAt));
}

/**
 * How long the two were in the call's room together, in seconds: from the room's opening (some
 * minutes before the booked start) to its closing, by the counting rule. This one number decides
 * the money of a reported call (stand-in-rules.ts) and stands on staff's card. It is not cut to
 * the booked time: the question "who may report" (`mayReportStandIn`) is not either, and a
 * customer who met the host only before the start, and then stayed away, must not get the call
 * free whatever that time was.
 */
export function togetherInRoom(call: Call, attendance: LoadedAttendance): number {
  const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
  return secondsTogetherInRoom(
    { hostId: call.hostId, customerId: call.customerId, opens: seconds(roomOpensAt(call)), closes: seconds(roomClosesAt(call)) },
    attendance.events.map((event) => ({ id: `${event.provider}:${event.providerEventId}`, type: event.type, identity: event.participantIdentity, sessionId: event.participantSessionId, time: seconds(event.providerTime) })),
    attendance.final,
  );
}

/**
 * What staff's card adds for such a report, worked out when the card is opened: how long the two
 * were in the call's room together, as the record gives it now, and whether that record is final
 * (by the money code's own test, owed.ts) and adds up. What the app decided about the money
 * stands on the report itself.
 */
export async function standInCard(callId: string, now: Date): Promise<{ togetherSeconds: number; final: boolean; addsUp: boolean } | null> {
  const [call] = UUID.test(callId) ? await db.select().from(schema.calls).where(eq(schema.calls.id, callId)) : [];
  if (!call) return null;
  const attendance = await loadAttendance(call, now);
  return { togetherSeconds: togetherInRoom(call, attendance), final: attendance.final && call.closedAt !== null, addsUp: attendance.result.status !== "needs_review" };
}

/**
 * What staff put beside the reporter's picture (plans/62-stand-in-hosts.md, part 2, decision 20): the host's
 * confirmed accounts, with their links, and the address of her passed identity check in Stripe's own dashboard,
 * built from the check's Stripe number. A plain link: no picture from Stripe is ever fetched or shown by Connect.
 *
 * `agreed`: she has agreed to the Identity Check Notice in effect, which says that staff may look (decision 19).
 * If not, staff do not open her picture at Stripe, and the page shows no link.
 */
export async function standInCompare(hostId: string, now: Date): Promise<{ accounts: Array<{ label: string; url: string }>; idCheckUrl: string | null; agreed: boolean }> {
  const accounts = await db
    .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, hostId), isNotNull(schema.socialAccounts.confirmedAt)))
    .orderBy(schema.socialAccounts.confirmedAt);
  const [check] = await db
    .select({ stripeSessionId: schema.identityChecks.stripeSessionId })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, hostId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
    .orderBy(desc(schema.identityChecks.createdAt))
    .limit(1);
  return {
    accounts: accounts.map((account) => ({ label: `${isNetwork(account.network) ? NETWORKS[account.network].label : account.network} @${account.nameKey}`, url: account.url })),
    idCheckUrl: check ? stripeIdentityUrl(check.stripeSessionId) : null,
    agreed: await holdsIdentityNotice(hostId, now),
  };
}

/**
 * Two plain facts for staff's card of such a report, and only that card (plans/62-stand-in-hosts.md, decision 28b):
 *   paidBy          how many different customers had a really paid call with this host, as the host, in the last
 *                   90 days (plan 52's rule, both halves: paid-call.ts)
 *   earlierReports  this customer's other reports with this reason, made before this one, open or closed, whatever
 *                   staff found; and `earlierHosts`, how many different hosts they were about
 *
 * No line belongs to either number. Nothing is sorted, coloured, held, paused or decided by them (decision 28a): a
 * customer's history is never used against them, and the second customer still pauses the host whatever they say.
 * They only help the person who decides.
 */
export async function standInRecord(report: { id: string; reporterId: string; reportedId: string; createdAt: Date }, now: Date): Promise<{ paidBy: number; earlierReports: number; earlierHosts: number }> {
  const since = new Date(now.getTime() - AUTO_PAUSE.withinDays * 24 * 3_600_000).toISOString();
  const [paid] = await db
    .select({ people: sql<number>`count(distinct c.customer_id)::int` })
    .from(sql`"calls" c`)
    .where(sql`c.host_id = ${report.reportedId} and c.starts_at > ${since}::timestamptz and ${reallyPaidCall("c")}`);
  const [earlier] = await db
    .select({ reports: sql<number>`count(*)::int`, hosts: sql<number>`count(distinct ${schema.reports.reportedId})::int` })
    .from(schema.reports)
    .where(and(eq(schema.reports.reporterId, report.reporterId), eq(schema.reports.reason, STAND_IN), ne(schema.reports.id, report.id), sql`${schema.reports.createdAt} < ${report.createdAt.toISOString()}::timestamptz`));
  return { paidBy: paid?.people ?? 0, earlierReports: earlier?.reports ?? 0, earlierHosts: earlier?.hosts ?? 0 };
}
