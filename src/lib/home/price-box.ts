/**
 * What stands under a host's price field while she types (plans/194, part 2; the founder, 30 December 2026):
 *
 * - "$1.67 per minute": her hourly price divided by 60;
 * - "Taken as $100.00 per hour.", only when what she typed ($99.99) cannot be divided by four to the cent;
 * - or, in place of everything under the field, ONE red line when the price is too low or too high: "Your price
 *   must be at least $4.00 per hour." The label names no lowest price (the founder: "if it is below $4, we can just
 *   have a red warning").
 *
 * The server hands the four sentences with the blank {amount} and the limits; this file fills them in on her
 * device, and the server checks the price again when she saves (payments/pricing.ts, `hostPriceProblem`).
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { typedPriceCents } from "./fee-line";
import { hourTaken, minuteOf } from "./hourly-price";
import { moneyText } from "./money";

/** The four sentences, each with the blank {amount}. */
export type PriceBoxLines = { perMinute: string; takenAs: string; atLeast: string; upTo: string };

/** The lowest and the highest hourly price, in whole units of the money, as the field's own `min` and `max` say them. */
export type PriceBoxLimits = { min: number; max: number };

export type PriceBoxRead = { red: string | null; perMinute: string | null; takenAs: string | null };

const NOTHING: PriceBoxRead = { red: null, perMinute: null, takenAs: null };
const put = (text: string, value: string): string => text.split("{amount}").join(value);

/** A typed zero ("0", "0.00"): an amount, and too low. `typedPriceCents` reads it as nothing typed. */
const isZero = (typed: string): boolean => /^0+([.,]0{0,2})?$/.test(typed.trim());

export function priceBoxRead(lines: PriceBoxLines | null | undefined, typed: string, currency: string, limits?: PriceBoxLimits): PriceBoxRead {
  if (!lines) return NOTHING;
  const money = (cents: number) => moneyText(cents, currency);
  const cents = typedPriceCents(typed);
  if (cents === null) return limits && isZero(typed) ? { ...NOTHING, red: put(lines.atLeast, money(limits.min * 100)) } : NOTHING;
  const taken = hourTaken(cents);
  if (limits && taken < limits.min * 100) return { ...NOTHING, red: put(lines.atLeast, money(limits.min * 100)) };
  if (limits && taken > limits.max * 100) return { ...NOTHING, red: put(lines.upTo, money(limits.max * 100)) };
  return { red: null, perMinute: put(lines.perMinute, money(minuteOf(taken))), takenAs: taken === cents ? null : put(lines.takenAs, money(taken)) };
}
