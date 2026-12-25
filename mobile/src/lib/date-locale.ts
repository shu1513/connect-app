/**
 * How the app writes a date or a clock time (plans/171-the-app-in-your-language/02-a-customers-way.md, rule 7):
 * by the language in effect, not by the phone alone. The website's rule, read as it is (`dateLocaleOf`): English
 * and the phone's own language are written the phone's own way, exactly as before there were languages; only a
 * language the phone does not speak is named, so that a month is not written in another language than the
 * sentence around it.
 *
 * Plain logic, no phone in it: language.ts, which knows the language in effect and the phone's languages, says
 * both here. A screen asks with `useDateLocale` (language.ts); code that is not a screen (`localTime` and its like
 * in home-rules.ts) reads `dateLocaleNow`, as it reads its sentences with `wordsNow`.
 */
import { dateLocaleOf, type Language } from "../../../src/lib/home/languages";

/** The locale for `toLocaleString` and its like. Undefined is the phone's own way. */
export function dateLocaleFor(language: Language, phoneTags: string): string | undefined {
  // The phone's languages as its mark on every request writes them, "de-CH,de,en": the first is the phone's own.
  return dateLocaleOf(language, phoneTags.split(",")[0] || null);
}

let now: string | undefined;

/** How a date is written right now. Undefined until language.ts has said the language, which is the phone's own way. */
export const dateLocaleNow = (): string | undefined => now;

/** The language in effect is known, or has changed. */
export function dateLocaleIs(language: Language, phoneTags: string): void {
  now = dateLocaleFor(language, phoneTags);
}
