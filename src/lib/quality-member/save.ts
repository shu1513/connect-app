/**
 * Keeping what the hidden member's program sends (plans/77-bad-connection-refund.md), reading it
 * back as a call's record, and removing it when it is old.
 */
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { roomClosesAt, roomOpensAt } from "@/lib/calls";
import { queueEmail } from "@/lib/email";
import { KEEP_NOTES_DAYS } from "@/lib/quality/notes";
import { serverRecord, type ServerRecord, type Stay } from "./record";
import { CLOCK_SLACK_MS, GRADES_PER_CALL, type IncomingFault, type IncomingGrade } from "./rules";
import { qualityMemberSwitch } from "./switch";

const FAULT_WORDS: Record<IncomingFault["what"], string> = {
  media_arrived: "something kept arriving on a stream that was switched off, more than 10 seconds after the sign-up",
  switch_off_failed: "the stream could not be switched off, so the program did not sign up for it",
};

/**
 * Keeps one batch. A line is kept only when it is about a real call, about one of that call's two
 * people, and from the time that call's room was open. Who the line is about is saved as "host" or
 * "customer", worked out here: the program only knows names at the video service. A line that
 * arrives twice is saved once. With the switch "off" nothing is kept.
 */
export async function saveMemberBatch(batch: { grades: IncomingGrade[]; faults: IncomingFault[] }, now: Date): Promise<{ saved: number }> {
  if ((await qualityMemberSwitch()) === "off") return { saved: 0 };
  const callIds = [...new Set([...batch.grades, ...batch.faults].map((line) => line.callId))];
  if (callIds.length === 0) return { saved: 0 };
  const calls = await db
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt, cancelledAt: schema.calls.cancelledAt, safetyEndedAt: schema.calls.safetyEndedAt, closedAt: schema.calls.closedAt })
    .from(schema.calls)
    .where(inArray(schema.calls.id, callIds));
  const byId = new Map(calls.map((call) => [call.id, call]));
  const roleOf = (call: (typeof calls)[number], identity: string) => (identity === call.hostId ? "host" : identity === call.customerId ? "customer" : null);

  const counts = await db
    .select({ callId: schema.qualityMemberGrades.callId, count: sql<number>`count(*)::int` })
    .from(schema.qualityMemberGrades)
    .where(inArray(schema.qualityMemberGrades.callId, callIds))
    .groupBy(schema.qualityMemberGrades.callId);
  const room = new Map(callIds.map((id) => [id, GRADES_PER_CALL - (counts.find((row) => row.callId === id)?.count ?? 0)]));

  const rows: Array<typeof schema.qualityMemberGrades.$inferInsert> = [];
  for (const line of batch.grades) {
    const call = byId.get(line.callId);
    const about = call && roleOf(call, line.identity);
    if (!call || !about) continue;
    const at = line.seenAt.getTime();
    // The room's open time ends early when the call was cancelled, stopped or closed before its booked end.
    const ended = [call.cancelledAt, call.safetyEndedAt, call.closedAt].flatMap((moment) => (moment ? [moment.getTime()] : []));
    if (at < roomOpensAt(call).getTime() || at > Math.min(now.getTime() + CLOCK_SLACK_MS, roomClosesAt(call).getTime(), ...ended)) continue;
    const left = room.get(call.id) ?? 0;
    if (left <= 0) continue;
    room.set(call.id, left - 1);
    rows.push({ callId: call.id, about, grade: line.grade, score: line.score, memberSession: line.memberSession, seq: line.seq, seenAt: line.seenAt });
  }
  const saved = rows.length > 0 ? await db.insert(schema.qualityMemberGrades).values(rows).onConflictDoNothing().returning({ id: schema.qualityMemberGrades.id }) : [];

  // A sign-up the program gave up: the founder is told once for each call and kind, because it touches the promise
  // that no sound and no picture of a call is sent to our server.
  const faults = batch.faults.filter((fault) => {
    const call = byId.get(fault.callId);
    return call && roleOf(call, fault.identity);
  });
  if (faults.length > 0) {
    await db.transaction(async (tx) => {
      const admins = await tx.select({ id: schema.user.id, email: schema.user.email }).from(schema.admins).innerJoin(schema.user, eq(schema.user.id, schema.admins.userId)).where(eq(schema.admins.role, "master"));
      for (const fault of faults) {
        const about = roleOf(byId.get(fault.callId)!, fault.identity);
        console.error(`[quality member] call ${fault.callId}, the ${about}'s stream: ${FAULT_WORDS[fault.what]}`);
        for (const admin of admins) {
          await queueEmail(tx, {
            to: admin.email,
            subject: "The hidden member gave up a sign-up in a call",
            text: `In call ${fault.callId}, on the ${about}'s stream: ${FAULT_WORDS[fault.what]}.\n\nThe program dropped that sign-up at once. What arrived was not opened, kept or passed on. That person has no connection record from our server for the rest of the call; nothing else about the call changed.\n\nIf this happens again, switch the hidden member off on the admin page "Connection record" and have it looked at.`,
            key: `quality-member-fault:${fault.callId}:${fault.what}:${about}:${admin.id}`,
          });
        }
      }
    });
  }
  return { saved: saved.length };
}

