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
import { feeExampleSaid, feeRuleLinesSaid, feeShortSaid, type FeeWordsView } from "./fee-parts";

export function feeSaidIn(language: Language) {
  const terms = words(language, "fee-terms");
  return {
    /** The fee in words, one whole sentence a line: the lines about the fee behind "Fees and how I am paid". */
    ruleLines: (view?: FeeWordsView): string[] => feeRuleLinesSaid(terms, view, language),
    /** The fee worked out for one price. `example`: it starts with "For example". */
    example: (pricePer15Cents: number, options: { example?: boolean; view?: FeeWordsView } = {}): string => feeExampleSaid(terms, pricePer15Cents, options, language),
    /** The one line under the price field of a host who has a profile. */
    short: (pricePer15Cents: number, view?: FeeWordsView): string => feeShortSaid(terms, pricePer15Cents, view, language),
    /** The money a host outside the United States is paid in, or null for a host there. */
    ownCurrency: (country: string): string | null => ownCurrencySaid(terms, country, language),
    /** What a list of countries shows under itself once a country is picked, by the country's two letters. */
    countryNotes: (sixOpen: boolean): Record<string, string> => signUpCountryNotesSaid(terms, sixOpen, language),
  };
}

export type FeeSaid = ReturnType<typeof feeSaidIn>;
