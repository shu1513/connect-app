/**
 * The row "Follow up" on a host's home page (plans/168-follow-up.md): its numbers, its words and what one person on
 * it is made of. Plain, with no database, so the website and the phone apps say the same.
 *
 * Since 23 December 2026 (the founder) the row is one box for two kinds of people: the ones a day after their first
 * call, then the ones of "Haven't seen lately" (not-lately.ts). Each keeps their own line ("First call …", "Last
 * call …"), their own rule and their own "×"; only the box and its title are shared.
 */
import { lastCallDayWords } from "./not-lately";

export const FOLLOW_UP = {
  /** A person comes onto the row this long after the end of his first call with her. */
  afterHours: 24,
  /** And leaves it this many days after that end, whatever happened. */
  days: 7,
  /** How many people the row shows at most. */
  shown: 3,
} as const;

/** One person on the row, as the website draws it. `callDay` is the day of his first call with her, where she is. */
export type FollowUp = { customerId: string; name: string; callDay: string; photoId: string | null };

/** Is the end of a first call inside the row's days: at least 24 hours ago, and less than 7 days ago? */
export function followUpDue(callEndedAt: Date, now: Date): boolean {
  const ago = now.getTime() - callEndedAt.getTime();
  return ago >= FOLLOW_UP.afterHours * 3_600_000 && ago < FOLLOW_UP.days * 86_400_000;
}

export const FOLLOW_UP_WORDS = {
  /** The founder, 23 December 2026: not "Say thanks", which tells her what to do. */
  title: "Follow up",
  first: (day: string, today: string) => `First call ${lastCallDayWords(day, today)}`,
  /** The small button in each person's box: it says what a touch on the box does. */
  button: "Message",
  /** What a screen reader hears for a person's box, and for the "×" at its corner. */
  message: (name: string) => `Message ${name}`,
  hide: (name: string) => `Take ${name} off this list`,
  /**
   * The small "i" beside the title (the founder, 23 December 2026), since the row also holds the people of "Haven't
   * seen lately": who is on it, in two short lines. `days`: the days after a last call (`RHYTHM.fallbackDays`); a
   * regular has a rhythm of his own, so the line says so. It says who is here, and claims no result. Each line is
   * true of everyone it is about (Astra's read, 23 December 2026): a first-call person is here from one day to seven
   * days after that call; with few calls the limit is 45 days or more (two calls 60 days apart: 90), and he is here once more days than that have passed, with many it is
   * his own rhythm.
   *
   * A line leads in, and the two kinds of people follow as short points (the founder, 23 December 2026: "how about
   * 'Suggested people to follow up:' then that description", and to "First call with you in the last week": "is
   * fine then"). "Suggested": it is a hint, nothing she has to do.
   */
  aboutLabel: "About this list",
  aboutLead: "Suggested people to follow up with:",
  about: (days: number) => ["First call with you in the last week", `No call for more than ${days} days, or for longer than is usual for them`],
} as const;
