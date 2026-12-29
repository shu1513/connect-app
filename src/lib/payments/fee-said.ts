/**
 * The fee wording a host reads, in a reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3h): the area "fee-terms", and its sentences filled (./fee-parts.ts, ./pay-way.ts and
 * src/lib/profiles/currency-words.ts).
 *
 * For the server only: it reads the translation files. A page hands in the language of whoever reads it, the door
 * for the phone apps the asker's.
 */
import type { Language } from "@/lib/home/languages";
import { ownCurrencySaid, signUpCountryNotesSaid } from "@/lib/profiles/currency-words";
import { words } from "@/words/areas";
import { feeExampleSaid, feeShortSaid, type FeeWordsView } from "./fee-parts";
import type { FeeLine } from "@/lib/home/fee-line";
import { signUpFeeLinesSaid, signUpOwnMoneyLinesSaid } from "./pay-way";

export function feeSaidIn(language: Language) {
  const terms = words(language, "fee-terms");
  return {
    /** The fee worked out for one price. `example`: it starts with "For example". */
    example: (pricePer15Cents: number, options: { example?: boolean; view?: FeeWordsView } = {}): string => feeExampleSaid(terms, pricePer15Cents, options, language),
    /** The one line under the price field of a host who has a profile. */
    short: (pricePer15Cents: number, view?: FeeWordsView): string => feeShortSaid(terms, pricePer15Cents, view, language),
    /** The money a host outside the United States is paid in, or null for a host there. */
    /** `priceCurrency`: the money her price is in; in her own money nothing is converted, and nothing is said. */
    ownCurrency: (country: string, priceCurrency: string = "usd"): string | null => ownCurrencySaid(terms, country, language, priceCurrency),
    /** What a list of countries shows under itself once a country abroad is picked: the currency she is paid in, for a price in US dollars. By the country's two letters. */
    countryNotes: (sixOpen: boolean): Record<string, string> => signUpCountryNotesSaid(terms, sixOpen, language),
    /** The one line under the price field, by country, for a price in US dollars: what she gets of what she typed, and the two cuts (home/fee-line.ts fills in the amounts). */
    countryLines: (): Record<string, FeeLine> => signUpFeeLinesSaid(terms, language),
    /** The same for a price in the country's own money (plans/182, part 4). */
    countryLinesOwnMoney: (): Record<string, FeeLine> => signUpOwnMoneyLinesSaid(terms, language),
  };
}

export type FeeSaid = ReturnType<typeof feeSaidIn>;
