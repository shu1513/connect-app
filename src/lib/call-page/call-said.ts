/**
 * The words of one call's page in one reader's language, as the functions in ./words.ts take them
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k): the page's own sentences, the small
 * words, what "End call now" costs, which the card terms say, and what a call with member time says (part 4,
 * piece 4c).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./words.ts never does: that one is plain, and says English when it is handed `ENGLISH_CALL`.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { words } from "@/words/areas";
import type { CallSaid } from "./words";

export function callSaid(language: Language): CallSaid {
  return { call: words(language, "call"), small: words(language, "small"), endNow: words(language, "card-terms").endNow, member: memberTimeSaid(language), lengths: words(language, "lengths"), language };
}
