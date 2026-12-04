/**
 * Does the app answer this refund request by itself? (plans/77-bad-connection-refund.md, "The rule, exactly".)
 *
 * Asked inside the locked step that saves the request (src/lib/refunds/requests.ts), with the
 * call and its payments locked, and only for the reason "the connection was bad". It answers
 * with the record to save and to show, or with null: then nothing new happens and the request
 * goes to the host as it always did.
 *
 * It only reads. The answer itself, the notices and the money are the request's own step.
 */
import { and, desc, eq, isNotNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { monthIsFrozen } from "@/lib/membership/calls";
import type { Tx } from "@/lib/payments/operations";
import { connectionVerdict } from "./decide";
import { qualityMemberSwitch } from "./switch";
import { readAutoAnswer, type AutoAnswer } from "./words";

/**
 * `all`: every real charge of the call (the call itself and each addition of time), whatever its state.
 * `open`: those of them still on hold with nothing written down for them.
 */
export async function automaticAnswer(tx: Tx, input: { call: Call; now: Date; all: Payment[]; open: Payment[] }): Promise<AutoAnswer | null> {
  const { call } = input;
  if ((await qualityMemberSwitch(tx)) !== "on") return null;

  // Every charge must still be open. One that was taken, is being taken or is under the founder's review
  // leaves the whole request to the host: an answer here would waive some charges and not the others.
  if (input.all.length === 0 || input.open.length !== input.all.length) return null;
  // A membership month disputed at the member's bank: nothing of it moves, so nothing is decided about it either.
  for (const payment of input.open) {
    if (payment.kind === "member_call" && (!payment.monthId || (await monthIsFrozen(payment.monthId, tx)))) return null;
  }

  // Neither person blocked the other before the call ended. A block placed after it changes nothing:
  // otherwise a host could block the customer after a bad call and so take the decision back.
  const end = call.safetyEndedAt && call.safetyEndedAt < call.endsAt ? call.safetyEndedAt : call.endsAt;
  const [blocked] = await tx
    .select({ at: schema.blocks.createdAt })
    .from(schema.blocks)
    .where(
      and(
        or(and(eq(schema.blocks.blockerId, call.hostId), eq(schema.blocks.blockedId, call.customerId)), and(eq(schema.blocks.blockerId, call.customerId), eq(schema.blocks.blockedId, call.hostId))),
        lt(schema.blocks.createdAt, end),
      ),
    )
    .limit(1);
  if (blocked) return null;

  // The time the two were in the call together, by the attendance log the charge itself goes by. While somebody
  // is still connected, or the log does not add up, there are no totals, and nothing is decided on a guess.
  const attendance = await loadAttendance(call, input.now, undefined, tx);
  if (!attendance.result.totals) return null;

  const lines = await tx
    .select({ about: schema.qualityMemberGrades.about, grade: schema.qualityMemberGrades.grade, memberSession: schema.qualityMemberGrades.memberSession, seq: schema.qualityMemberGrades.seq, seenAt: schema.qualityMemberGrades.seenAt })
    .from(schema.qualityMemberGrades)
    .where(eq(schema.qualityMemberGrades.callId, call.id));
  const verdict = connectionVerdict({ callStart: Math.floor(call.startsAt.getTime() / 1000), host: attendance.result.hostIntervals, customer: attendance.result.customerIntervals, together: attendance.result.togetherIntervals, lines });
  if (!verdict.refund) return null;

  const seconds = (from: Date, until: Date) => Math.max(0, Math.round((until.getTime() - from.getTime()) / 1000));
  return {
    record: verdict.record,
    bookedSeconds: seconds(call.startsAt, call.endsAt),
    endedNow: call.endedNowBy && call.safetyEndedAt ? { by: call.endedNowBy === "host" ? "host" : "customer", afterSeconds: seconds(call.startsAt, call.safetyEndedAt) } : null,
  };
}

/** The latest requests the app answered by itself, newest first, for the founder's page. */
export async function latestAutoAnswers(limit: number): Promise<Array<{ callId: string; decidedAt: Date | null; saved: AutoAnswer }>> {
  const rows = await db
    .select({ callId: schema.refundRequests.callId, decidedAt: schema.refundRequests.decidedAt, autoRecord: schema.refundRequests.autoRecord })
    .from(schema.refundRequests)
    .where(isNotNull(schema.refundRequests.autoRecord))
    .orderBy(desc(schema.refundRequests.decidedAt))
    .limit(limit);
  return rows.flatMap((row) => {
    const saved = readAutoAnswer(row.autoRecord);
    return saved ? [{ callId: row.callId, decidedAt: row.decidedAt, saved }] : [];
  });
}
