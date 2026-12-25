/**
 * How a person's booked calls reach the calendar they already use
 * (plans/145-calls-in-your-own-calendar/00-overview.md, rule 5: one way at a time for each person, and a call
 * stays with the way that first delivered it).
 *
 * There are two ways. A connected calendar comes first (part 3 of the plan, 03-connect-google-calendar.md): the
 * helper's round writes the person's calls there, and their emails about a newly booked call carry no file. Then
 * the email (part 1): the emails about a booked call carry a small calendar file (ics.ts). Otherwise "not at all".
 * A connection that Google no longer takes counts as none: from the moment it is marked, emails carry files again.
 *
 * The second question is about one call: was its invitation already written for this person by email? The
 * outbox itself is the record (no table of its own): the row of that email holds the file.
 *
 * And the fallback for a person no way reaches by itself, the "Add to calendar" button on a call's page (part 2a,
 * 02-add-to-calendar.md): which calls have it, and the entry it adds (`calendarEntryOf`).
 *
 * IN WHOSE LANGUAGE (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5n): an entry is written in
 * the language of the person whose calendar it goes into, as an email to them is (src/lib/receiver-language.ts):
 * the language their account keeps while the founder has it open, English otherwise. Every way asks the same, so
 * one call reads alike in the email's file, behind the button, in a connected calendar and on a subscribed list.
 * `entryWordsIn` is the one place that reads the words.
 */
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking } from "@/db/schema";
import type { Language } from "@/lib/home/languages";
import type { NameIn } from "@/lib/home/person-words";
import { appUrl } from "@/lib/messages/messages";
import { sendingMailbox } from "@/lib/notifications/amazon-send";
import { receiverLanguages } from "@/lib/receiver-language";
import { words } from "@/words/areas";
import type { Call } from "@/db/schema";
import type { CalendarEntry } from "./button";
import { connectionShownOf, connectionStateOf } from "./connections";
import { entryWritten, type EntryWritten } from "./entry-words";
import type { ServiceName } from "./services";
import { calendarFile, calendarUid, type CalendarFileKind } from "./ics";

type Reader = Pick<typeof db, "select">;

export type CalendarWay = "connected" | "email" | "none";

/**
 * Only a booked call goes into a calendar (rule 2 of the plan's overview): a request the host said yes to, a time
 * she kept that was booked, a member's own booking. Never a "call now", never a request that still waits, and
 * never a call a check script made. These are the kinds of booking that make such a call.
 */
export const BOOKED_SOURCES = ["customer", "member"] as const;
const bookedForATime = (booking: Pick<Booking, "callId" | "source">): boolean => Boolean(booking.callId) && BOOKED_SOURCES.some((source) => source === booking.source);

/**
 * The title and the one sentence of a person's entry of a call, in `language`: that person's own
 * (`receiverLanguages`). `role`: which of the call's two people the entry is for; `otherName`: the other person,
 * as this person knows them. A name that holds an email address is not written into the title (`entryWritten`).
 * "your host" and "your customer" stand once each, in the areas that first needed them.
 */
export function entryWordsIn(language: Language, role: "host" | "customer", otherName: NameIn | null): EntryWritten {
  const set = { words: words(language, "calendar-entry"), yourHost: words(language, "membership").yourHost, yourCustomer: words(language, "delete-account").yourCustomer };
  return entryWritten(set, language, { name: otherName, is: role === "host" ? "customer" : "host" });
}

/**
 * How this person's newly booked calls reach their calendar: through a connected calendar that works; otherwise
 * by email while their switch on the Account page is on; otherwise not at all.
 */
export async function calendarWayOf(reader: Reader, userId: string): Promise<CalendarWay> {
  if ((await connectionStateOf(reader, userId)) === "working") return "connected";
  return (await emailsCarryFiles(reader, userId)) ? "email" : "none";
}

