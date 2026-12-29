/**
 * The rules for adding time during a call, as plain logic: when the customer
 * may ask, until when the host may accept, how many minutes fit, and what they
 * cost. No database, no Stripe, so they can be tested directly.
 */
import { AFTER_CALL_MINUTES, MAX_LENGTH_MINUTES } from "@/lib/booking/rules";
import { Refusal } from "@/lib/home/refusal";
import { bookedTotalCents, minChargeOf } from "@/lib/payments/pricing";
import { MORE_TIME_REFUSALS } from "./refusal-words";

/** The customer can ask from this long before the end. (The founder's: 2 minutes since 28 November 2026, 1 minute 30 before.) */
export const ASK_OPENS_SECONDS = 120;
/** Asking stops this long before the end: the bank needs a moment to hold the money. */
export const ASK_CLOSES_SECONDS = 15;
/** The host can accept until this long before the end. */
export const ACCEPT_CLOSES_SECONDS = 5;
/**
 * Both people see the big countdown for this long before the end. Until then the clock is out of sight during the
 * call (plans/114-clock-out-of-sight.md). (The founder's: 2 minutes since 11 December 2026, 1 minute before.)
 */
export const COUNTDOWN_SECONDS = 120;
/** While this close to the end, the call screen asks the server for news every couple of seconds. (Half a minute before asking opens, so the choices are there on time.) */
export const WATCH_SECONDS = 150;

/** The quick choices, in minutes. */
export const EXTENSION_CHOICES_MINUTES = [5, 10, 15] as const;
export const MIN_EXTENSION_MINUTES = 5;
/** The most that can be asked for in one request. A call can be extended again later. */
export const MAX_EXTENSION_MINUTES = 60;
/** The most requests one call can have, answered or not, so a card is never tried again and again. */
export const MAX_REQUESTS_PER_CALL = 5;
/** With added time a call is never longer than this in all: the longest call that can be booked. */
export const MAX_CALL_MINUTES = MAX_LENGTH_MINUTES;

export type ExtensionStatus = "open" | "accepted" | "declined" | "ran_out" | "failed";

const MINUTE = 60_000;

export type AskWindow = "too_early" | "open" | "too_late";

/** Whether the customer can ask for more time at this moment. */
export function askWindow(input: { now: Date; endsAt: Date }): AskWindow {
  const left = input.endsAt.getTime() - input.now.getTime();
  if (left > ASK_OPENS_SECONDS * 1000) return "too_early";
  if (left <= ASK_CLOSES_SECONDS * 1000) return "too_late";
  return "open";
}

/** Whether the host can still accept at this moment. */
export function canStillAccept(input: { now: Date; endsAt: Date }): boolean {
  return input.endsAt.getTime() - input.now.getTime() > ACCEPT_CLOSES_SECONDS * 1000;
}

/**
 * The most whole minutes that can be added to a call that ends at `endsAt`.
 * The host needs their break after the new end before their next thing starts;
 * the customer only needs the new end to come before their next thing.
 * Null means "nothing coming up". Never more than the most one request may ask for,
 * and never more than is left until the call is 6 hours long in all.
 */
export function minutesThatFit(input: { startsAt: Date; endsAt: Date; breakMinutes: number; hostNextAt: Date | null; customerNextAt: Date | null }): number {
  const end = input.endsAt.getTime();
  const untilLongest = Math.floor((input.startsAt.getTime() + MAX_CALL_MINUTES * MINUTE - end) / MINUTE);
  const forHost = input.hostNextAt ? Math.floor((input.hostNextAt.getTime() - end) / MINUTE) - input.breakMinutes : MAX_EXTENSION_MINUTES;
  // The customer keeps the time that is free after every call before whatever they have next.
  const forCustomer = input.customerNextAt ? Math.floor((input.customerNextAt.getTime() - end) / MINUTE) - AFTER_CALL_MINUTES : MAX_EXTENSION_MINUTES;
  return Math.max(0, Math.min(MAX_EXTENSION_MINUTES, untilLongest, forHost, forCustomer));
}

/** The quick choices that fit. */
export function choicesThatFit(fits: number): number[] {
  return EXTENSION_CHOICES_MINUTES.filter((minutes) => minutes <= fits);
}

/**
 * What is wrong with a number of minutes the customer asked for, as a refusal that knows its sentence (the area
 * "more-time-refusals", ./refusal-words.ts): its message is the sentence in English, and whoever shows it says it
 * in the reader's language (plans/171, piece 2m). Null when the number is fine.
 */
export function minutesProblem(minutes: number, fits: number): Refusal | null {
  if (!Number.isInteger(minutes)) return new Refusal(MORE_TIME_REFUSALS.wholeNumber);
  if (fits < MIN_EXTENSION_MINUTES) return new Refusal(MORE_TIME_REFUSALS.noRoom);
  if (minutes < MIN_EXTENSION_MINUTES) return new Refusal(MORE_TIME_REFUSALS.least, { least: MIN_EXTENSION_MINUTES });
  if (minutes > fits) return new Refusal(MORE_TIME_REFUSALS.upTo, { fits });
  return null;
}

/** The price of the extra minutes, at the call's own price per 15 minutes. Zero for a free call. */
export function extensionPriceCents(pricePer15Cents: number, minutes: number): number {
  return bookedTotalCents(pricePer15Cents, minutes * 60);
}

/**
 * Minutes that would cost less by card than the smallest charge a card allows (50 cents): they cannot be asked for
 * by card, because the bank would refuse to hold the money. Only at a price under $1.50 per 15 minutes, where 5
 * minutes cost less than that. (A free call's minutes cost nothing and can be asked for.)
 */
export function tooSmallForCard(pricePer15Cents: number, minutes: number, currency?: string | null): boolean {
  const cents = extensionPriceCents(pricePer15Cents, minutes);
  return cents > 0 && cents < minChargeOf(currency);
}

/**
 * What a call screen says it showed for a request on a member's call, as it came in the request:
 * `{ paidFrom: "membership" }`, or `{ paidFrom: "card", priceCents }`. Anything else is read as
 * nothing shown. One reading for the website's address and the phone app's, so neither can take
 * for "shown" what the other would not.
 */
export function readShown(sent: unknown): { paidFrom: "membership" } | { paidFrom: "card"; priceCents: number } | undefined {
  if (sent === null || typeof sent !== "object") return undefined;
  const { paidFrom, priceCents } = sent as { paidFrom?: unknown; priceCents?: unknown };
  if (paidFrom === "membership") return { paidFrom: "membership" };
  // Anything but a number is no price at all (never converted: a made-up value could make the conversion itself fail).
  if (paidFrom === "card") return { paidFrom: "card", priceCents: typeof priceCents === "number" ? priceCents : Number.NaN };
  return undefined;
}
