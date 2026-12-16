/**
 * The rules of a host's note that need no database: how long it may be, and how its text is
 * stored. Who may keep a note about whom, and saving one, is in contacts.ts.
 */

/** About two pages: one note is kept per customer and grows from call to call (plans/32). */
export const NOTE_MAX = 5000;

/**
 * A note as it is stored. Plain text: no control or invisible characters; line breaks are kept;
 * nothing at the ends.
 *
 * A save goes through only if the stored note is still what the page showed, and what the page
 * showed is tidied with this before it is compared. So tidying a tidied note must change nothing.
 */
export function tidyNote(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\P{Cc}\n]/gu, " ")
    .replace(/[\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .trim();
}

/**
 * The words of a host's notes page (plans/139-a-persons-box-and-notes.md): one page per customer, with no boxes and
 * no "Save". One place for the website (src/components/note-page.tsx, src/app/contacts/actions.ts) and the phone
 * apps.
 */
export const NOTE_PAGE_WORDS = {
  /** The small word over the page. */
  label: "Notes",
  /** Grey, in an empty page. */
  empty: "Write a note…",
  /** Grey, under a page that has text: a touch puts the cursor at the end. */
  add: "Add a note…",
  saving: "Saving…",
  saved: "Saved",
  /** What a screen reader hears for the page and for the pencil that opens it: the heading her note has everywhere. */
  about: (name: string) => `My notes with ${name}`,
  left: (left: number) => `${left} ${left === 1 ? "character" : "characters"} left.`,
  /** After a refusal: what she typed stays in the page. */
  kept: "Your last change was not saved. What you typed is still here.",
  signedOut: "You are not signed in any more. Copy what you typed, sign in again, and write it in then.",
  someoneElse: "Someone else is signed in on this device now. Copy what you typed, sign in again as yourself, and write it in then.",
  wentWrong: "Something went wrong. Please try again.",
  /** Asked before a link inside Connect is followed while a change is not saved yet. */
  leave: "Your note is not saved yet. Leave this page?",
} as const;

/** A call's day as the date line of a note says it, "Dec 10, 2026": written the American way, in the time zone of whoever writes (rule 7). */
export function noteDayLine(callAt: Date): string {
  return callAt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/**
 * A note as it is saved from a page that wrote a date line into it (rule 7): tidied, and without that line while
 * nothing but empty space follows it. So a date line the page wrote in is never saved bare, also after she typed
 * under it and deleted that again. `dayLine`: the line the page wrote in, or null when it wrote none.
 */
export function noteToSave(raw: string, dayLine: string | null): string {
  const tidy = tidyNote(raw);
  if (dayLine === null) return tidy;
  if (tidy === dayLine) return "";
  // Only the page's own line is left out: with the same date on two lines, the last one is hers, typed by hand.
  const own = tidy.endsWith(`\n${dayLine}`) && tidy.split("\n").filter((line) => line === dayLine).length === 1;
  return own ? tidyNote(tidy.slice(0, -dayLine.length)) : tidy;
}

/**
 * A note with a call's date line written in at its end, for the cursor to stand under; or null when it is not to
 * be written: a line of the note is that date already, or it would not fit with room to type (rule 7).
 */
export function withDayLine(raw: string, dayLine: string, max: number): string | null {
  if (tidyNote(raw).split("\n").includes(dayLine)) return null;
  const before = raw.trimEnd();
  const next = before === "" ? `${dayLine}\n` : `${before}\n\n${dayLine}\n`;
  return next.length < max ? next : null;
}

/**
 * A dated note (plans/69-home-page-in-order.md, choice L): a short line with a day on it, shown on the host's
 * calendar that day. `max` is its length in characters; `most` is how many a host can keep that are not yet past.
 */
export const DATED_NOTE = { max: 300, most: 50 } as const;

/**
 * The words of a dated note's small form, and what its two steps answer: one place for the website
 * (src/components/dated-notes.tsx, src/app/contacts/actions.ts) and the phone app (src/lib/app-door/dated-notes.ts),
 * so the two never say it differently. A refusal is the rule's own sentence, followed by `notSaved`.
 */
export const DATED_NOTE_WORDS = {
  title: "Notes with a date",
  hint: "A note shows on your calendar on its day. Only you can see it.",
  day: "Day",
  text: (name: string) => `Note about ${name} for that day`,
  add: "Add note",
  remove: "Remove",
  saved: "The note was saved. It will show on your calendar on that day.",
  notSaved: "Nothing was saved.",
  removed: "The note was removed.",
  gone: "That note is no longer there.",
  wrong: "Something went wrong. Please try again.",
} as const;

/** A dated note as its host's calendar is handed it: the day, the customer's name, the text, and the id "Remove" names. */
export type DayNote = { id: string; day: string; name: string; text: string };

/**
 * The earliest day that is still "today" somewhere in the world at this moment, as "2026-12-01". A note's day has
 * no clock time, and the server does not know where its writer is: a day counts as past only once it is over
 * everywhere. So "today" is never refused to anyone, wherever she is.
 */
export function earliestToday(now: Date): string {
  return new Date(now.getTime() - 12 * 60 * 60_000).toISOString().slice(0, 10);
}

/** A plain day in words, "Sat, Dec 12, 2026": the same on the server and in every browser, whatever its time zone. */
export function dayWords(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
