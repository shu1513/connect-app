/**
 * A country's name for a reader (plans/171-the-app-in-your-language/03-a-hosts-way.md, pieces 3b and 3k).
 *
 * English reads as our own lists have always written it ("United States", "Australia"). Another language is asked
 * of the device's or the server's own knowledge of country names, so nobody translates them; where that does not
 * know the language or the country, the English name stands.
 *
 * The one writer of country names: "Become a host" lists the countries with it, and a host's receipt names her
 * home with it. In this folder, importing only from it, because the phone app can read it too.
 */
import { ENGLISH } from "./languages";

/** `code`: the country's two letters, "AU". `english`: its name as our lists write it. */
export function countryNameSaid(code: string, english: string, language: string): string {
  if (language === ENGLISH) return english;
  try {
    return new Intl.DisplayNames(language, { type: "region" }).of(code) ?? english;
  } catch {
    // A device that does not know the language, or a code that is no country's: English, as everywhere.
    return english;
  }
}
