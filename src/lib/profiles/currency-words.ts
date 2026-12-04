/**
 * The line under the price field for a host outside the United States: prices are typed in US dollars, but she is
 * paid in her own currency, and the line names it (the founder's words of 4 December 2026). No database and no network.
 *
 * A host in one of the six countries of plans/78 is paid in her own name: Stripe turns each call's money into her
 * currency when the call is paid, not when she collects, so her line says so. Everyone else abroad is paid
 * Connect's way, and Stripe changes the money when she collects.
 */
import { payWayOf, signUpFeeNotes } from "@/lib/payments/pay-way";
import { HOME_COUNTRY, hostCountries, type HOST_COUNTRIES, type SIX_HOST_COUNTRIES } from "./countries";

type AbroadCode = Exclude<(typeof HOST_COUNTRIES)[number]["code"], typeof HOME_COUNTRY> | (typeof SIX_HOST_COUNTRIES)[number]["code"];

const EURO = "the euro";

/** The currency a host's bank is paid in, by country, as it stands inside a sentence. Every country abroad must be here. */
const CURRENCY_OF: Record<AbroadCode, string> = {
  AT: EURO,
  BE: EURO,
  BG: EURO,
  CA: "the Canadian dollar",
  HR: EURO,
  CY: EURO,
  CZ: "the Czech koruna",
  DK: "the Danish krone",
  EE: EURO,
  FI: EURO,
  FR: EURO,
  DE: EURO,
  GR: EURO,
  HU: "the Hungarian forint",
  IE: EURO,
  IT: EURO,
  LV: EURO,
  LI: "the Swiss franc",
  LT: EURO,
  LU: EURO,
  MT: EURO,
  NL: EURO,
  NO: "the Norwegian krone",
  PL: "the Polish zloty",
  PT: EURO,
  RO: "the Romanian leu",
  SK: EURO,
  SI: EURO,
  ES: EURO,
  SE: "the Swedish krona",
  CH: "the Swiss franc",
  GB: "the British pound",
  AU: "the Australian dollar",
  GI: "the British pound",
  HK: "the Hong Kong dollar",
  JP: "the Japanese yen",
  NZ: "the New Zealand dollar",
  SG: "the Singapore dollar",
};

/** "You'll be paid in your own currency, the euro. …", or null for a host in the United States. */
export function ownCurrencyWords(country: string): string | null {
  if (country === HOME_COUNTRY) return null;
  const name = (CURRENCY_OF as Record<string, string>)[country];
  const paid = name ? `You'll be paid in your own currency, ${name}.` : "You'll be paid in your own currency.";
  const when = payWayOf(country) === "host" ? "Stripe converts it at the rate on the day a call is paid." : "Stripe converts it at the rate on the day you collect.";
  return `${paid} ${when}`;
}

/**
 * What the sign-up form shows under "Where are you based?" once a country is picked: for the six, their own fee
 * (payments/pay-way.ts, `signUpFeeNotes`); for every country abroad, the currency line. By country, as two capital letters.
 */
export function signUpCountryNotes(sixOpen: boolean): Record<string, string> {
  const fees = sixOpen ? signUpFeeNotes() : {};
  return Object.fromEntries(
    hostCountries(sixOpen).flatMap((country) => {
      const currency = ownCurrencyWords(country.code);
      return currency ? [[country.code, fees[country.code] ? `${fees[country.code]} ${currency}` : currency]] : [];
    }),
  );
}
