/**
 * The row "Follow up" on a host's home page (plans/168-follow-up.md): its numbers, its words and what one person on
 * it is made of. Plain, with no database, so the website and the phone apps say the same.
 *
 * Since 23 December 2026 (the founder) the row is one box for two kinds of people: the ones a day after their first
 * call, then the ones of "Haven't seen lately" (not-lately.ts). Each keeps their own line ("First call …", "Last
 * call …"), their own rule and their own "×"; only the box and its title are shared.
 */
import { aboutLines, callLineSaid, hideSaid, HOME_HOST_WORDS, messageToSaid } from "./home-host-words";
import { ENGLISH } from "./languages";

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

/**
 * The row's words in English, under the names they had before they became sentences of the area "home-host"
 * (./home-host-words.ts; plans/171, part 3, piece 3r), which the page and the apps' door now say in the reader's
 * language. Kept for the checks that read English; no screen reads it.
 */
export const FOLLOW_UP_WORDS = {
  title: HOME_HOST_WORDS.followUp,
  first: (day: string, today: string) => callLineSaid(HOME_HOST_WORDS, "first", day, today, ENGLISH),
  button: HOME_HOST_WORDS.message,
  message: (name: string) => messageToSaid(HOME_HOST_WORDS, name, ENGLISH),
  hide: (name: string) => hideSaid(HOME_HOST_WORDS, name, ENGLISH),
  aboutLabel: HOME_HOST_WORDS.aboutLabel,
  aboutLead: HOME_HOST_WORDS.aboutLead,
  about: (days: number) => aboutLines(HOME_HOST_WORDS, days, ENGLISH),
} as const;
