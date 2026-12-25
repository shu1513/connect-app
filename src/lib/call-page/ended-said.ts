/**
 * The words of the end of a call and of the page after it, in one reader's language, as the functions in
 * ./end-words.ts and ./after-call.ts take them (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2n).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which those two
 * never do: they are plain, and say English when they are handed `ENGLISH_END` and `ENGLISH_AFTER_CALL`.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { AfterCallSaid } from "./after-call";
import type { EndSaid } from "./end-words";

/** "End call now": the screen after it and the money of a call ended with it (the area "ended"), and the question before the press (the area "end-now-terms"). */
export function endSaid(language: Language): EndSaid {
  return { ended: words(language, "ended"), terms: words(language, "end-now-terms"), names: words(language, "call"), language };
}

/** The page after a call: the stars, "Next call with …", the follow box, how the call ended, its record (the area "after-call"), with what other screens say already. */
export function afterCallSaid(language: Language): AfterCallSaid {
  return { after: words(language, "after-call"), call: words(language, "call"), follow: words(language, "host-page"), minutes: words(language, "home"), small: words(language, "small"), row: words(language, "call-now").row, language };
}
