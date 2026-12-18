/**
 * For the check scripts: what a calendar file says, read back from its text
 * (plans/145-calls-in-your-own-calendar/01-invitation-in-the-emails.md). The scripts look at the file that was
 * saved with an email in the outbox, so no email leaves. They read the file of the "Add to calendar" button the
 * same way (02-add-to-calendar.md, part 2a).
 */

export type CalendarFileFacts = {
  /** "REQUEST" for an invitation, "CANCEL" for a cancellation, and empty for the button's plain entry, which names no method. */
  method: string;
  uid: string;
  /** The count a calendar orders the files of one call by. */
  count: number;
  status: string;
  startsAt: Date;
  endsAt: Date;
  title: string;
  /** The address of every `mailto:` field, in the file's order: the sender's, then the one guest's. */
  addresses: string[];
  /** Everything in the file that reads as an email address, wherever it stands: in the title or in a name as well as in a `mailto:` field. */
  everyAddress: string[];
  /** The file with its folded lines put together again. */
  text: string;
};

/** A moment as the file writes it (20261223T220000Z). */
const momentOf = (written: string): Date => new Date(written.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z"));

/** Anything that reads as an email address. (A web address holds no "@", and the "mailto:" before an address is not part of it.) */
const ANY_ADDRESS = /[^\s@:;,"'<>()\\]+@[^\s@:;,"'<>()\\]+\.[^\s@:;,"'<>()\\]+/g;

/** Reads a calendar file. Null for no file, for a text that is not one, and for a file without its count. */
export function readCalendarFile(file: string | null | undefined): CalendarFileFacts | null {
  if (!file || !file.startsWith("BEGIN:VCALENDAR\r\n") || !file.endsWith("END:VCALENDAR\r\n")) return null;
  const text = file.replace(/\r\n /g, "");
  const value = (name: string) => text.split("\r\n").find((line) => line.startsWith(`${name}:`))?.slice(name.length + 1) ?? "";
  // The count must be there, written in digits. A missing one would otherwise read as 0, and the file would pass
  // as an invitation that never moved.
  const count = value("SEQUENCE");
  if (!/^\d+$/.test(count)) return null;
  return {
    method: value("METHOD"),
    uid: value("UID"),
    count: Number(count),
    status: value("STATUS"),
    startsAt: momentOf(value("DTSTART")),
    endsAt: momentOf(value("DTEND")),
    title: value("SUMMARY"),
    addresses: [...text.matchAll(/mailto:([^\r\n]+)/g)].map((found) => found[1]),
    everyAddress: text.match(ANY_ADDRESS) ?? [],
    text,
  };
}

/**
 * Whether a file holds a word about money. A calendar entry says nothing about it (rule 6 of the plan's overview).
 * Looked for in the words a person reads, the title and the sentence: the other lines hold numbers and addresses
 * made of chance letters.
 */
export function saysMoney(file: CalendarFileFacts): boolean {
  const read = file.text.split("\r\n").filter((line) => line.startsWith("SUMMARY:") || line.startsWith("DESCRIPTION:")).join(" ").replace(/https?:\/\/\S+/g, "");
  return /\b(pay|pays|paid|payment|held|hold|charged?|price|refund|fee)\b|\$/i.test(read);
}

/**
 * Whether a file is this person's own entry of this call, whole: the kind, the call's number for their side, the
 * count, the time, a title that names the other person, and no address but the sender's and their own, in the
 * `mailto:` fields or anywhere else in the file.
 */
export function isOwnFile(
  file: CalendarFileFacts | null,
  want: { kind: "invitation" | "cancellation"; callId: string; role: "host" | "customer"; count: number; startsAt: Date; minutes: number; otherName: string; to: string; sender: string },
): boolean {
  if (!file) return false;
  const cancelled = want.kind === "cancellation";
  return (
    file.method === (cancelled ? "CANCEL" : "REQUEST") &&
    file.status === (cancelled ? "CANCELLED" : "CONFIRMED") &&
    file.uid === `call-${want.callId}-${want.role}` &&
    file.count === want.count &&
    file.startsAt.getTime() === want.startsAt.getTime() &&
    file.endsAt.getTime() === want.startsAt.getTime() + want.minutes * 60_000 &&
    file.title.startsWith(`Call with ${want.otherName} (`) &&
    file.addresses.length === 2 &&
    file.addresses[0] === want.sender &&
    file.addresses[1] === want.to &&
    file.everyAddress.every((found) => found === want.sender || found === want.to) &&
    file.text.includes(`/calls/${want.callId}`) &&
    file.text.includes("To move or cancel this call\\, open it on ") &&
    !saysMoney(file)
  );
}

/**
 * Whether a file is the plain entry the "Add to calendar" button hands this person for this call, whole
 * (part 2a of the plan): no invitation, so no method, no sender and no guest; the same number as the file in their emails;
 * the count of the call's moves; the time; a title that names the other person; no address anywhere in it; and
 * nothing about money.
 */
export function isOwnEntry(file: CalendarFileFacts | null, want: { callId: string; role: "host" | "customer"; count: number; startsAt: Date; minutes: number; otherName: string }): boolean {
  if (!file) return false;
  return (
    file.method === "" &&
    !/^METHOD/im.test(file.text) &&
    file.status === "CONFIRMED" &&
    file.uid === `call-${want.callId}-${want.role}` &&
    file.count === want.count &&
    file.startsAt.getTime() === want.startsAt.getTime() &&
    file.endsAt.getTime() === want.startsAt.getTime() + want.minutes * 60_000 &&
    file.title.startsWith(`Call with ${want.otherName} (`) &&
    !/ORGANIZER|ATTENDEE|mailto:/i.test(file.text) &&
    file.addresses.length === 0 &&
    file.everyAddress.length === 0 &&
    file.text.includes(`/calls/${want.callId}`) &&
    file.text.includes("To move or cancel this call\\, open it on ") &&
    !saysMoney(file)
  );
}
