/**
 * The small calendar file that goes with an email about a booked call
 * (plans/145-calls-in-your-own-calendar/01-invitation-in-the-emails.md). A mail service that knows such files
 * (Gmail, Outlook) reads it and puts the call into the person's own calendar, moves it, or takes it out.
 *
 * A plain file: it is handed facts and gives back text. No database and no setting is read here, so it can be
 * tested alone, and so the "Add to calendar" button (part 2 of the plan) can use it too.
 *
 * What a file says, and nothing more (rule 6 of the plan's overview): the title, the start and the end, the web
 * address of the call's page, and one sentence. Nothing about money, so it can never say "pay" where the app says
 * "held". It names one guest, the person the email goes to: a host never sees a customer's address and a customer
 * never sees a host's.
 *
 * The title and the sentence are handed in as they were written for the person whose calendar it is, in their
 * language (./entry-words.ts; plans/171, part 5, piece 5n). Nothing here is found by its words: a calendar knows
 * the entry by its number alone (`calendarUid`), so a cancellation takes out the entry of an invitation that was
 * written in another language.
 *
 * The file behind the "Add to calendar" button (part 2a of the plan) is a third kind, a plain entry: it is no
 * invitation, so it names no method, no sender and no guest, and holds no address at all.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { shownName } from "@/lib/people/people-words";
import { CALENDAR_ENTRY_WORDS } from "./entry-words";

/** The two kinds of file that travel with an email. */
export type CalendarFileKind = "invitation" | "cancellation";

/** What every kind of file says. */
type CalendarEntryFacts = {
  /** The call's own number for this person (`calendarUid`): the same in every file about the call, wherever it moves to. */
  uid: string;
  /**
   * The count a calendar orders the files of one call by: a newer file must carry a higher one, so an older file
   * can never undo a newer one. An invitation carries how often the call has moved; a cancellation one more.
   */
  count: number;
  title: string;
  /** The one sentence of the entry, in the language the title is in (`entryWritten`, ./entry-words.ts). The page's address is put under it here. */
  sentence: string;
  startsAt: Date;
  endsAt: Date;
  /** The web address of the call's page. */
  page: string;
  /** The moment the file is written. */
  writtenAt: Date;
};

export type CalendarFileFacts = CalendarEntryFacts &
  (
    | {
        kind: CalendarFileKind;
        /** The one guest: the person the email goes to. */
        to: { name: string; email: string };
        /** The sender's address: the mailbox the email itself is sent from. (The file asks for no answer, and none is ever read.) */
        from: string;
      }
    /** The plain entry of the "Add to calendar" button: the person fetches it themselves, so nobody sends it and nobody is invited. */
    | { kind: "entry" }
  );

/**
 * The one sentence of an entry, in English: what an English person's entry says, for the tests and the check
 * scripts. Whoever writes an entry asks for the person's own words (`entryWordsIn`, ./way.ts).
 */
export const CALENDAR_SENTENCE = say(CALENDAR_ENTRY_WORDS.sentence, { app: APP_NAME }, ENGLISH);

/** The title of a person's entry, in English, for the same readers: it names the other person of the call. */
export const calendarTitle = (otherName: string): string => say(CALENDAR_ENTRY_WORDS.title, { name: otherName, app: APP_NAME }, ENGLISH);

/**
 * What the other person of a call is called in the two short emails that are there to carry a file
 * (booking/emails.ts), in English: their name, or "your customer" / "your host" when the name holds an email
 * address. A person can save their address as their name, and nobody is handed another person's address that way
 * (`shownName`). `other`: which of the two the other person is. An entry's title says the same in the language of
 * the person whose calendar it is (`entryWritten`, ./entry-words.ts).
 */
export const otherPersonNamed = (name: string | null, other: "host" | "customer"): string => shownName(name) ?? (other === "host" ? "your host" : "your customer");

/**
 * The number a calendar knows one person's entry of one call by. Made of the call's own id and the person's side
 * of it, and of nothing that can ever change: not the time, not a name, not the site's address. The two people of
 * a call have two numbers, because each has an entry of their own.
 */
export const calendarUid = (callId: string, role: "host" | "customer"): string => `call-${callId}-${role}`;

/** The file's name in the email, and the kind the sending service is told (amazon-send.ts). */
export const CALENDAR_FILE_NAME = "invite.ics";

/** The name of the file the "Add to calendar" button hands out. */
export const CALENDAR_ENTRY_FILE_NAME = "call.ics";

/** Which of the two kinds a written file is, as the standard names them. Read from the file itself, so nothing is kept beside it. */
export function methodOf(file: string): "REQUEST" | "CANCEL" {
  return /^METHOD:CANCEL\r?$/m.test(file) ? "CANCEL" : "REQUEST";
}

