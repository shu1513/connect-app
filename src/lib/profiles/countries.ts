/**
 * Where a host can be based (plans/27-hosts-abroad.md, plans/78-six-more-host-countries.md). No database and no
 * network.
 *
 * `HOST_COUNTRIES` is every country Stripe lets Connect, a US business, pay without asking Stripe first:
 * the United States, the United Kingdom, Canada, Switzerland, and the European Economic Area
 * without Iceland (which Stripe's own table leaves out). `SIX_HOST_COUNTRIES` are the six where the
 * customer's card is charged in the host's own name instead (payments/pay-way.ts); the founder can close
 * those six (safety/switches.ts, `sixCountriesOpen`), so whoever asks for the list says whether they are open.
 * A host in any other country cannot be paid, so they cannot apply. Taking a country out of the list stops new
 * hosts from there applying; it does not switch off hosts from there who already have a profile.
 *
 * Customers can be anywhere. This list is about hosts only.
 */
import { countryNameSaid } from "@/lib/home/country-names";
import { ENGLISH, type Language } from "@/lib/home/languages";

export const HOST_COUNTRIES = [
  { code: "AT", name: "Austria" },
  { code: "BE", name: "Belgium" },
  { code: "BG", name: "Bulgaria" },
  { code: "CA", name: "Canada" },
  { code: "HR", name: "Croatia" },
  { code: "CY", name: "Cyprus" },
  { code: "CZ", name: "Czechia" },
  { code: "DK", name: "Denmark" },
  { code: "EE", name: "Estonia" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "GR", name: "Greece" },
  { code: "HU", name: "Hungary" },
  { code: "IE", name: "Ireland" },
  { code: "IT", name: "Italy" },
  { code: "LV", name: "Latvia" },
  { code: "LI", name: "Liechtenstein" },
  { code: "LT", name: "Lithuania" },
  { code: "LU", name: "Luxembourg" },
  { code: "MT", name: "Malta" },
  { code: "NL", name: "Netherlands" },
  { code: "NO", name: "Norway" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "RO", name: "Romania" },
  { code: "SK", name: "Slovakia" },
  { code: "SI", name: "Slovenia" },
  { code: "ES", name: "Spain" },
  { code: "SE", name: "Sweden" },
  { code: "CH", name: "Switzerland" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
] as const;

/** The six countries of plans/78, where the customer's card is charged in the host's own name. In the order of their names. */
export const SIX_HOST_COUNTRIES = [
  { code: "AU", name: "Australia" },
  { code: "GI", name: "Gibraltar" },
  { code: "HK", name: "Hong Kong" },
  { code: "JP", name: "Japan" },
  { code: "NZ", name: "New Zealand" },
  { code: "SG", name: "Singapore" },
] as const;

/** The six by name, as they stand at the end of a sentence: "Australia, Gibraltar, Hong Kong, Japan, New Zealand or Singapore". */
export const SIX_NAMES_OR = `${SIX_HOST_COUNTRIES.slice(0, -1).map((country) => country.name).join(", ")} or ${SIX_HOST_COUNTRIES[SIX_HOST_COUNTRIES.length - 1].name}`;

/** Every country where a host is paid in her own name, as a sentence names them since plans/189: "Before you can change to a country other than the United States or Hungary, …". (Hungary is still paid Connect's way: a move there needs no payout account first.) */
export const ABROAD_SAID = "a country other than the United States or Hungary";

export type HostCountry = { readonly code: string; readonly name: string };

const EVERY_HOST_COUNTRY: readonly HostCountry[] = [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

/** The countries someone can apply from, in the order of their names: with the six when they are open, without them when the founder closed them. */
export function hostCountries(sixOpen: boolean): readonly HostCountry[] {
  return sixOpen ? EVERY_HOST_COUNTRY : HOST_COUNTRIES;
}

/** The country every host was in before hosts abroad existed, and the one whose payout account is asked for as it always was. */
export const HOME_COUNTRY = "US";

/** Whether someone can apply from there now. The code is taken exactly as written: two capital letters. */
export function isHostCountry(code: string, sixOpen: boolean): boolean {
  return hostCountries(sixOpen).some((country) => country.code === code);
}

/** A country's name as it stands inside a sentence: "the United Kingdom", "the Netherlands", "Germany". */
export const inSentence = (name: string): string => (/^(United |Netherlands$)/.test(name) ? `the ${name}` : name);

/** The country's name in English, or the code itself for one that is not in the list (a country taken out later). The six have their names also while they are closed: a host may be there already. */
export function hostCountryName(code: string): string {
  return EVERY_HOST_COUNTRY.find((country) => country.code === code)?.name ?? code;
}

/**
 * Each country of a list with its name for a reader: English as the list has always written it, another language
 * from the one writer of country names (src/lib/home/country-names.ts). "Become a host" lists the countries with
 * it, and the yearly statement names the countries of a move (plans/171, pieces 3b, 3j and 3k).
 */
export function countryNamesIn(countries: readonly HostCountry[], language: Language): HostCountry[] {
  return countries.map((country) => ({ code: country.code, name: countryNameSaid(country.code, country.name, language) }));
}

/**
 * One country's name for a reader, by its code: "United States", "Vereinigte Staaten" (the Hosting page's "Based
 * in", and the door for the phone apps; plans/171, piece 3d). A code that is in no list (a country taken out
 * later) is shown as the English list would show it.
 */
export function countryNameIn(code: string, language: Language): string {
  const english = hostCountryName(code);
  // Only what is written as a country's code is asked for: anything else would be named as no country ("Unknown Region").
  return /^[A-Z]{2}$/.test(code) ? countryNameSaid(code, english, language) : english;
}

/**
 * A list of countries to choose from, for a reader: in English as it was given, which is the order of the English
 * names; in another language in the order of their names there, so that the list can be read down.
 */
export function countryChoicesIn(countries: readonly HostCountry[], language: Language): HostCountry[] {
  if (language === ENGLISH) return [...countries];
  return countryNamesIn(countries, language).sort((a, b) => a.name.localeCompare(b.name, language));
}
