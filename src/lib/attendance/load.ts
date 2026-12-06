/**
 * Loads a call's attendance log and runs the counting rule on it.
 * Used by the results page and by the charge after the call, so both always
 * see exactly the same numbers.
 */
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AttendanceEvent, Call } from "@/db/schema";
import { roomClosesAt, roomOpensAt, SETTLE_SECONDS } from "@/lib/calls";
import { calculateAttendance, connectedAt, countedWindow, type AttendanceResult } from "./calc";

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

export type LoadedAttendance = {
  result: AttendanceResult;
  events: AttendanceEvent[];
  /** True once the room's closing time has passed and late messages have had time to arrive. */
  final: boolean;
  /** The length of the time that could count: the call (or the stretch asked for), up to where it was stopped. */
  bookedSeconds: number;
};

/** A part of a call: the time one payment pays for. */
export type Stretch = { from: Date; until: Date };

/**
 * With a stretch, only the time inside that part of the call is counted (for
 * the payment that pays for it). The whole log is still read, and whether the
 * record is final and consistent is still judged for the whole call.
 */
export async function loadAttendance(call: Call, now: Date = new Date(), stretch?: Stretch, reader: Pick<typeof db, "select"> = db): Promise<LoadedAttendance> {
  // A caller inside a locked step passes its own transaction, so that it never waits for a second database connection while holding locks.
  const events = await reader
    .select()
    .from(schema.attendanceEvents)
    .where(eq(schema.attendanceEvents.callId, call.id))
    .orderBy(asc(schema.attendanceEvents.providerTime), asc(schema.attendanceEvents.id));

  // If the room was actually closed later than planned, the wait is counted
  // from the real closing moment.
  const settledFrom = Math.max(roomClosesAt(call).getTime(), call.closedAt?.getTime() ?? 0);
  const final = now.getTime() >= settledFrom + SETTLE_SECONDS * 1000;

  // A call ended with the call's button ("End call now") stops counting at that moment.
  const { start, end } = countedWindow(call, stretch);
  const result = calculateAttendance(
    { hostId: call.hostId, customerId: call.customerId, start, end },
    events.map((e) => ({
      id: `${e.provider}:${e.providerEventId}`,
      type: e.type,
      identity: e.participantIdentity,
      sessionId: e.participantSessionId,
      time: toSeconds(e.providerTime),
    })),
    { final },
  );

  return { result, events, final, bookedSeconds: end - start };
}

/** A connection that ended this short a while ago still counts as "in the call now" (see `connectedAt`). */
const THERE_NOW_LEEWAY_SECONDS = 15;

/**
 * Who is in a running call at this moment, as far as the video service has told us: read from the same log as the
 * charge, with a connection that is still open counted up to now. Used to decide whether a call that is paid for
 * afterwards gets its next stretch (plans/85-call-now-pay-after.md): never for a charge.
 */
export async function inTheCallNow(
  call: Pick<Call, "id" | "hostId" | "customerId" | "startsAt" | "endsAt">,
  now: Date,
  reader: Pick<typeof db, "select"> = db,
  /** How long ago a connection may have ended and still count as "there". */
  leewaySeconds: number = THERE_NOW_LEEWAY_SECONDS,
): Promise<{ host: boolean; customer: boolean; hostCame: boolean; customerCame: boolean }> {
  const events = await reader
    .select()
    .from(schema.attendanceEvents)
    .where(eq(schema.attendanceEvents.callId, call.id))
    .orderBy(asc(schema.attendanceEvents.providerTime), asc(schema.attendanceEvents.id));
  const at = toSeconds(now);
  const result = calculateAttendance(
    // From the moment the room opened: someone who came early and stayed is there.
    { hostId: call.hostId, customerId: call.customerId, start: toSeconds(roomOpensAt(call)), end: at },
    events.map((e) => ({ id: `${e.provider}:${e.providerEventId}`, type: e.type, identity: e.participantIdentity, sessionId: e.participantSessionId, time: toSeconds(e.providerTime) })),
    { final: false, openUntil: at },
  );
  return {
    host: connectedAt(result.hostIntervals, at, leewaySeconds),
    customer: connectedAt(result.customerIntervals, at, leewaySeconds),
    // Whether each of them has been in the call at all.
    hostCame: result.hostIntervals.length > 0,
    customerCame: result.customerIntervals.length > 0,
  };
}
