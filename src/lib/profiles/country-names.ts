/**
 * A country's name for a reader (plans/171-the-app-in-your-language.md: the names of countries are no sentences,
 * nobody translates them). English reads as the list has always written it (./countries.ts); another language is
 * asked of the server's own knowledge of country names.
 *
 * One writer for every screen (plans/171, part 3, piece 3d): it began as a small private one for the line of
 * countries on "Become a host" (./become-words.ts, piece 3b), which reads it from here now, beside the Hosting
 * page and the door for the phone apps.
 *
 * No database and no network.
 */
import { ENGLISH, type Language } from "@/lib/home/languages";
import { hostCountryName, type HostCountry } from "./countries";

/** The server's names of countries in a language, or null where it does not know the language: English then, as everywhere. */
function namesOf(language: Language): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames(language, { type: "region" });
  } catch {
    return null;
  }
}

/** These countries with their names as the reader's language writes them, in the order they were given in. */
export function countryNamesIn(countries: readonly HostCountry[], language: Language): HostCountry[] {
  const names = language === ENGLISH ? null : namesOf(language);
  if (!names) return [...countries];
  return countries.map((country) => ({ code: country.code, name: names.of(country.code) ?? country.name }));
}

/**
 * One country's name for a reader: "United States", "Vereinigte Staaten". A code that is in no list (a country
 * taken out later) is shown as the English list would show it.
 */
export function countryNameIn(code: string, language: Language): string {
  const english = hostCountryName(code);
  // Only what is written as a country's code is asked for: anything else would make the server's list throw.
  if (language === ENGLISH || !/^[A-Z]{2}$/.test(code)) return english;
  return namesOf(language)?.of(code) ?? english;
}

/**
 * A list of countries to choose from, for a reader: in English as it was given, which is the order of the English
 * names; in another language in the order of their names there, so that the list can be read down.
 */
export function countryChoicesIn(countries: readonly HostCountry[], language: Language): HostCountry[] {
  if (language === ENGLISH) return [...countries];
  return countryNamesIn(countries, language).sort((a, b) => a.name.localeCompare(b.name, language));
}
