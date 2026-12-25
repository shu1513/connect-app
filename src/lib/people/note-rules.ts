/**
 * The rules of a host's note that need no database: how long it may be, and how its text is
 * stored. Who may keep a note about whom, and saving one, is in contacts.ts.
 */

import { plainDaySaid } from "../home/day-names";
import { ENGLISH, type Language } from "../home/languages";

/** About two pages: one note is kept per customer and grows from call to call (plans/32). */
export const NOTE_MAX = 5000;

// How a note's text is tidied, and the notes page (its words, its date line): in a file the phone apps read too
// (plans/139, part 3), so the website and the apps can never say or save it differently.
export { dayOfNoteLine, NOTE_PAGE_WORDS, noteDayLine, noteShown, noteToSave, tidyNote, withDayLine } from "../home/note-page";

/**
 * A dated note (plans/69-home-page-in-order.md, choice L): a short line with a day on it, shown on the host's
 * calendar that day. `max` is its length in characters; `most` is how many a host can keep that are not yet past.
 */
export const DATED_NOTE = { max: 300, most: 50 } as const;

// (The words of a dated note's small form, what its two steps answer and what writing one is refused with are the
// areas "dated-notes" and "dated-note-refusals" since plans/171, piece 3s: ./dated-note-words.ts.)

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

/**
 * A plain day in words, "Sat, Dec 12, 2026": the same on the server and in every browser, whatever its time zone.
 * By the one writer of plain days (plans/171, part 3, piece 3a): in the reader's language where one is handed in.
 */
export function dayWords(day: string, language: Language = ENGLISH): string {
  return plainDaySaid(day, "weekdayShortYear", language);
}
