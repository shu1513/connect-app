/**
 * The rough "about" figure, the plain part (plans/182-a-hosts-own-currency.md, part 13): whose money a reader's is,
 * and the writer of the figure from one list of rates. No database here; `reader.ts` asks it.
 */
import { roughMoneyText } from "@/lib/home/money";
import { countryOfZone, networkCountry } from "@/lib/profiles/country-guess";
import { readerCurrency } from "./reader-currency";
import { aboutIn, type DayRates } from "./rules";

/** The figure for an amount in one money, as it stands between the brackets ("US$52"), or null for no figure. */
export type RoughFigure = (cents: number, currency: string | null | undefined) => string | null;

export const NONE: RoughFigure = () => null;

/** The writer for a reader whose money is `to`, from one list of rates. */
export function figureFrom(to: string | null, list: DayRates | null, now: Date): RoughFigure {
  if (!to || !list) return NONE;
  return (cents, currency) => {
    // (The writer is called while a page is drawn: whatever is wrong with a list, the answer is "no figure", never a fault.)
    try {
      // (Decision 13: where the list has no rate for the reader's own money, the figure is in US dollars.)
      const into = typeof list.rates?.[to] === "number" ? to : "usd";
      const about = aboutIn({ cents, currency: currency ?? "usd" }, into, list, now);
      return about ? roughMoneyText(about.whole, about.currency) : null;
    } catch {
      return null;
    }
  };
}

/** The money of the reader of a request: by the time zone they saved, then by the network. Null when neither says a country. */
export function moneyOfReader(reader: { timeZone: string | null; headers: { get(name: string): string | null } }): string | null {
  return readerCurrency(countryOfZone(reader.timeZone) ?? networkCountry(reader.headers));
}
