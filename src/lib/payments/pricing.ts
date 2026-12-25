/**
 * The pricing rule: how much the customer pays, and how that is split between
 * the host and us.
 *
 * This file knows nothing about Stripe or the database. It takes plain numbers
 * in and gives plain numbers out, so it can be tested exhaustively.
 *
 * All money is in whole cents. All time is in whole seconds.
 */
import { moneyText } from "@/lib/format";
import { Refusal } from "@/lib/home/refusal";
import { HOST_PROFILE_REFUSALS } from "@/lib/profiles/host-profile-refusals";

/** The fee settings a call is created with. Fixed for the life of that call. */
export type FeeTerms = {
  /** Our percentage of the charge, in hundredths of a percent. 490 = 4.9%. */
  percentBps: number;
  /** A fixed amount per paid call, in cents. Covers Stripe's fixed card charge. */
  fixedCents: number;
  /** Extra percentage when the card is from outside the United States. 150 = 1.5%. */
  foreignCardBps: number;
};

export const DEFAULT_FEE_TERMS: FeeTerms = { percentBps: 490, fixedCents: 30, foreignCardBps: 150 };

/** Stripe will not charge less than this in US dollars. */
export const MIN_CHARGE_CENTS = 50;
/**
 * The lowest price a host may set, and the lowest member price: $1.00 while the app is being tried out (the
 * founder's decision of 11 December 2026; $5.00 before). The pages, the phone apps and the database's rule for a
 * member price all follow this one number. (A call with a price of zero, from before 19 November 2026 or made by
 * a check script, is a free call.)
 *
 * Below $1.50 a stretch of 5 minutes costs less than Stripe's smallest charge: such a call cannot be booked
 * (src/lib/booking/bookings.ts) and such minutes cannot be added by card (src/lib/extend/rules.ts).
 */
export const MIN_PRICE_PER_15_CENTS = 100;

/** The highest price every host may set: $1,000 per 15 minutes. */
export const MAX_PRICE_PER_15_CENTS = 100_000;
/**
 * The highest top price the founder can give one host: $2,500 per 15 minutes (the founder's
 * decision of 20 November 2026, plans/48). Connect carries the loss of a lost bank dispute and
 * holds the whole booked price on the customer's card, so this is kept low: the longest call
 * (6 hours) then costs $60,000. The database refuses a higher one too.
 */
export const HIGHEST_TOP_PRICE_PER_15_CENTS = 250_000;
/** Stripe takes at most this much in one payment in US dollars: $999,999.99. */
export const STRIPE_MAX_CHARGE_CENTS = 99_999_999;

/**
 * Checks the price a host sets for their calls. Every host charges at least the minimum: a host
 * cannot set a price of zero (the founder's decision of 19 November 2026, plans/40; until then zero
 * meant "free calls"). Calls that already exist keep the price they were made with.
 *
 * And no host charges more than her top price: $1,000 for everyone, or the higher one the founder
 * gave this one host (plans/48). The caller passes that host's top price; without one it is everyone's.
 *
 * What is wrong comes back as a refusal that knows its sentence (the area "host-profile-refusals", plans/171, piece
 * 3d), so that whoever shows it can say it in the reader's language; its message is the English it always was.
 */
export function hostPriceProblem(pricePer15Cents: number, topPricePer15Cents: number = MAX_PRICE_PER_15_CENTS): Refusal | null {
  if (!Number.isInteger(pricePer15Cents) || pricePer15Cents < 0) return new Refusal(HOST_PROFILE_REFUSALS.priceWhole);
  if (pricePer15Cents < MIN_PRICE_PER_15_CENTS) return new Refusal(HOST_PROFILE_REFUSALS.priceAtLeast, { amount: moneyText(MIN_PRICE_PER_15_CENTS) });
  if (pricePer15Cents > topPricePer15Cents) return new Refusal(HOST_PROFILE_REFUSALS.priceUpTo, { amount: moneyText(topPricePer15Cents) });
  return null;
}

/** The highest price this host may set: her own top price when the founder gave her one, otherwise everyone's. */
export function topPriceOf(host: { topPricePer15Cents: number | null } | null | undefined): number {
  return host?.topPricePer15Cents ?? MAX_PRICE_PER_15_CENTS;
}