/** The lines saved for one call, and the record worked out from them. The call's time ends where "End call now" stopped it. `there`: see `serverRecord`. */
export async function loadServerRecord(call: Pick<Call, "id" | "startsAt" | "endsAt" | "safetyEndedAt">, reader: Pick<typeof db, "select"> = db, there?: { host: Stay[]; customer: Stay[] }): Promise<ServerRecord> {
  const lines = await reader
    .select({ about: schema.qualityMemberGrades.about, grade: schema.qualityMemberGrades.grade, memberSession: schema.qualityMemberGrades.memberSession, seq: schema.qualityMemberGrades.seq, seenAt: schema.qualityMemberGrades.seenAt })
    .from(schema.qualityMemberGrades)
    .where(eq(schema.qualityMemberGrades.callId, call.id));
  const end = call.safetyEndedAt && call.safetyEndedAt < call.endsAt ? call.safetyEndedAt : call.endsAt;
  return serverRecord({ start: call.startsAt, end, lines, there });
}

/** The latest calls that have a record, newest first, for the founder's page. */
export async function latestRecordedCalls(limit: number) {
  const latest = await db
    .select({ callId: schema.qualityMemberGrades.callId, lastAt: sql<Date>`max(${schema.qualityMemberGrades.seenAt})` })
    .from(schema.qualityMemberGrades)
    .groupBy(schema.qualityMemberGrades.callId)
    .orderBy(desc(sql`max(${schema.qualityMemberGrades.seenAt})`))
    .limit(limit);
  if (latest.length === 0) return [];
  const calls = await db.select().from(schema.calls).where(inArray(schema.calls.id, latest.map((row) => row.callId)));
  const found: Array<{ call: Call; record: ServerRecord }> = [];
  for (const row of latest) {
    const call = calls.find((one) => one.id === row.callId);
    if (call) found.push({ call, record: await loadServerRecord(call) });
  }
  return found;
}

/** Removes the grades of calls that ended more than 60 days ago, like the phones' notes. Returns how many calls were cleared. */
export async function removeOldMemberGrades(now: Date): Promise<number> {
  const before = new Date(now.getTime() - KEEP_NOTES_DAYS * 24 * 3_600_000);
  const old = await db
    .selectDistinct({ callId: schema.qualityMemberGrades.callId })
    .from(schema.qualityMemberGrades)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.qualityMemberGrades.callId))
    .where(lt(schema.calls.endsAt, before))
    .limit(500);
  if (old.length === 0) return 0;
  await db.delete(schema.qualityMemberGrades).where(and(inArray(schema.qualityMemberGrades.callId, old.map((row) => row.callId))));
  return old.length;
}
