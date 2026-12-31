/**
 * The line under a host's price field that says what she gets of the price she typed, and why: "If a 1-hour call
 * costs €80.00, you get €77.95: Creator Blvd's fee for hosting is 2% (€1.60) and Stripe's payment processing fee is
 * 1.5% plus €0.25 (€1.45)."
 *
 * She types her price per hour, and the line is worked out for a call of one hour at the price as it is taken
 * (plans/194, part 2; the founder, 30 December 2026: ./hourly-price.ts).
 *
 * The founder, 29 December 2026: "we use 20 because that was what the person typed. so this whole description
 * shouldn't even appear if nothing was in the money amount box", and each cut "{add actual money amount here}". So
 * the line follows the field while she types, and that happens on her device: the server hands the sentence with
 * four blanks left ({price}, {share}, {hostingFee}, {stripeFee}) and the numbers of her country's fee, and this
 * file fills them in.
 *
 * The arithmetic is the server's, to the cent (payments/pricing.ts `splitCharge`, payments/fee-parts.ts `feeParts`):
 * a test holds the two together. What a call is really charged is always worked out by the server.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { hourTaken, quarterOf } from "./hourly-price";
import { moneyText } from "./money";

/**
 * The price for 15 minutes that a typed price per hour is saved as (a quarter of it, home/hourly-price.ts), or null
 * for what `typedPriceCents` reads as no price: what the price of a call of some length is counted from while she
 * types (plans/198-call-lengths-on-my-price.md).
 */
export const typedPer15Cents = (typed: string): number | null => {
  const cents = typedPriceCents(typed);
  return cents === null ? null : quarterOf(cents);
};

/** What the server hands a form for one country. `percentBps`: the whole fee's percentage, hosting and the payment company together; `hostingBps`: the hosting part of it. */
export type FeeLine = { text: string; percentBps: number; fixedCents: number; hostingBps: number; currency: string };

/** What stands in a price field as an amount in cents: null for an empty field, or for what is no amount above zero. */
export function typedPriceCents(typed: string): number | null {
  // As the server reads a price (profiles/hosting-steps.ts, `priceCents`): up to seven digits and at most two after
  // the point, and a comma before one or two last digits is the point of a phone with no dot key ("7,50"). So no
  // line is shown for a number the server would refuse ("19.999", "1,000"), and none is rounded into another price.
  // (A point with nothing after it yet, "20.", is read as 20: she is still typing.)
  const text = typed.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents > 0 ? cents : null;
}

const halfUp = (numerator: number, denominator: number): number => Math.floor((2 * numerator + denominator) / (2 * denominator));
const put = (text: string, blank: string, value: string): string => text.split(blank).join(value);

/** The line for one price, given in cents. */
export function feeLineAt(line: FeeLine, priceCents: number): string {
  const fee = Math.min(priceCents, halfUp(priceCents * line.percentBps, 10_000) + line.fixedCents);
  const hosting = Math.min(fee, halfUp(priceCents * Math.min(line.hostingBps, Math.max(0, line.percentBps)), 10_000));
  const money = (cents: number) => moneyText(cents, line.currency);
  return put(put(put(put(line.text, "{price}", money(priceCents)), "{share}", money(priceCents - fee)), "{hostingFee}", money(hosting)), "{stripeFee}", money(fee - hosting));
}

/**
 * The line for what stands in the field, her price per hour: for a 1-hour call at that price as it is taken. Null
 * while nothing that is a price stands there, or the country has no line.
 */
export function feeLineTyped(line: FeeLine | null | undefined, typed: string): string | null {
  const cents = typedPriceCents(typed);
  const taken = cents === null ? 0 : hourTaken(cents);
  return line && taken > 0 ? feeLineAt(line, taken) : null;
}
