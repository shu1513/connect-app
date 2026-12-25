/**
 * The file behind "Add to calendar" on a call's page
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a): one person's own entry of one booked
 * call, as text. Null for anyone who is not one of the call's two people, and for a call that has no button
 * (`calendarEntryOf`): one that has started or was cancelled, a "call now", a call a check script made. A
 * request that still waits has no call at all.
 *
 * The file is made for the person who asks, in their language: the one their account keeps, as for the file in
 * their emails (`calendarEntryOf`; plans/171, part 5, piece 5n). The kept language counts only while the founder
 * has it open and the emails are translated into it; otherwise the file is English (src/lib/receiver-language.ts). The phone's browser, which comes with a key and
 * no sign-in, gets the language of the person the key stands for.
 *
 * The file's address (src/app/calls/[id]/calendar/route.ts) asks this, and so do the check scripts, which is
 * why this file reads nothing that only the website itself can load.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { entryFile, fileKeyHolds } from "@/lib/calendar/button";
import { calendarEntryOf } from "@/lib/calendar/way";
import { callForParticipant } from "@/lib/payments/access";
import { otherNameOf } from "./other-name";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** For a person the website knows by their sign-in. */
export async function calendarFileOf(callId: string, userId: string, now: Date): Promise<string | null> {
  const access = await callForParticipant(callId, userId);
  if (!access) return null;
  const entry = await calendarEntryOf(access.call, access.role, await otherNameOf(access.call, access.role), now);
  return entry ? entryFile(entry, now) : null;
}

/**
 * For the phone's browser, which comes with the key the phone app was given and with no sign-in
 * (src/lib/calendar/button.ts). A key says whose file it opens: it holds for one of the call's two people or for
 * nobody. A key that is wrong or too old gets nothing.
 */
export async function calendarFileByKey(callId: string, key: string, now: Date): Promise<string | null> {
  if (!UUID.test(callId)) return null;
  const [call] = await db.select({ hostId: schema.calls.hostId, customerId: schema.calls.customerId }).from(schema.calls).where(eq(schema.calls.id, callId));
  const userId = call ? [call.hostId, call.customerId].find((id) => fileKeyHolds(key, callId, id, now)) : undefined;
  return userId ? calendarFileOf(callId, userId, now) : null;
}
