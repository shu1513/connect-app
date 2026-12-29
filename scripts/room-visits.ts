/**
 * For the check scripts: writes short visits into a call's record, as if the video service had sent them.
 *
 * "End call now" ends a call for both only while the other person is in it: in its room right now, or in it at some
 * time since the booked start (src/lib/safety/calls.ts). A script's call has no room, so nobody is ever in it, and a
 * press through one of the app's addresses would end nothing. A script that calls `endCallNow` itself says
 * `otherWasIn: true` instead and writes nothing.
 *
 * Every visit is closed again, so the record stays whole, and the two people's visits never touch: two people who
 * were in the room at the same moment "met", and other rules hang on that (src/lib/attendance/together.ts).
 */
import { randomUUID } from "node:crypto";

type CallRow = { id: string; startsAt: Date; hostId: string; customerId: string };
type Who = "both" | "host" | "customer";

async function visit(call: CallRow, identity: string, from: Date, seconds: number): Promise<void> {
  const { db, schema } = await import("../src/db");
  const session = `PA_visit_${randomUUID().slice(0, 8)}`;
  const row = (type: string, at: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_visit", participantIdentity: identity, participantSessionId: session, providerTime: at, payload: "{}" });
  await db.insert(schema.attendanceEvents).values([row("participant_joined", from), row("participant_left", new Date(from.getTime() + seconds * 1000))]);
}

/** In the call since its booked start: the host for its first second, the customer for its third. (One counted second each.) */
export async function cameIn(call: CallRow, who: Who = "both"): Promise<void> {
  if (who !== "customer") await visit(call, call.hostId, call.startsAt, 1);
  if (who !== "host") await visit(call, call.customerId, new Date(call.startsAt.getTime() + 2000), 1);
}

/** In the room a moment ago, which reads as "in it right now": for a press before the booked start. The press must follow within ten seconds. */
export async function inTheRoomNow(call: CallRow, who: Who = "both", now = new Date()): Promise<void> {
  if (who !== "customer") await visit(call, call.hostId, new Date(now.getTime() - 4000), 1);
  if (who !== "host") await visit(call, call.customerId, new Date(now.getTime() - 2000), 1);
}

/** Looked into the room well before the booked start, and left: that does NOT make a person "in the call". */
export async function cameEarly(call: CallRow, who: Who = "both"): Promise<void> {
  if (who !== "customer") await visit(call, call.hostId, new Date(call.startsAt.getTime() - 290_000), 10);
  if (who !== "host") await visit(call, call.customerId, new Date(call.startsAt.getTime() - 270_000), 10);
}
