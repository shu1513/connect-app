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
import { dateLocaleOf, directionOf, type Language } from "../../../src/lib/home/languages";

/**
 * The phone's own language, "es-MX": the first of its languages as its mark on every request writes them
 * ("de-CH,de,en"). Null when the phone names none.
 */
export const ownTagOf = (phoneTags: string): string | null => phoneTags.split(",")[0] || null;

/** The locale for `toLocaleString` and its like. Undefined is the phone's own way. */
export function dateLocaleFor(language: Language, phoneTags: string): string | undefined {
  return dateLocaleOf(language, ownTagOf(phoneTags));
}

let now: string | undefined;
let own: string | null = null;
let fromRight = false;

/** How a date is written right now. Undefined until language.ts has said the language, which is the phone's own way. */
export const dateLocaleNow = (): string | undefined => now;

/**
 * The phone's own language right now, for the writers of hours, days and months that the website and the app
 * share (`hourSaid`, `clockSaid`, `plainDaySaid` in src/lib/home: their `own`). They are told the language in
 * effect too, so that the server and the phone write the same; with this, a Mexican phone that reads Spanish
 * writes "2:00 p.m." where Spanish alone would write "14:00" (plans/171, part 3, piece 3a). Null until language.ts
 * has said the language.
 */
export const ownTagNow = (): string | null => own;

/** The language in effect is known, or has changed. */
export function dateLocaleIs(language: Language, phoneTags: string): void {
  now = dateLocaleFor(language, phoneTags);
  own = ownTagOf(phoneTags);
  fromRight = directionOf(language) === "rtl";
}

/**
 * A day or a time the phone has written, kept together while the app is read from the right (Arabic; plans/171,
 * part 6): between the two unseen signs U+2068 and U+2069, as `say` puts what fills an Arabic sentence. The phone
 * writes a moment by itself, after the sentence around it was made, and that sentence may still wait in English:
 * without the signs "the last on 23 ديسمبر 2026" shows its year before its month. With them the moment is ordered
 * by its own first letter, wherever it stands. In every other language the text is handed back untouched.
 */
export const momentTogether = (written: string): string => (fromRight && written !== "" ? `\u2068${written}\u2069` : written);