/** A moment in world time, as the standard writes it: 20261223T220000Z. Each calendar shows it in its owner's own time zone. */
const moment = (at: Date): string => at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** A piece of text as the standard wants it: a backslash before a backslash, a comma and a semicolon, and "\n" for a line break. */
const text = (words: string): string => words.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/**
 * A name as it stands beside an address. It is put between quotation marks, which lets it hold a comma or a colon;
 * a quotation mark of its own cannot stand there at all, so it becomes an apostrophe. Line breaks and other
 * characters that are no letters become a space.
 */
const named = (name: string): string => `"${name.replace(/"/g, "'").replace(/[\u0000-\u001f\u007f]/g, " ")}"`;

/** An address with nothing in it that could begin a new line or a new field. */
const address = (email: string): string => email.replace(/[\s\u0000-\u001f\u007f]/g, "");

/**
 * A long line is cut into pieces of at most 75 bytes, and each further piece begins with a space: the standard's
 * way of folding. Counted in bytes, and never cut inside one letter (an "é" is two bytes, an emoji four).
 */
function folded(line: string): string {
  const pieces: string[] = [];
  let piece = "";
  let bytes = 0;
  for (const letter of line) {
    const size = Buffer.byteLength(letter, "utf8");
    // A further piece has its leading space to count too.
    if (bytes + size > (pieces.length === 0 ? 75 : 74)) {
      pieces.push(piece);
      piece = "";
      bytes = 0;
    }
    piece += letter;
    bytes += size;
  }
  pieces.push(piece);
  return pieces.join("\r\n ");
}

/** Writes the file. Its lines end the way the standard asks (carriage return and line feed), also the last one. */
export function calendarFile(facts: CalendarFileFacts): string {
  const cancelled = facts.kind === "cancellation";
  const lines = [
    "BEGIN:VCALENDAR",
    `PRODID:-//${text(APP_NAME)}//Calls//EN`,
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    // A plain entry names no method: a method is for a file that is sent to somebody, and the standard for
    // invitations then asks for a sender. A file a person fetches for themselves needs none, and a calendar adds
    // it as the person's own.
    ...(facts.kind === "entry" ? [] : [`METHOD:${cancelled ? "CANCEL" : "REQUEST"}`]),
    "BEGIN:VEVENT",
    `UID:${text(facts.uid)}`,
    `DTSTAMP:${moment(facts.writtenAt)}`,
    `DTSTART:${moment(facts.startsAt)}`,
    `DTEND:${moment(facts.endsAt)}`,
    `SUMMARY:${text(facts.title)}`,
    // The address stands under the sentence too: not every calendar makes the place of an entry a link.
    `DESCRIPTION:${text(`${facts.sentence}\n${facts.page}`)}`,
    `LOCATION:${text(facts.page)}`,
    ...(facts.kind === "entry"
      ? []
      : [
          `ORGANIZER;CN=${named(APP_NAME)}:mailto:${address(facts.from)}`,
          // No answer is asked for (RSVP=FALSE): none is ever read, and whatever a person presses changes nothing.
          `ATTENDEE;CN=${named(facts.to.name)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:${address(facts.to.email)}`,
        ]),
    `SEQUENCE:${facts.count}`,
    `STATUS:${cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(folded).join("\r\n")}\r\n`;
}

/** One call on a person's list (`calendarFeed`). */
export type FeedEvent = Omit<CalendarEntryFacts, "writtenAt">;

/**
 * A person's list of calls, for a calendar that subscribes to it ("Subscribe in Apple Calendar", part 5 of the
 * plan). Every call is the person's own plain entry, as the "Add to calendar" button writes it: no method, no
 * sender and no guest, so nobody is invited and no address is in it. `name`: what the calendar is called.
 *
 * A cancelled call is simply not on the list: a subscribed calendar removes what has left the list. (Marking it
 * "cancelled" does nothing on an iPhone, which goes on showing such an entry like any other: tried, iOS 27.2.)
 */
export function calendarFeed(feed: { name: string; writtenAt: Date; events: FeedEvent[] }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    `PRODID:-//${text(APP_NAME)}//Calls//EN`,
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${text(feed.name)}`,
    // How often to look again, for a calendar that listens. Apple's decides for itself.
    "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
    "X-PUBLISHED-TTL:PT15M",
    ...feed.events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${text(event.uid)}`,
      `DTSTAMP:${moment(feed.writtenAt)}`,
      `DTSTART:${moment(event.startsAt)}`,
      `DTEND:${moment(event.endsAt)}`,
      `SUMMARY:${text(event.title)}`,
      `DESCRIPTION:${text(`${event.sentence}\n${event.page}`)}`,
      `LOCATION:${text(event.page)}`,
      `SEQUENCE:${event.count}`,
      "STATUS:CONFIRMED",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return `${lines.map(folded).join("\r\n")}\r\n`;
}
