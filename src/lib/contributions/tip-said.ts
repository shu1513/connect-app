/**
 * The words of the tip box and of a tip's line in one reader's language, as the functions in ./tip-box.ts and
 * ./tip-rules.ts take them (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2p).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which those two
 * never do: they are plain, and say English when they are handed `ENGLISH_TIP`.
 *
 * For the server only, and for the website only: no file of the door for the phone apps reads it.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { TipSaid } from "./tip-rules";

/** The box and the line. The box's button, "Continue", is the sign-in pages' word; the fee of a held tip is said by the terms. */
export function tipSaid(language: Language): TipSaid {
  return { tip: words(language, "tip"), feeOut: words(language, "tip-terms").feeOut, goOn: words(language, "sign-in").goOn, language };
}
