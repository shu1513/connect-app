/**
 * The row "Haven't seen lately" (first called "Haven't called lately") on a host's home page (plans/158-check-in.md, part B): its words and what one
 * person on it is made of. Plain, with no database, so the website and the phone apps say the same.
 */
import { callLineSaid, hideSaid, HOME_HOST_WORDS, messageToSaid } from "./home-host-words";
import { ENGLISH } from "./languages";

export { lastCallDayWords } from "./home-host-words";

/** How many people the row shows at most. */
export const NOT_LATELY_SHOWN = 3;

/** One person on the row, as the website draws it. `lastDay` is the day of his last call with her, where she is. */
export type NotLately = { customerId: string; name: string; lastDay: string; photoId: string | null };

/**
 * The row's words in English, under the names they had before they became sentences of the area "home-host"
 * (./home-host-words.ts; plans/171, part 3, piece 3r), which the page and the apps' door now say in the reader's
 * language. Kept for the checks that read English; no screen reads it.
 */
export const NOT_LATELY_WORDS = {
  title: HOME_HOST_WORDS.lately,
  last: (day: string, today: string) => callLineSaid(HOME_HOST_WORDS, "last", day, today, ENGLISH),
  button: HOME_HOST_WORDS.message,
  message: (name: string) => messageToSaid(HOME_HOST_WORDS, name, ENGLISH),
  hide: (name: string) => hideSaid(HOME_HOST_WORDS, name, ENGLISH),
} as const;
