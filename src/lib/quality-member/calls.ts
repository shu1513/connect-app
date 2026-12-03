/**
 * "Which calls should I be in right now?": the app's answer to the hidden member's program
 * (plans/77-bad-connection-refund.md, "The hidden member", point 1).
 *
 * A call is named while its room is open, it was not cancelled, stopped or closed, and one of its
 * two people is in the room. With the switch "off" no call is named, so the program leaves every
 * room and joins none.
 *
 * A pass comes with a call only while joining is still allowed. In the last half minute before
 * the room closes a call is named without a pass: the program stays if it is in, and cannot
 * join. A pass lives for that same half minute. So no pass still works when the room closes at
 * its booked end, and the hidden member cannot bring that room back.
 */
import { and, gt, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { OPEN_EARLY_SECONDS, roomClosesAt, roomState } from "@/lib/calls";
import { createMemberPass, MEMBER_PASS_SECONDS } from "@/lib/video/livekit";
import { someoneInRoom } from "./rules";
import { qualityMemberSwitch } from "./switch";

export type MemberCall = { call: string; room: string; pass: string | null };

export async function callsForMember(now: Date): Promise<MemberCall[]> {
  if ((await qualityMemberSwitch()) === "off") return [];

  const opensBy = new Date(now.getTime() + OPEN_EARLY_SECONDS * 1000);
  const candidates = await db
    .select({ id: schema.calls.id, roomName: schema.calls.roomName, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt })
    .from(schema.calls)
    .where(and(isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), isNull(schema.calls.closedAt), lte(schema.calls.startsAt, opensBy), gt(schema.calls.endsAt, now)));
  const open = candidates.filter((call) => roomState(call, now) === "open");
  if (open.length === 0) return [];

  const messages = await db
    .select({ callId: schema.attendanceEvents.callId, type: schema.attendanceEvents.type, identity: schema.attendanceEvents.participantIdentity, sessionId: schema.attendanceEvents.participantSessionId })
    .from(schema.attendanceEvents)
    .where(and(inArray(schema.attendanceEvents.callId, open.map((call) => call.id)), inArray(schema.attendanceEvents.type, ["participant_joined", "participant_left"])));

  const named: MemberCall[] = [];
  for (const call of open) {
    if (!someoneInRoom(messages.filter((message) => message.callId === call.id), [call.hostId, call.customerId])) continue;
    const mayJoin = roomClosesAt(call).getTime() - now.getTime() > MEMBER_PASS_SECONDS * 1000;
    named.push({ call: call.id, room: call.roomName, pass: mayJoin ? await createMemberPass(call.roomName) : null });
  }
  return named;
}
