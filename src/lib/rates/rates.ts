/**
 * The day's list of rates for the rough "about" figure (plans/182-a-hosts-own-currency.md, part 13): fetched once
 * a day by the helper (worker/closer.ts) from the European Central Bank's file of euro reference rates, kept in
 * `exchange_rates`, one row a day, and read from there. The plain rules are in rules.ts.
 *
 * The figure is only shown and never stops anything (rules 7 and 8): when the bank cannot be reached or its file
 * is refused, nothing is written, the last list stays, and after seven days the price stands alone.
 */
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { standInOf } from "@/lib/calendar/outside";
import { BELIEVED_FOR_DAYS, daysOld, parseDayRates, type DayRates } from "./rules";

/** The bank's daily file: units of each money for one euro, published on working days at about 16:00 Central European Time. */
const BANK_FILE = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
/** How long the one request may take, waiting for the answer and reading it. */
const TIME_LIMIT_MS = 8_000;
/** A rate that differs from the last list's by more than a quarter is not believed: a wrong file must never become a figure beside a price. */
const MOST_MOVED = 0.25;

/**
 * Where the file is asked for. ONLY FOR A CHECK SCRIPT: `RATES_STAND_IN` names a small server on this computer
 * that stands in for the bank, taken only for a database made for checking (`standInOf`). Null when it is set to
 * anything else: then nothing is asked at all.
 */
function fileAddress(): string | null {
  const standIn = standInOf(process.env.RATES_STAND_IN);
  return standIn === "none" ? BANK_FILE : standIn === null ? null : `${standIn}${new URL(BANK_FILE).pathname}`;
}

/** The bank's file is about 2,000 bytes. An answer longer than this is not read to its end. */
const LONGEST_ANSWER_BYTES = 200_000;

/** An answer's text, read piece by piece and given up (null) once it is longer than `most` bytes. */
async function textUpTo(answer: Response, most: number): Promise<string | null> {
  if (!answer.body) return null;
  const reader = answer.body.getReader();
  const pieces: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    pieces.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(pieces));
}

/** One request for the file, shaped like `send` in src/lib/calendar/outside.ts: its text, or null when there was none. Never throws, follows no redirect, and is not tried again here. It says nothing about us but a plain name. */
async function ask(url: string): Promise<string | null> {
  try {
    const answer = await fetch(url, { headers: { accept: "application/xml, text/xml", "user-agent": "daily-rates-reader" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT_MS) });
    return answer.status === 200 ? await textUpTo(answer, LONGEST_ANSWER_BYTES) : null;
  } catch {
    return null;
  }
}

/** The newest list that is kept, or null when there is none yet. Code inside a database step of its own passes that step as the reader. */
export async function newestRates(reader: Pick<typeof db, "select"> = db): Promise<DayRates | null> {
  const [row] = await reader.select({ day: schema.exchangeRates.day, rates: schema.exchangeRates.rates }).from(schema.exchangeRates).orderBy(desc(schema.exchangeRates.day)).limit(1);
  return row ?? null;
}

/**
 * Has any money both lists name moved by more than a quarter? Asked only of a last list that is itself still
 * believed (seven days): an older one is no measure, and comparing with it for ever would refuse every later
 * file once one money had really moved that far while nothing was fetched.
 */
function movedTooFar(found: DayRates, last: DayRates, now: Date): boolean {
  const age = daysOld(last.day, now);
  if (age === null || age > BELIEVED_FOR_DAYS) return false;
  return Object.entries(found.rates).some(([money, rate]) => {
    const before = Object.hasOwn(last.rates, money) ? last.rates[money] : null;
    return typeof before === "number" && before > 0 && Math.abs(rate / before - 1) > MOST_MOVED;
  });
}

export type FetchDone = "stored" | "known" | "refused" | "unreachable";

/** One plain line in the helper's log for what a round came to. Nothing the bank wrote is logged but the day. */
function done(result: FetchDone, line: string): FetchDone {
  console.log(`[rates] ${line}`);
  return result;
}

/**
 * The daily round: asks the bank for its file once and keeps the day's list. Safe to run twice, and the helper
 * does run it each time it starts: a day that is kept already is written no second time.
 *
 * "unreachable": no answer, or no file in it; the helper tries again in ten minutes. "refused": the file is not
 * the one we know, names a day that has not come, or has a rate too far from the last list's. "known": that day
 * (or a later one) is kept already, as on every weekend. "stored": a new row.
 *
 * Only the request never throws. A fault of the database is the caller's to catch, as with every other round.
 */
export async function fetchDayRates(now: Date): Promise<FetchDone> {
  const address = fileAddress();
  const file = address ? await ask(address) : null;
  if (file === null) return done("unreachable", "the bank's file could not be fetched; the last list stays");
  const found = parseDayRates(file);
  if (!found) return done("refused", "the bank's file did not read as a day's list of rates; the last list stays");
  const age = daysOld(found.day, now);
  if (age === null || age < 0) return done("refused", `the bank's file names a day that has not come, ${found.day}; the last list stays`);
  const last = await newestRates();
  if (last && found.day <= last.day) return done("known", `the list of ${found.day} is the newest there is; ${last.day} is kept already`);
  if (last && movedTooFar(found, last, now)) return done("refused", `a rate of ${found.day} differs from that of ${last.day} by more than a quarter; the last list stays`);
  // Two helpers at the same moment: the second one's row is not written, and it says "known".
  const written = await db.insert(schema.exchangeRates).values({ day: found.day, rates: found.rates, source: "ecb", fetchedAt: now }).onConflictDoNothing().returning({ day: schema.exchangeRates.day });
  return written.length > 0 ? done("stored", `the list of ${found.day} is kept`) : done("known", `the list of ${found.day} is kept already`);
}
