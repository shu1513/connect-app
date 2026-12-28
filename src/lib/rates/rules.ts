/**
 * The plain rules of the rough "about" figure (plans/182-a-hosts-own-currency.md, part 13): how the European
 * Central Bank's daily file is read, and how a price becomes a rounded figure in the reader's own money, as in
 * "A$80.00 for 30 minutes (about US$52)".
 *
 * The figure is only shown. It is never charged and never in the books (rule 7), and it never stops anything
 * (rule 8): whenever something is missing or doubtful, the answer here is null and the price stands alone.
 *
 * Nothing in this file asks the database or the network.
 */
import { placesOf } from "@/lib/home/money";

/** One day's list: the day the bank's file names ("2026-12-24"), and each money's units for ONE euro, "eur": 1 among them. */
export type DayRates = { day: string; rates: Record<string, number> };

/** A list is believed for this many days after the day it names (rule 8: "a rate older than a week"). The bank publishes nothing on weekends and holidays, so a list is often some days old. */
export const BELIEVED_FOR_DAYS = 7;

/** The bank's file names about 29 moneys. With fewer than this it is not the file we know, and it is refused. */
const FEWEST_MONEYS = 20;
/** The real file has about 1,500 letters. Anything far longer is not it, and is not even looked through. */
const LONGEST_FILE = 100_000;
/** The US dollars for one euro that a file may name and still be believed. */
const USD_AT_LEAST = 0.5;
const USD_AT_MOST = 2;
const DAY_MS = 24 * 3_600_000;

/** The start of a day written "2026-12-24", counted in UTC, or null when that is no day of the calendar ("2026-02-30"). */
function startOf(day: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const at = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(at) && new Date(at).toISOString().slice(0, 10) === day ? at : null;
}

/**
 * How many days of the calendar (in UTC) lie between the day a list names and `now`: 0 on that day itself, 7 a
 * week later, below 0 for a day that has not come. Null when the day or `now` is no real moment.
 */
export function daysOld(day: string | Date, now: Date): number | null {
  const written = typeof day === "string" ? day : Number.isFinite(day.getTime()) ? day.toISOString().slice(0, 10) : "";
  const start = startOf(written);
  const today = Math.floor(now.getTime() / DAY_MS);
  return start === null || !Number.isFinite(today) ? null : today - start / DAY_MS;
}

/**
 * The bank's daily file as one day's list, or null when it is not the file we know. The file is flat, so it is
 * read with two patterns and no XML library: one line names the day (`<Cube time='2026-12-24'>`), and one line
 * for each money gives its units for one euro (`<Cube currency='USD' rate='1.0695'/>`). The euro itself has no
 * line; it is added as 1.
 *
 * Refused, so that a wrong file is never half believed: no day or more than one, a day that is not on the
 * calendar, a money's line that does not read as three capital letters and a plain number, a rate that is nothing,
 * a money named twice, fewer than 20 moneys, or no US dollar.
 */
export function parseDayRates(file: string): DayRates | null {
  if (typeof file !== "string" || file.length > LONGEST_FILE) return null;
  // The whole file, and nothing hidden in it: a file cut short has no closing line, and the bank's file has no
  // comment, no declaration of its own and no marked section, in which a line could stand that is not meant.
  if (!/<\/gesmes:Envelope>\s*$/.test(file) || /<!--|<!DOCTYPE|<!ENTITY|<!\[CDATA\[/i.test(file)) return null;
  const days = [...file.matchAll(/<Cube\s+time=(['"])(\d{4}-\d{2}-\d{2})\1\s*>/g)];
  if (days.length !== 1 || startOf(days[0][2]) === null) return null;
  // Every line that starts like a money's line must read as one: a line we cannot read refuses the whole file.
  const lines = file.match(/<Cube\s+currency=/g)?.length ?? 0;
  const rates = new Map<string, number>([["eur", 1]]);
  for (const [, , code, , written] of file.matchAll(/<Cube\s+currency=(['"])([A-Z]{3})\1\s+rate=(['"])(\d+(?:\.\d+)?)\3\s*\/>/g)) {
    const rate = Number(written);
    const money = code.toLowerCase();
    if (!Number.isFinite(rate) || rate <= 0 || rates.has(money)) return null;
    rates.set(money, rate);
  }
  const read = rates.size - 1;
  if (read !== lines || read < FEWEST_MONEYS || !rates.has("usd")) return null;
  // A measure that needs no earlier list (the first day, or after a long gap): one euro has been between 0.82
  // and 1.60 US dollars since it began. A decimal point in the wrong place is far outside this.
  const dollars = rates.get("usd") ?? 0;
  if (dollars < USD_AT_LEAST || dollars > USD_AT_MOST) return null;
  return { day: days[0][2], rates: Object.fromEntries(rates) };
}

/** A money's rate from a list: a real number above nothing, or null. Only the list's own entries count. */
function rateOf(rates: Record<string, number>, money: string): number | null {
  // (A row whose rates are no list at all, the JSON word "null", must give no figure and never an error on a page.)
  const rate = rates != null && Object.hasOwn(rates, money) ? rates[money] : null;
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : null;
}

/**
 * The rough figure: `amount` (in the smallest unit of its money: cents, whole yen) as whole units of the money
 * `to`, rounded to the nearest. 8000 Australian cents are about 52 US dollars.
 *
 * Null, so that the price stands alone: the two moneys are the same, there is no list, either money has no rate
 * on it, the list names a day more than seven days before `now`, or the amount is nothing or less. An amount
 * above nothing is never "about 0": the smallest figure is 1.
 *
 * `placesOf` says how many of the amount's smallest units make one whole unit, so that 8,098 yen are 8,098 units
 * and 5,000 forint cents are 50. The answer is in whole units already, so it needs no such step.
 */
export function aboutIn(amount: { cents: number; currency: string }, to: string, list: { day: string | Date; rates: Record<string, number> } | null, now: Date): { whole: number; currency: string } | null {
  const from = amount.currency.toLowerCase();
  const into = to.toLowerCase();
  if (!list || from === into || !(amount.cents > 0)) return null;
  const age = daysOld(list.day, now);
  // (Nor a list of a day that has not come: only a helper with a wrong clock could have written one.)
  if (age === null || age < 0 || age > BELIEVED_FOR_DAYS) return null;
  const fromRate = rateOf(list.rates, from);
  const intoRate = rateOf(list.rates, into);
  if (fromRate === null || intoRate === null) return null;
  // Both rates are units for one euro: the amount in euros first, then in the reader's money.
  const whole = Math.round((amount.cents / 10 ** placesOf(from) / fromRate) * intoRate);
  return Number.isFinite(whole) ? { whole: Math.max(1, whole), currency: into } : null;
}
