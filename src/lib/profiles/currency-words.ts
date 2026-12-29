/**
 * The line under the price field for a host outside the United States: prices are typed in US dollars, but she is
 * paid in her own currency, and the line names it (the founder's words of 4 December 2026). No database and no network.
 *
 * A host in one of the six countries of plans/78 is paid in her own name: Stripe turns each call's money into her
 * currency when the call is paid, not when she collects, so her line says so. Everyone else abroad is paid
 * Connect's way, and Stripe changes the money when she collects.
 *
 * The sentences stand in the area "fee-terms" (src/lib/payments/fee-terms.ts; plans/171, piece 3h): they say in
 * which money and when she is paid. This file picks one and fills it.
 */
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { GETTING_PAID_WORDS } from "@/lib/home/getting-paid-words";
import { say } from "@/lib/home/say";
import type { CountryNote } from "@/lib/payments/fee-parts";
import { FEE_TERMS, type FeeSentences } from "@/lib/payments/fee-terms";
import { ownCurrencyOf, payWayOf, signUpFeeNotesSaid } from "@/lib/payments/pay-way";
import { HOME_COUNTRY, hostCountries, type HOST_COUNTRIES, type SIX_HOST_COUNTRIES } from "./countries";

type AbroadCode = Exclude<(typeof HOST_COUNTRIES)[number]["code"], typeof HOME_COUNTRY> | (typeof SIX_HOST_COUNTRIES)[number]["code"];

/** A money: the three letters the world knows it by, and its name as it stands inside an English sentence. */
type Currency = { code: string; english: string };

const EURO: Currency = { code: "EUR", english: "the euro" };

/** The currency a host's bank is paid in, by country. Every country abroad must be here. */
const CURRENCY_OF: Record<AbroadCode, Currency> = {
  AT: EURO,
  BE: EURO,
  BG: EURO,
  CA: { code: "CAD", english: "the Canadian dollar" },
  HR: EURO,
  CY: EURO,
  CZ: { code: "CZK", english: "the Czech koruna" },
  DK: { code: "DKK", english: "the Danish krone" },
  EE: EURO,
  FI: EURO,
  FR: EURO,
  DE: EURO,
  GR: EURO,
  HU: { code: "HUF", english: "the Hungarian forint" },
  IE: EURO,
  IT: EURO,
  LV: EURO,
  LI: { code: "CHF", english: "the Swiss franc" },
  LT: EURO,
  LU: EURO,
  MT: EURO,
  NL: EURO,
  NO: { code: "NOK", english: "the Norwegian krone" },
  PL: { code: "PLN", english: "the Polish zloty" },
  PT: EURO,
  RO: { code: "RON", english: "the Romanian leu" },
  SK: EURO,
  SI: EURO,
  ES: EURO,
  SE: { code: "SEK", english: "the Swedish krona" },
  CH: { code: "CHF", english: "the Swiss franc" },
  GB: { code: "GBP", english: "the British pound" },
  AU: { code: "AUD", english: "the Australian dollar" },
  GI: { code: "GBP", english: "the British pound" },
  HK: { code: "HKD", english: "the Hong Kong dollar" },
  JP: { code: "JPY", english: "the Japanese yen" },
  NZ: { code: "NZD", english: "the New Zealand dollar" },
  SG: { code: "SGD", english: "the Singapore dollar" },
};

/**
 * A money's name for a sentence in this language: English as our own list writes it ("the euro"), another language
 * from the server's own knowledge of the names of moneys, so nobody translates them; where that does not know the
 * language or the money, the English name stands.
 */
function currencyIn(currency: Currency, inside: Language): string {
  if (inside === ENGLISH) return currency.english;
  try {
    return new Intl.DisplayNames(inside, { type: "currency" }).of(currency.code) ?? currency.english;
  } catch {
    return currency.english;
  }
}

/**
 * "You'll be paid in your own currency, the euro. …", or null for a host in the United States. `terms`: the area
 * "fee-terms" as handed out for the reader. The money's name stands inside the sentence, so it follows that
 * sentence's language: English while the sentence still waits for its translation.
 */
export function ownCurrencySaid(terms: FeeSentences, country: string, language: Language = ENGLISH, priceCurrency: string = "usd"): string | null {
  if (country === HOME_COUNTRY) return null;
  // A host whose price is in her own money (plans/182): nothing is converted, so there is no sentence about it.
  if (priceCurrency !== "usd" && priceCurrency === ownCurrencyOf(country)) return null;
  const currency = Object.hasOwn(CURRENCY_OF, country) ? (CURRENCY_OF as Record<string, Currency | undefined>)[country] : undefined;
  const ownName = payWayOf(country) === "host";
  if (!currency) return ownName ? terms.currency.callPaidUnnamed : terms.currency.collectUnnamed;
  const key = ownName ? "callPaid" : "collect";
  return say(terms.currency[key], { currency: currencyIn(currency, sentenceLanguage(terms.currency[key], FEE_TERMS.currency[key], language)) }, language);
}

/** The same in English, to the letter as before: for the tests. */
export const ownCurrencyWords = (country: string): string | null => ownCurrencySaid(FEE_TERMS, country, ENGLISH);

/**
 * What the sign-up form shows under "Where are you based?" once a country is picked, as one short line with the rest
 * folded (payments/fee-parts.ts, `CountryNote`). A country whose hosts are paid in their own name: what she gets of
 * a call, and behind the fold her fee and, last, the currency line (payments/pay-way.ts, `signUpFeeNotesSaid`). A
 * country abroad that is paid Connect's way (Hungary): the currency line alone, with no fold. By country, as two
 * capital letters. `label`: the fold's name.
 */
export function signUpCountryNotesSaid(terms: FeeSentences, sixOpen: boolean, language: Language = ENGLISH, label: string = GETTING_PAID_WORDS.feesFold): Record<string, CountryNote> {
  // (Since plans/189 every country abroad but Hungary has a fee of its own, not only the six; the list below is still the open countries.)
  const fees = signUpFeeNotesSaid(terms, language, label);
  return Object.fromEntries(
    hostCountries(sixOpen).flatMap((country) => {
      const currency = ownCurrencySaid(terms, country.code, language);
      if (!currency) return [];
      const fee = Object.hasOwn(fees, country.code) ? fees[country.code] : undefined;
      return [[country.code, fee ? { ...fee, more: [...fee.more, currency] } : { line: currency, label, more: [] }]];
    }),
  );
}

/** The same in English, to the letter as before: for the tests and the check scripts. */
export const signUpCountryNotes = (sixOpen: boolean): Record<string, CountryNote> => signUpCountryNotesSaid(FEE_TERMS, sixOpen, ENGLISH);
