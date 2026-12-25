/**
 * The row "Haven't seen lately" (first called "Haven't called lately") on a host's home page (plans/158-check-in.md, part B): its words and what one
 * person on it is made of. Plain, with no database, so the website and the phone apps say the same.
 */
import { plainDaySaid } from "./day-names";
import { ENGLISH, type Language } from "./languages";

/** How many people the row shows at most. */
export const NOT_LATELY_SHOWN = 3;

/** One person on the row, as the website draws it. `lastDay` is the day of his last call with her, where she is. */
export type NotLately = { customerId: string; name: string; lastDay: string; photoId: string | null };

/**
 * "Nov 2", and "Nov 2, 2025" for a day in another year than today's. The day is held together (its spaces do not
 * break): in a narrow box the line breaks before the day, never inside it. By the one writer of plain days
 * (plans/171, part 3, piece 3a): in the reader's language where one is handed in, with the year where that
 * language puts it.
 */
export function lastCallDayWords(day: string, today: string, language: Language = ENGLISH): string {
  return plainDaySaid(day, day.slice(0, 4) === today.slice(0, 4) ? "short" : "shortYear", language).replace(/ /g, "\u00a0");
}

export const NOT_LATELY_WORDS = {
  /** First "Haven't called lately"; the founder, 23 December 2026: 'Maybe should be "Haven't seen lately"'. */
  title: "Haven't seen lately",
  last: (day: string, today: string) => `Last call ${lastCallDayWords(day, today)}`,
  /** The small button in each person's box: it says what a touch on the box does. */
  button: "Message",
  /** What a screen reader hears for a person's box, and for the "×" at its corner. */
  message: (name: string) => `Message ${name}`,
  hide: (name: string) => `Take ${name} off this list`,
} as const;
