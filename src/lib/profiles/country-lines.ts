/**
 * The sentences about changing a country, moving to another one and "Getting paid" that have something put in,
 * filled for one reader (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h). One place, so that the
 * website's Hosting page and the door for the phone apps fill them alike.
 *
 * Handed the words in the reader's language (the areas "country", "country-terms", "country-refusals", "payouts"
 * and "lists"); it reads no language and no translation itself, so a test can hand it a made-up one. Who asks for a
 * page or for the door: ./country-said.ts.
 *
 * A country is handed in by its two letters. Its name stands INSIDE a sentence, so it follows that sentence's
 * language: English while the sentence still waits for its translation.
 *
 * No database and no network.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { COUNTRY_CHANGE_WORDS, type CountryChangeWords } from "@/lib/home/country-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { GETTING_PAID_WORDS, type GettingPaidWords } from "@/lib/home/getting-paid-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LIST_WORDS, type ListWords } from "@/lib/home/list-words";
import { isRefusal, type Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { ABROAD_SAID, countryNameIn, hostCountryName, inSentence, SIX_HOST_COUNTRIES } from "./countries";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { COUNTRY_TERMS } from "./country-terms";

/** How hosts are paid in a country: "connect", we charge the customer and send her share; "host", the card is charged in her name (the six countries of plans/78). */
type Way = "connect" | "host";
/** A move seen from both ends: the country she left, and how hosts are paid there and where she is now. */
export type Across = { from: string; fromWay: Way; toWay: Way };

/**
 * Which of the four sentences says that a move's switch is made. Between two countries paid our way (or without
 * `across`) the sentence of plans/83, part 2. In every other move what she earned before the switch stays where
 * it was, with the account she left (part 3 of that plan).
 */
export function switchedKey(across?: { fromWay: Way; toWay: Way }): "switched" | "switchedToOwnName" | "switchedFromOwnName" | "switchedBetweenOwnNames" {
  if (!across || (across.fromWay === "connect" && across.toWay === "connect")) return "switched";
  if (across.toWay === "host") return across.fromWay === "host" ? "switchedBetweenOwnNames" : "switchedToOwnName";
  return "switchedFromOwnName";
}

/** A country in running words: "the United Kingdom" in English, the country's name as it is in another language. */
const running = (code: string, inside: Language): string => (inside === ENGLISH ? inSentence(hostCountryName(code)) : countryNameIn(code, inside));

/**
 * Several things of which one is meant, in a row: "Australia, Gibraltar, Hong Kong, Japan, New Zealand or
 * Singapore". The last two by `orLast`; the ones before as every list joins them (`start`, `middle`).
 */
function orSaid(orLast: CountryChangeWords["orLast"], lists: Pick<ListWords, "start" | "middle">, items: readonly string[], language: string): string {
  if (items.length < 2) return items[0] ?? "";
  let rest = say(orLast, { first: items[items.length - 2], last: items[items.length - 1] }, language);
  for (let at = items.length - 3; at >= 1; at--) rest = say(lists.middle, { first: items[at], rest }, language);
  return items.length === 2 ? rest : say(lists.start, { first: items[0], rest }, language);
}

export function countryLines(said: CountryChangeWords, terms: typeof COUNTRY_TERMS, refusals: typeof COUNTRY_REFUSALS, paid: GettingPaidWords, lists: ListWords, language: Language) {
  /** The six countries of plans/78 in a row, for a sentence in `inside`: joined by that language's own sentences, in English by ours. */
  const six = (inside: Language): string => {
    const names = SIX_HOST_COUNTRIES.map((country) => countryNameIn(country.code, inside));
    return inside === ENGLISH ? orSaid(COUNTRY_CHANGE_WORDS.orLast, LIST_WORDS, names, inside) : orSaid(said.orLast, lists, names, inside);
  };
  const payoutsFirstRefused = (): string =>
    // (Until plans/189 the sentence named the six countries; now every country abroad is paid in the host's own name.
    // The words for that exist in English only so far, so the sentence is said whole in English until it is translated anew.)
    say(COUNTRY_REFUSALS.payoutsFirst, { app: APP_NAME, countries: ABROAD_SAID }, ENGLISH);
  return {
    language,
    /** Those six in a row, for a sentence of another area that names them (her project's, which only the website says: plans/171, piece 4k). */
    six,
    /** The sentences with nothing to put in, as they are. */
    said,
    terms,
    refusals,
    /** Under the form for a wrong pick: why she can change it at once. */
    changeHint: say(terms.changeHint, { app: APP_NAME }, language),
    /** What she is told after a change at once. `hadAccount`: she had started payout setup. */
    changed: (country: string, hadAccount: boolean, where: "website" | "app" = "website"): string => {
      const key = hadAccount ? (where === "app" ? "changedSetUpApp" : "changedSetUp") : "changed";
      return say(said[key], { country: running(country, sentenceLanguage(said[key], COUNTRY_CHANGE_WORDS[key], language)) }, language);
    },
    /** For a host with no payout account for whom we hold earnings: the six only after payout setup where she is. */
    // (As the refusal above: whole in English, with "a country other than the United States or Hungary", until it is translated anew.)
    payoutsFirst: say(COUNTRY_CHANGE_WORDS.payoutsFirst, { app: APP_NAME, countries: ABROAD_SAID }, ENGLISH),
    /** While a move is under way. */
    underWay: (from: string, to: string): string => {
      const inside = sentenceLanguage(said.underWay, COUNTRY_CHANGE_WORDS.underWay, language);
      return say(said.underWay, { to: running(to, inside), from: countryNameIn(from, inside) }, language);
    },
    /** What she reads on her page when the switch is made. */
    switched: (to: string, across?: Across): string => {
      const key = switchedKey(across);
      const inside = sentenceLanguage(said[key], COUNTRY_CHANGE_WORDS[key], language);
      return say(said[key], { country: running(to, inside), from: across ? countryNameIn(across.from, inside) : "", app: APP_NAME }, language);
    },
    /** Under "Getting paid", for each earlier payout account that is kept open. */
    earlier: (country: string): string => say(paid.earlier, { country: countryNameIn(country, sentenceLanguage(paid.earlier, GETTING_PAID_WORDS.earlier, language)) }, language),
    /** The page Stripe sends someone back to who set payouts up from an app. */
    back: say(paid.back, { app: APP_NAME }, language),
    /**
     * A refusal of this area whose blank is a country, said for this reader: the country is written again, in the
     * language of the sentence it stands in. Null for every other refusal, which `refusalSaid` says as it is.
     */
    refused: (error: Refusal): string | null => {
      if (isRefusal(error, COUNTRY_REFUSALS.payoutsFirst)) return payoutsFirstRefused();
      const to = error.values.to;
      if (isRefusal(error, COUNTRY_REFUSALS.moveAlready) && typeof to === "string")
        return say(refusals.moveAlready, { country: running(to, sentenceLanguage(refusals.moveAlready, COUNTRY_REFUSALS.moveAlready, language)) }, language);
      return null;
    },
  };
}

export type CountrySaid = ReturnType<typeof countryLines>;
