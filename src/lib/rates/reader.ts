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

/** How long a page waits for the list of rates. The figure is an extra: past this, the price stands alone. */
const WAIT_MS = 1_500;

/**
 * The writer for the reader of one page or one answer of the app's door. Never throws, and never holds the page
 * up for longer than `WAIT_MS`. `open`: the plan's switch, where the caller has read the switches already (the
 * app's door has); otherwise it is read here.
 */
export async function roughFigureFor(reader: { timeZone: string | null; headers: { get(name: string): string | null } }, now: Date = new Date(), open?: boolean): Promise<RoughFigure> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const to = moneyOfReader(reader);
    if (!to || open === false) return NONE;
    const looked = (async () => ((open ?? (await roughFigureOn())) ? figureFrom(to, await newestRates(), now) : NONE))();
    // (A look that fails after the wait is over must not become an unhandled fault.)
    looked.catch(() => undefined);
    return await Promise.race([looked, new Promise<RoughFigure>((resolve) => (timer = setTimeout(() => resolve(NONE), WAIT_MS)))]);
  } catch {
    return NONE;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
