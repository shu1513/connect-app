/**
 * The rough "about" figure for one reader (plans/182-a-hosts-own-currency.md, part 13): "A$80.00 for 30 minutes
 * (about US$52)". A page asks once for its reader and gets a writer back; the writer gives the figure for an
 * amount, or nothing. Nothing is the answer whenever anything is missing (rule 8: the figure never stops a
 * booking): the plan's switch is closed, the reader's country is not known, the list of rates is missing or older
 * than seven days, the two moneys are the same, or the database cannot be read.
 *
 * Whose money: the country of the time zone the reader saved, then the country the network names (the guess the
 * host form already makes, `profiles/country-guess.ts`; no location permission).
 */
import { figureFrom, moneyOfReader, NONE, type RoughFigure } from "./figure";
import { newestRates } from "./rates";
import { roughFigureOn } from "./switch";

export type { RoughFigure };

/** The writer for the reader of one page or one answer of the app's door. Never throws. */
export async function roughFigureFor(reader: { timeZone: string | null; headers: { get(name: string): string | null } }, now: Date = new Date()): Promise<RoughFigure> {
  try {
    const to = moneyOfReader(reader);
    if (!to || !(await roughFigureOn())) return NONE;
    return figureFrom(to, await newestRates(), now);
  } catch {
    return NONE;
  }
}
