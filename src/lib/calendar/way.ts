/**
 * How a person's booked calls reach the calendar they already use
 * (plans/145-calls-in-your-own-calendar/00-overview.md, rule 5: one way at a time for each person, and a call
 * stays with the way that first delivered it).
 *
 * In part 1 there is one way, the email: the emails about a booked call carry a small calendar file (ics.ts).
 * So the answer here is "by email" or "not at all". Parts 3 to 5 of the plan (a connected calendar) add theirs.
 *
 * The second question is about one call: was its invitation already written for this person by email? The
 * outbox itself is the record (no table of its own): the row of that email holds the file.
 *
 * And the fallback for a person no way reaches by itself, the "Add to calendar" button on a call's page (part 2a,
 * 02-add-to-calendar.md): which calls have it, and the entry it adds (`calendarEntryOf`).
 */
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking } from "@/db/schema";
import { appUrl } from "@/lib/messages/messages";
import { sendingMailbox } from "@/lib/notifications/amazon-send";
import type { Call } from "@/db/schema";
import type { CalendarEntry } from "./button";
import { calendarFile, calendarTitle, calendarUid, otherPersonNamed, type CalendarFileKind } from "./ics";

type Reader = Pick<typeof db, "select">;

export type CalendarWay = "email" | "none";

/**
 * Only a booked call goes into a calendar (rule 2 of the plan's overview): a request the host said yes to, a time
 * she kept that was booked, a member's own booking. Never a "call now", never a request that still waits, and
 * never a call a check script made.
 */
const bookedForATime = (booking: Pick<Booking, "callId" | "source">): boolean => Boolean(booking.callId) && (booking.source === "customer" || booking.source === "member");

/** How this person's calls reach their calendar: by email while their switch on the Account page is on, otherwise not at all. */
export async function calendarWayOf(reader: Reader, userId: string): Promise<CalendarWay> {
  const [person] = await reader.select({ byEmail: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, userId));
  return person?.byEmail ? "email" : "none";
}

/**
 * Whether an invitation for this very call was written for this person by email: an email about the call being
 * booked, or about its move to another time, that carried a file.
 *
 * Read from the outbox by the keys those emails are written under (booking/emails.ts, booking/move-call.ts).
 * "Written" is what counts, not "sent": an invitation the helper dropped because the call had moved meanwhile
 * still says that this call travels by email, and the email about the move carried the file for the new time.
 *
 * An old email is emptied two years after it went, and when a deleted account's details are removed
 * (src/lib/retention.ts): its file and its key go with its text, and the answer here becomes "no". By then no
 * move and no cancellation can come any more: a call is booked a few weeks ahead at most, and a deleted
 * account's coming calls were cancelled when it was closed.
 */
export async function invitedByEmail(reader: Reader, booking: Pick<Booking, "id" | "callId">, role: "host" | "customer"): Promise<boolean> {
  const moves = booking.callId
    ? await reader.select({ id: schema.timeProposals.id }).from(schema.timeProposals).where(and(eq(schema.timeProposals.callId, booking.callId), eq(schema.timeProposals.endedHow, "chosen")))
    : [];
  const keys = [`accepted:${booking.id}:${role}`, `member_booked:${booking.id}:${role}`, ...moves.map((move) => `proposal:${move.id}:moved:${role}`)];
  const [written] = await reader.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(inArray(schema.emailOutbox.dedupeKey, keys), isNotNull(schema.emailOutbox.calendarFile))).limit(1);
  return Boolean(written);
}

/**
 * The calendar file that goes with one person's email about a call, or null when that email carries none
 * (part 1 of the plan, rules 1, 2, 5 and 6). Asked in the step of the event itself, so the file is saved with the
 * email and says what was true at that moment.
 *
 *   - Only for a call that was booked for a time: never a "call now", never a request that still waits.
 *   - Only while the person's calls reach their calendar by email (their switch is on).
 *   - A cancellation only when the invitation for this very call was written for them by email: without one
 *     there is no entry of ours to take out.
 *
 * `booking`: as it stands after the event (a moved call with its new time and its count of moves).
 * `otherName`: the other person of the call, as this person knows them. The file names nobody else, and holds
 * no address but the receiver's own and the sender's: a name that holds an email address is not written into
 * the title (`otherPersonNamed`).
 */
export async function calendarFileFor(
  reader: Reader,
  input: { booking: Booking; to: { id: string; name: string; email: string }; role: "host" | "customer"; otherName: string; kind: CalendarFileKind },
): Promise<string | null> {
  const { booking, to, role, kind } = input;
  if (!booking.callId || !bookedForATime(booking)) return null;
  if ((await calendarWayOf(reader, to.id)) !== "email") return null;
  if (kind === "cancellation" && !(await invitedByEmail(reader, booking, role))) return null;
  return calendarFile({
    kind,
    uid: calendarUid(booking.callId, role),
    // Cancelling does not count a move, and a cancellation must still be newer than the last invitation.
    count: kind === "cancellation" ? booking.moves + 1 : booking.moves,
    to: { name: to.name, email: to.email },
    // The mailbox the email itself comes from, not the support address: the one who invites is the one who sends.
    from: sendingMailbox(),
    title: calendarTitle(otherPersonNamed(input.otherName, role === "host" ? "customer" : "host")),
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    page: `${appUrl()}/calls/${booking.callId}`,
    writtenAt: new Date(),
  });
}

/**
 * What the "Add to calendar" button on a call's page adds for the person looking, or null when the call has no
 * button (part 2a of the plan, rule 1): only a booked call that has not started and is not cancelled.
 *
 * The entry is the person's own, as in the emails: the same number and the same title, which names the other
 * person and holds no address (`otherPersonNamed`), the count of the call's moves, and nothing about money.
 * `otherName`: the other person of the call, as this person knows them.
 *
 * The start, the end and the count of moves come from one reading, the booking's (a move writes all three there
 * in one step, as the emails' file reads them): the call handed in was read a moment earlier, and a file fetched
 * in the instant of a move would otherwise carry the old time with the new count.
 */
export async function calendarEntryOf(call: Call, role: "host" | "customer", otherName: string | null, now: Date): Promise<CalendarEntry | null> {
  if (call.cancelledAt || call.safetyEndedAt || now >= call.startsAt) return null;
  const [booking] = await db
    .select({ callId: schema.bookings.callId, source: schema.bookings.source, moves: schema.bookings.moves, startsAt: schema.bookings.startsAt, endsAt: schema.bookings.endsAt })
    .from(schema.bookings)
    .where(eq(schema.bookings.callId, call.id));
  if (!booking || !bookedForATime(booking) || now >= booking.startsAt) return null;
  return {
    uid: calendarUid(call.id, role),
    count: booking.moves,
    title: calendarTitle(otherPersonNamed(otherName, role === "host" ? "customer" : "host")),
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    page: `${appUrl()}/calls/${call.id}`,
  };
}