/** What is wrong with a top price the founder types for one host, in words for the founder, or null. (English for good: only the founder reads them.) */
export function topPriceProblem(topPricePer15Cents: number): string | null {
  if (!Number.isInteger(topPricePer15Cents)) return "Type the top price in dollars, for example 2000 or 1500.50.";
  if (topPricePer15Cents <= MAX_PRICE_PER_15_CENTS) {
    return `Every host can already charge up to ${moneyText(MAX_PRICE_PER_15_CENTS)} per 15 minutes, so a top price of a host's own must be more than that.`;
  }
  if (topPricePer15Cents > HIGHEST_TOP_PRICE_PER_15_CENTS) return `The highest top price a host can be given is ${moneyText(HIGHEST_TOP_PRICE_PER_15_CENTS)} per 15 minutes.`;
  return null;
}
/** Our charge for one collection of earnings by a host. Covers Stripe's payout charge. */
export const PAYOUT_FEE_CENTS = 25;

const QUARTER_HOUR_SECONDS = 900;

/** Divide two non-negative whole numbers, rounding halves up. */
function roundDiv(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

function assertWholeNonNegative(name: string, value: number) {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} must be a whole number, zero or more.`);
}

/** The most a call can ever cost: the price for its full booked length. */
export function bookedTotalCents(pricePer15Cents: number, bookedSeconds: number): number {
  assertWholeNonNegative("pricePer15Cents", pricePer15Cents);
  assertWholeNonNegative("bookedSeconds", bookedSeconds);
  return roundDiv(pricePer15Cents * bookedSeconds, QUARTER_HOUR_SECONDS);
}

/**
 * What the customer owes for a call that took place: the host's connected time
 * inside the booked window, at the call's price. Never more than the booked
 * total. Below Stripe's minimum, nothing is charged.
 */
export function attendanceChargeCents(input: {
  pricePer15Cents: number;
  bookedSeconds: number;
  /** The seconds that count by the call's rule: the host's time, or the time both were in. */
  countedSeconds: number;
}): number {
  assertWholeNonNegative("countedSeconds", input.countedSeconds);
  const booked = bookedTotalCents(input.pricePer15Cents, input.bookedSeconds);
  const billableSeconds = Math.min(input.countedSeconds, input.bookedSeconds);
  const charge = Math.min(booked, roundDiv(input.pricePer15Cents * billableSeconds, QUARTER_HOUR_SECONDS));
  return charge < MIN_CHARGE_CENTS ? 0 : charge;
}

/** The seconds a call is charged for, by the rule fixed on the call: the host's time (booked) or the time both were in (instant). */
export function countedSeconds(call: { billing: string }, totals: { hostSeconds: number; togetherSeconds: number }): number {
  return call.billing === "together" ? totals.togetherSeconds : totals.hostSeconds;
}

/**
 * The most the founder may charge on one payment after a review: the price of
 * the stretch of the call that payment pays for, and for a call ended with its
 * red button only the part of it before the stop.
 */
export function reviewChargeLimitCents(input: {
  pricePer15Cents: number;
  coversFrom: Date;
  coversUntil: Date;
  callEndsAt: Date;
  safetyEndedAt: Date | null;
}): number {
  const stoppedAt = input.safetyEndedAt && input.safetyEndedAt < input.callEndsAt ? input.safetyEndedAt : input.callEndsAt;
  const until = stoppedAt < input.coversUntil ? stoppedAt : input.coversUntil;
  return bookedTotalCents(input.pricePer15Cents, Math.max(0, Math.floor((until.getTime() - input.coversFrom.getTime()) / 1000)));
}

export type Split = { feeCents: number; hostShareCents: number };

/** Splits a charge into our fee and the host's share. The two always add up to the charge. */
export function splitCharge(chargeCents: number, terms: FeeTerms, foreignCard: boolean): Split {
  assertWholeNonNegative("chargeCents", chargeCents);
  if (chargeCents === 0) return { feeCents: 0, hostShareCents: 0 };
  // The percentages are added together first, so the fee is rounded once.
  const percentBps = terms.percentBps + (foreignCard ? terms.foreignCardBps : 0);
  const fee = roundDiv(chargeCents * percentBps, 10_000) + terms.fixedCents;
  const feeCents = Math.min(chargeCents, fee);
  return { feeCents, hostShareCents: chargeCents - feeCents };
}

/**
 * The split once some of the charge has been refunded. The host's share and
 * our fee shrink in the same proportion as the charge, and still add up
 * exactly to what the customer has paid.
 */
export function splitAfterRefunds(input: {
  chargeCents: number;
  refundedCents: number;
  originalHostShareCents: number;
}): Split {
  const { chargeCents, refundedCents, originalHostShareCents } = input;
  assertWholeNonNegative("chargeCents", chargeCents);
  assertWholeNonNegative("refundedCents", refundedCents);
  assertWholeNonNegative("originalHostShareCents", originalHostShareCents);
  if (refundedCents > chargeCents) throw new Error("A refund cannot be more than the charge.");
  if (originalHostShareCents > chargeCents) throw new Error("The host's share cannot be more than the charge.");
  const paidCents = chargeCents - refundedCents;
  if (paidCents === 0) return { feeCents: 0, hostShareCents: 0 };
  const hostShareCents = roundDiv(originalHostShareCents * paidCents, chargeCents);
  return { feeCents: paidCents - hostShareCents, hostShareCents };
}

/**
 * What a host who is paid in her own name is short of, in her own Stripe account, after a refund that failed at
 * the customer's bank. In cents of the charge.
 *
 * A refund given before she collected takes her part of the refunded money out of her own Stripe account at once
 * (plans/78; payments/host-side.ts). When the refund then fails at the customer's bank, Stripe gives the money to
 * Connect and does NOT put her part back, and it refuses every later refund of that charge. (Tried in Stripe's test
 * mode on 15 December 2026, with the card whose refunds fail.) The books say her share is whole; her account holds
 * less. What is missing there is the refund's amount, less the fee on it that the helper had already given back to
 * her account for this refund, which she keeps.
 *
 * `refundedCents` is what the payment counts as refunded WITHOUT the failed refund; `hostSideRefundedCents` is how
 * much refunded money her account was last set right for. Nothing for a payment in Connect's name, for a refund
 * given after she collected (Connect paid that one alone), or once her share has left for her bank (what she
 * collected too little is worked out at the collection instead).
 */
export function shortInOwnAccountCents(input: {
  madeInHostsName: boolean;
  shareSent: boolean;
  refundAfterCollection: boolean;
  refundCents: number;
  chargeCents: number;
  originalHostShareCents: number;
  refundedCents: number;
  hostSideRefundedCents: number;
}): number {
  if (!input.madeInHostsName || input.shareSent || input.refundAfterCollection || input.refundCents <= 0) return 0;
  const feeAt = (refundedCents: number) => splitAfterRefunds({ chargeCents: input.chargeCents, refundedCents: Math.min(input.chargeCents, refundedCents), originalHostShareCents: input.originalHostShareCents }).feeCents;
  // The fee that is right now, less the fee as it was when her account was last set right: what came back to her too much.
  const feeKept = Math.max(0, feeAt(input.refundedCents) - feeAt(Math.max(input.refundedCents, input.hostSideRefundedCents)));
  return Math.max(0, input.refundCents - feeKept);
}

/**
 * What one collection sends for each share in it. The 25-cent collection
 * charge is taken once, from the largest share, and is never more than that
 * share: it is never spread over several. Null when 25 cents or less is ready
 * in total, because then there is nothing worth collecting.
 *
 * `wholeIfSmall`, for a closed account (the Host Agreement, section 7.7): above 25 cents the usual
 * charge is taken (the founder's decision of 4 December 2026). 25 cents or less is sent whole, with
 * a charge of zero: nobody can sign in to a closed account and no new call adds to it, so such an
 * amount is not made to wait, and the wipe of a deleted account waits for every cent
 * (src/lib/profiles/wiping.ts). (A share of hers that is not ready yet is a later send of its own.)
 */
export function collectionAmounts(
  shares: Array<{ id: string; shareCents: number }>,
  options: { wholeIfSmall?: boolean } = {},
): Array<{ id: string; amountCents: number; payoutFeeCents: number }> | null {
  let total = 0;
  let largest: { id: string; shareCents: number } | undefined;
  for (const share of shares) {
    assertWholeNonNegative("shareCents", share.shareCents);
    total += share.shareCents;
    // (Of two shares of the same size, the one with the smaller id: the same share whatever order they come in, so
    // what a page says before a press is what the collection then does.)
    if (!largest || share.shareCents > largest.shareCents || (share.shareCents === largest.shareCents && share.id < largest.id)) largest = share;
  }
  if (options.wholeIfSmall && total <= PAYOUT_FEE_CENTS) return total > 0 ? shares.map((share) => ({ id: share.id, amountCents: share.shareCents, payoutFeeCents: 0 })) : null;
  if (!largest || total <= PAYOUT_FEE_CENTS) return null;
  const carrier = largest;
  return shares.map((share) => {
    const payoutFeeCents = share === carrier ? Math.min(PAYOUT_FEE_CENTS, share.shareCents) : 0;
    return { id: share.id, amountCents: share.shareCents - payoutFeeCents, payoutFeeCents };
  });
}
