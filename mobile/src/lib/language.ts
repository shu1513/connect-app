/**
 * The language the app's own screens are said in (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1c): the one the server's opening answer named last. Its rules are in language-rules.ts.
 *
 * The phone keeps that one word ("de") between openings, so that what is said before the server has answered
 * ("Opening…", "Cannot reach…") is already in the person's language. It is no secret and decides nothing: the
 * next opening answer puts it right.
 */
import { getLocales } from "expo-localization";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { directionOf, type Language } from "../../../src/lib/home/languages";
import { dateLocaleIs, dateLocaleNow } from "./date-locale";
import { keptLanguage, phoneTags } from "./language-rules";
import { wordsIn, type APP_AREAS, type AppArea } from "./words";

const KEPT_KEY = "connect_language";

function readKept(): Language {
  try {
    return keptLanguage(SecureStore.getItem(KEPT_KEY));
  } catch {
    // A store that cannot be read: English until the server has answered.
    return keptLanguage(null);
  }
}

let now: Language = readKept();
// Dates and clock times follow the language in effect (date-locale.ts).
dateLocaleIs(now, phoneLanguages());
const watching = new Set<() => void>();

/** The language in effect, for code that is not a screen (what a step answers, a sentence kept for later). */
export const languageNow = (): Language => now;

/**
 * The server has named the language in effect. True when that is another one than before: what the app kept
 * of the server's sentences in the old language is then thrown away by the caller.
 */
export function languageIs(language: Language): boolean {
  // Also when the language stays: the phone's own language may have been changed while the app was open, and dates follow both.
  dateLocaleIs(language, phoneLanguages());
  if (language === now) return false;
  now = language;
  // Kept for the next opening. If the phone cannot write it, the next opening starts in the old one for a moment.
  void SecureStore.setItemAsync(KEPT_KEY, language).catch(() => {});
  for (const tell of watching) tell();
  return true;
}

function watch(tell: () => void): () => void {
  watching.add(tell);
  return () => {
    watching.delete(tell);
  };
}

/** The language in effect, for a screen: the screen is drawn again when it changes. */
export function useLanguage(): Language {
  return useSyncExternalStore(watch, languageNow, languageNow);
}

/** An area of the app's own sentences in the language in effect, for a screen (words.ts). */
export function useWords<Area extends AppArea>(area: Area): (typeof APP_AREAS)[Area] {
  return wordsIn(useLanguage(), area);
}

/** The same, for code that is not a screen. */
export function wordsNow<Area extends AppArea>(area: Area): (typeof APP_AREAS)[Area] {
  return wordsIn(now, area);
}

/**
 * How a date or a clock time is written, for a screen that writes one itself: the twin of the website's
 * `useDateLocale` (plans/171, part 2, rule 7). The screen is drawn again when the language changes.
 */
export function useDateLocale(): string | undefined {
  useLanguage();
  return dateLocaleNow();
}

/** Whether the language in effect is written from right to left (Arabic). */
export function useDirection(): "ltr" | "rtl" {
  return directionOf(useLanguage());
}

/** The phone's languages, for the app's mark on every request. */
export function phoneLanguages(): string {
  try {
    return phoneTags(getLocales());
  } catch {
    return phoneTags(null);
  }
}
