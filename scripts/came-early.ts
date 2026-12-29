/**
 * For the check scripts: writes into a call's record that its two people (or one of them) were in its room for ten
 * seconds right after it opened, well before the booked start.
 *
 * "End call now" ends a call for both only once the other person has been in its room (src/lib/safety/calls.ts).
 * A script's call has no room, so nobody was ever in it, and its press would end nothing. A visit this early counts
 * for that question and for nothing else: time before the booked start is not counted for the money or for a missed
 * call, and the connection is closed again, so the record stays whole. The two visits do not touch (hers ends ten
 * seconds before his begins): two people who were in the room at the same moment "met", and other rules hang on
 * that (src/lib/attendance/together.ts).
 */
import { randomUUID } from "node:crypto";

export async function cameEarly(call: { id: string; startsAt: Date; hostId: string; customerId: string }, who: "both" | "host" | "customer" = "both"): Promise<void> {
  const { db, schema } = await import("../src/db");
  // Seconds before the booked start: when each of them came in. Each stayed ten seconds.
  const visits: Array<[string, number]> = [];
  if (who !== "customer") visits.push([call.hostId, 290]);
  if (who !== "host") visits.push([call.customerId, 270]);
  for (const [identity, from] of visits) {
    const session = `PA_early_${randomUUID().slice(0, 8)}`;
    const row = (type: string, secondsBeforeStart: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_early", participantIdentity: identity, participantSessionId: session, providerTime: new Date(call.startsAt.getTime() - secondsBeforeStart * 1000), payload: "{}" });
    await db.insert(schema.attendanceEvents).values([row("participant_joined", from), row("participant_left", from - 10)]);
  }
}
