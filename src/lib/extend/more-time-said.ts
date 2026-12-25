/**
 * The words of the "more time" bar in one reader's language, as the functions in ./words.ts take them
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2m): the bar's own sentences, what more time
 * costs, "You can add up to 7 more minutes." (the refusals' sentence) and how two sentences follow each other
 * in one line (the card terms' sentence).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./words.ts never does: that one is plain, runs in the browser too, and says English when it is handed
 * `ENGLISH_MORE_TIME`.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { MoreTimeSaid } from "./words";

export function moreTimeSaid(language: Language): MoreTimeSaid {
  return { words: words(language, "more-time"), terms: words(language, "more-time-terms"), upTo: words(language, "more-time-refusals").upTo, row: words(language, "card-terms").row, language };
}