/** The person's switch on the Account page, "Email me calendar invitations for my calls". It rules every file in an email. */
async function emailsCarryFiles(reader: Reader, userId: string): Promise<boolean> {
  const [person] = await reader.select({ byEmail: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, userId));
  return Boolean(person?.byEmail);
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
 *   - Only while the person's switch for these files is on.
 *   - A cancellation only when the invitation for this very call was written for them by email: without one
 *     there is no entry of ours to take out.
 *   - For a person with a connected calendar that works (part 3, rule 5): a newly booked call's email carries no
 *     file, because the helper's round writes the call into their calendar. But a call stays with the way that
 *     first delivered it: a call whose invitation was already written for them by email keeps its files, for a
 *     move and for a cancellation, and the round leaves that call alone. So no call shows twice.
 *
 * `booking`: as it stands after the event (a moved call with its new time and its count of moves).
 * `otherName`: the other person of the call, as this person knows them (a name, or a function that gives it in
 * the language it is asked for; null where there is none, and the title then says "your host" or "your customer"
 * in the receiver's language). The file names nobody else, and holds no address but the receiver's own and the
 * sender's: a name that holds an email address is not written into the title (`entryWritten`).
 *
 * The file is written in the receiver's language of this moment, and kept so with the email (plans/171, part 5,
 * piece 5n). `to.language`: what their account keeps, where the caller read it beside the name; left out, it is
 * read here. A cancellation written in another language than its invitation still takes the entry out: a
 * calendar finds it by its number.
 */
export async function calendarFileFor(
  reader: Reader,
  input: { booking: Booking; to: { id: string; name: string; email: string; language?: string | null }; role: "host" | "customer"; otherName: NameIn | null; kind: CalendarFileKind },
): Promise<string | null> {
  const { booking, to, role, kind } = input;
  if (!booking.callId || !bookedForATime(booking)) return null;
  const way = await calendarWayOf(reader, to.id);
  if (way === "none" || (way === "connected" && !(await emailsCarryFiles(reader, to.id)))) return null;
  if ((way === "connected" || kind === "cancellation") && !(await invitedByEmail(reader, booking, role))) return null;
  // Asked only now that a file is written, and through the step this is asked in.
  const languages = receiverLanguages(reader);
  const language = to.language === undefined ? await languages.ofId(to.id) : await languages.of({ language: to.language });
  return calendarFile({
    kind,
    uid: calendarUid(booking.callId, role),
    // Cancelling does not count a move, and a cancellation must still be newer than the last invitation.
    count: kind === "cancellation" ? booking.moves + 1 : booking.moves,
    to: { name: to.name, email: to.email },
    // The mailbox the email itself comes from, not the support address: the one who invites is the one who sends.
    from: sendingMailbox(),
    ...entryWordsIn(language, role, input.otherName),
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
 * person and holds no address (`entryWritten`), the count of the call's moves, and nothing about money.
 * `otherName`: the other person of the call, as this person knows them. Written in the person's own language, as
 * the emails' file is: the two links and the file say the same, whichever of the three is pressed.
 *
 * The start, the end and the count of moves come from one reading, the booking's (a move writes all three there
 * in one step, as the emails' file reads them): the call handed in was read a moment earlier, and a file fetched
 * in the instant of a move would otherwise carry the old time with the new count.
 */
export async function calendarEntryOf(call: Call, role: "host" | "customer", otherName: NameIn | null, now: Date): Promise<CalendarEntry | null> {
  if (call.cancelledAt || call.safetyEndedAt || now >= call.startsAt) return null;
  const [booking] = await db
    .select({ callId: schema.bookings.callId, source: schema.bookings.source, moves: schema.bookings.moves, startsAt: schema.bookings.startsAt, endsAt: schema.bookings.endsAt })
    .from(schema.bookings)
    .where(eq(schema.bookings.callId, call.id));
  if (!booking || !bookedForATime(booking) || now >= booking.startsAt) return null;
  const language = await receiverLanguages().ofId(role === "host" ? call.hostId : call.customerId);
  return {
    uid: calendarUid(call.id, role),
    count: booking.moves,
    ...entryWordsIn(language, role, otherName),
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    page: `${appUrl()}/calls/${call.id}`,
  };
}

/**
 * What a call's page shows about the calendar of the person looking (part 3 of the plan): the "Add to calendar"
 * button of part 2a, or the fact that the call is in their connected calendar, or neither.
 *
 *   - No connection: the button, as before.
 *   - A connection that works: no button. Once the round has written the entry, the page says so in its place.
 *   - A connection Google no longer takes: the button again for a call that got no entry, so that a call booked
 *     in between is not lost (no email delivered it: its email was written while she was still connected).
 *
 * Asked only for a call that has a button at all (`button`: what `calendarEntryOf` gave).
 */
export async function calendarOnPage(button: CalendarEntry | null, callId: string, userId: string): Promise<{ button: CalendarEntry | null; /** The service whose calendar holds this call, or null. */ inCalendar: ServiceName | "apple" | null }> {
  if (!button) return { button: null, inCalendar: null };
  const { state, service } = await connectionShownOf(db, userId);
  if (state === "none") return { button, inCalendar: null };
  if (service === "apple") {
    // A subscription has no entries of ours: the call is on the person's list unless it stays with the email
    // (feed.ts). While Apple's Calendar fetches, the page says so; once it no longer does, the button is back.
    if (state !== "working") return { button, inCalendar: null };
    const [call] = await db.select({ hostId: schema.calls.hostId, bookingId: schema.bookings.id }).from(schema.calls).innerJoin(schema.bookings, eq(schema.bookings.callId, schema.calls.id)).where(eq(schema.calls.id, callId));
    const onList = call !== undefined && !(await invitedByEmail(db, { id: call.bookingId, callId }, call.hostId === userId ? "host" : "customer"));
    return { button: null, inCalendar: onList ? "apple" : null };
  }
  const entries = schema.calendarEntries;
  // Only an entry Google said is there counts: one that was asked for and never confirmed does not.
  const [entry] = await db.select({ writtenAt: entries.writtenAt }).from(entries).where(and(eq(entries.callId, callId), eq(entries.userId, userId)));
  const written = Boolean(entry?.writtenAt);
  if (state === "working") return { button: null, inCalendar: written && (service === "google" || service === "microsoft") ? service : null };
  return { button: written ? null : button, inCalendar: null };
}
