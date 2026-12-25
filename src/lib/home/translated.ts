/**
 * An object of English sentences turned into the same object in another language
 * (plans/171-the-app-in-your-language.md, "Translation rounds").
 *
 * English is written in the code and only there: `ACCOUNT_WORDS` and its like. A translation is
 * kept apart, by the sentence's name, TOGETHER WITH THE ENGLISH SENTENCE IT WAS MADE FROM. A
 * translation is used only while that is still the English sentence in the code. So a sentence
 * that was changed, or is new, shows in English until the next round of translating: never an old
 * rule in another language (the founder, 24 December 2026).
 *
 * In this folder, importing nothing, because the phone app reads it too (mobile/metro.config.js).
 */

/** One language's translations of one area: for each sentence's name, [the English it was made from, the translation]. */
export type Translations = Readonly<Record<string, readonly [english: string, translation: string]>>;

/**
 * A sentence's name inside its object: the keys on the way to it, with dots between them. A place
 * in a list is its number: "rules.2.title".
 */
export function nameOf(path: readonly (string | number)[]): string {
  return path.join(".");
}

/**
 * Every English sentence of an object, by name. What is not a sentence (a number, a yes or no, a
 * function that still builds its sentence in the code) is not listed.
 */
export function sentencesOf(english: unknown, path: readonly (string | number)[] = []): Array<{ name: string; english: string }> {
  if (typeof english === "string") return [{ name: nameOf(path), english }];
  if (Array.isArray(english)) return english.flatMap((item, place) => sentencesOf(item, [...path, place]));
  if (english !== null && typeof english === "object") return Object.entries(english).flatMap(([key, value]) => sentencesOf(value, [...path, key]));
  return [];
}

/**
 * An English sentence that stands in for a translation says that its plural forms are English
 * ones: "{count, plural, ..." becomes "{count, plural:en, ...". Otherwise `say` would choose the
 * form by the reader's language, and a French reader would get "0 minute" (see ./say.ts).
 */
export function markedEnglish(sentence: string): string {
  return sentence.includes("plural") ? sentence.replace(/(\{\s*[^{},]+,\s*plural)(\s*,)/g, "$1:en$2") : sentence;
}

/**
 * An English sentence that stands in for a translation, written between two marks: "‹Home›"
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, rule 6). Only a test server and a test
 * build ask for this. On a screen read in another language, every sentence then shows what it is:
 * translated, waiting for a translation (between the marks), or still written in the page itself
 * (plain English, which is what a piece of the plan has not moved yet).
 */
export function shownWaiting(sentence: string): string {
  return `‹${sentence}›`;
}

/**
 * An English sentence that stands in for a translation on a screen read from the right (Arabic), between two
 * unseen signs that say "this runs from the left" (U+2066 and U+2069; plans/171-the-app-in-your-language/
 * 06-arabic-from-the-right.md, rule 5). Without them the line would be ordered as an Arabic one, and "Nothing
 * booked this week." would show its full stop at the wrong end.
 *
 * The signs are no letters and no program shows them. The sentence itself stands unchanged between them, so
 * whoever asks whether a sentence still waits (`said.includes(markedEnglish(english))`) is answered as before.
 * A sentence with no letter in it (an empty one, a lone sign) is left alone: there is nothing to order, and an
 * empty sentence must stay empty for the code that asks whether there is one.
 */
export function fromTheLeft(sentence: string): string {
  return /[A-Za-z]/.test(sentence) ? `\u2066${sentence}\u2069` : sentence;
}

/**
 * Words that LEAVE the app as letters (an email, a sentence copied to paste elsewhere) go without the unseen signs:
 * a program that looks for a web address in them takes a sign that stands right behind the address as part of it,
 * and the link then leads nowhere. On a screen the signs stay.
 */
export const withoutSigns = (words: string): string => words.replace(/[\u2066-\u2069]/g, "");

function copyOf(english: unknown, translations: Translations, path: readonly (string | number)[], waitingMarked: boolean, fromRight: boolean): unknown {
  if (typeof english === "string") {
    const kept = translations[nameOf(path)];
    if (kept && kept[0] === english) return kept[1];
    const waiting = waitingMarked ? shownWaiting(markedEnglish(english)) : markedEnglish(english);
    return fromRight ? fromTheLeft(waiting) : waiting;
  }
  if (Array.isArray(english)) return english.map((item, place) => copyOf(item, translations, [...path, place], waitingMarked, fromRight));
  if (english !== null && typeof english === "object") return Object.fromEntries(Object.entries(english).map(([key, value]) => [key, copyOf(value, translations, [...path, key], waitingMarked, fromRight)]));
  return english;
}

/**
 * The English object in another language: each sentence translated where a translation made from
 * exactly this English sentence exists, and in English where not.
 *
 * It is handed back under the English object's own type. That is on purpose: a translation has
 * the same blanks as its English sentence, so `say` can go on checking them from the English text.
 *
 * `waitingMarked`: for a test server or a test build only, see `shownWaiting`.
 * `fromRight`: the language is read from the right (`directionOf`, ./languages.ts), see `fromTheLeft`.
 */
export function translated<T>(english: T, translations: Translations, waitingMarked = false, fromRight = false): T {
  return copyOf(english, translations, [], waitingMarked, fromRight) as T;
}

/** What a round of translating has to write for one language: the sentences with no translation, and those whose English has changed since. */
export function waitingIn(english: unknown, translations: Translations): Array<{ name: string; english: string; was?: { english: string; translation: string } }> {
  return sentencesOf(english).flatMap(({ name, english: sentence }) => {
    const kept = translations[name];
    if (!kept) return [{ name, english: sentence }];
    return kept[0] === sentence ? [] : [{ name, english: sentence, was: { english: kept[0], translation: kept[1] } }];
  });
}
