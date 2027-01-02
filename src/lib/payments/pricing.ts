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
import { hourOf } from "@/lib/home/hourly-price";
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
export function hostPriceProblem(pricePer15Cents: number, topPricePer15Cents?: number, currency: PriceCurrency = "usd"): Refusal | null {
  const limits = priceLimitsOf(currency);
  if (!Number.isInteger(pricePer15Cents) || pricePer15Cents < 0) return new Refusal(HOST_PROFILE_REFUSALS.priceWhole);
  // (The two sentences name the limit per hour, as she types her price: plans/194, part 2.)
  if (pricePer15Cents < limits.minPricePer15Cents) return new Refusal(HOST_PROFILE_REFUSALS.priceAtLeast, { amount: moneyText(hourOf(limits.minPricePer15Cents), currency) });
  const top = topPricePer15Cents ?? limits.maxPricePer15Cents;
  if (pricePer15Cents > top) return new Refusal(HOST_PROFILE_REFUSALS.priceUpTo, { amount: moneyText(hourOf(top), currency) });
  return null;
}

/** The highest price this host may set, in the money of her price: her own top price when the founder gave her one, otherwise everyone's. */
export function topPriceOf(host: { topPricePer15Cents: number | null } | null | undefined, currency: PriceCurrency = "usd"): number {
  // (The limits are looked up first, so that a money a price cannot be in is refused for a host with a top price of her own too.)
  const everyones = priceLimitsOf(currency).maxPricePer15Cents;
  return host?.topPricePer15Cents ?? everyones;
}

/** What is wrong with a top price the founder types for one host, in words for the founder, or null. (English for good: only the founder reads them.) */
export function topPriceProblem(topPricePer15Cents: number, currency: PriceCurrency = "usd"): string | null {
  const limits = priceLimitsOf(currency);
  if (!Number.isInteger(topPricePer15Cents)) return "Type the top price in dollars, for example 2000 or 1500.50.";
  if (topPricePer15Cents <= limits.maxPricePer15Cents) {
    return `Every host can already charge up to ${moneyText(hourOf(limits.maxPricePer15Cents), currency)} per hour, so a top price of a host's own must be more than that.`;
  }
  if (topPricePer15Cents > limits.highestTopPricePer15Cents) return `The highest top price a host can be given is ${moneyText(hourOf(limits.highestTopPricePer15Cents), currency)} per hour.`;
  return null;
}
/** Our charge for one collection of earnings by a host. Covers Stripe's payout charge. */
export const PAYOUT_FEE_CENTS = 25;

/**
 * The moneys a host's price can be in (plans/182-a-hosts-own-currency.md), as Stripe's three small letters: US
 * dollars, and Australian dollars for the first country of that plan. Until the parts of the plan that let a
 * host choose are built, every price is in US dollars, and whoever names no money here gets US dollars.
 */
export const PRICE_CURRENCIES = ["usd", "aud", "eur", "gbp", "cad", "chf", "czk", "dkk", "nok", "pln", "ron", "sek", "hkd", "nzd", "sgd"] as const;
export type PriceCurrency = (typeof PRICE_CURRENCIES)[number];

/** Whether these letters name a money a price can be in. */
export function isPriceCurrency(value: unknown): value is PriceCurrency {
  return typeof value === "string" && (PRICE_CURRENCIES as readonly string[]).includes(value);
}

/**
 * The money written on a row of the database (a host's price, a call, a payment), as one a price can be in.
 * Anything else is refused: an amount is never read in a money the app has no rules for.
 */
export function asPriceCurrency(value: string): PriceCurrency {
  if (!isPriceCurrency(value)) throw new Error(`"${String(value)}" is not a money a price can be in.`);
  return value;
}

/** The numbers a price and a payment are held to, each in the smallest unit of one money (cents). */
export type PriceLimits = Readonly<{
  /** Stripe will not charge less than this. */
  minChargeCents: number;
  /** The lowest price a host may set for 15 minutes, and the lowest member price. */
  minPricePer15Cents: number;
  /** The highest price every host may set for 15 minutes. */
  maxPricePer15Cents: number;
  /** The highest top price the founder can give one host for 15 minutes. */
  highestTopPricePer15Cents: number;
  /** The most the app asks Stripe for in one payment (the lowest of Stripe's own limits; some cards allow more). */
  stripeMaxChargeCents: number;
  /** Our charge for one collection of earnings. */
  payoutFeeCents: number;
  /**
   * The part of a collection's charge that grows with the amount, in hundredths of a percent; 0 where the charge
   * is the fixed amount alone. Australian dollars: 25, Stripe's 0.25% of a payment to a bank (the founder, 27
   * December 2026: the host pays what Stripe really charges for it, Connect never pays any of it).
   */
  payoutFeeBps: number;
}>;

const US_DOLLAR_LIMITS: PriceLimits = {
  minChargeCents: MIN_CHARGE_CENTS,
  minPricePer15Cents: MIN_PRICE_PER_15_CENTS,
  maxPricePer15Cents: MAX_PRICE_PER_15_CENTS,
  highestTopPricePer15Cents: HIGHEST_TOP_PRICE_PER_15_CENTS,
  stripeMaxChargeCents: STRIPE_MAX_CHARGE_CENTS,
  payoutFeeCents: PAYOUT_FEE_CENTS,
  payoutFeeBps: 0,
};

/**
 * In Australian dollars the price numbers are the same as in US dollars (plans/182, decision 8): A$1.00 to
 * A$1,000.00 for 15 minutes, up to A$2,500.00 for one host. An Australian dollar is worth less than a US dollar,
 * so what Connect carries gets smaller, not larger. A$0.50 is Stripe's smallest charge there (tried in its test
 * mode on 27 December 2026: A$0.49 is refused), and the app asks for no more than A$999,999.99 in one payment, as
 * in US dollars.
 *
 * A collection costs what Stripe's Australian price list says a payment to a bank costs: 0.25% of it and 25
 * Australian cents (decision 9, the founder on 27 December 2026: "we can not lose that money", so the host pays
 * Stripe's whole charge and is told so before she earns anything). Stripe's written answer on the exact figure
 * is still asked for (the plan, "What to ask Stripe").
 *
 * Each number is written out, not copied from the US dollar ones: a change to one money's number must not move
 * the other's by itself.
 */
const LIMITS: Readonly<Record<PriceCurrency, PriceLimits>> = Object.freeze({
  usd: Object.freeze(US_DOLLAR_LIMITS),
  aud: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 25, payoutFeeBps: 25 }),
  // The other host countries' moneys (plans/189-every-host-countrys-own-currency.md, 28 December 2026). The smallest
  // charge is Stripe's (docs.stripe.com/currencies, read that day); the payout fee is Stripe's "0.25% + … per payout
  // sent" on its Connect price page of the country (read that day); the lowest and highest price are round numbers
  // of each money near the US dollar ones (the builder's, for the founder to change). Each in hundredths, the
  // smallest unit Stripe counts these in. (The yen, counted whole, is not here yet: the plan, "What is not built".)
  eur: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 10, payoutFeeBps: 25 }),
  gbp: Object.freeze({ minChargeCents: 30, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 10, payoutFeeBps: 25 }),
  cad: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 25, payoutFeeBps: 25 }),
  chf: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 55, payoutFeeBps: 25 }),
  // (The most the founder may allow one host: 2,500 times that money's round worth, but never more than Stripe can
  // charge for the longest call, 24 quarter hours: 40,000 Czech koruna.)
  czk: Object.freeze({ minChargeCents: 1_500, minPricePer15Cents: 2_500, maxPricePer15Cents: 2_500_000, highestTopPricePer15Cents: 4_000_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 800, payoutFeeBps: 25 }),
  dkk: Object.freeze({ minChargeCents: 250, minPricePer15Cents: 1_000, maxPricePer15Cents: 1_000_000, highestTopPricePer15Cents: 2_500_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 500, payoutFeeBps: 25 }),
  nok: Object.freeze({ minChargeCents: 300, minPricePer15Cents: 1_000, maxPricePer15Cents: 1_000_000, highestTopPricePer15Cents: 2_500_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 500, payoutFeeBps: 25 }),
  pln: Object.freeze({ minChargeCents: 200, minPricePer15Cents: 500, maxPricePer15Cents: 500_000, highestTopPricePer15Cents: 1_250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 135, payoutFeeBps: 25 }),
  ron: Object.freeze({ minChargeCents: 200, minPricePer15Cents: 500, maxPricePer15Cents: 500_000, highestTopPricePer15Cents: 1_250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 150, payoutFeeBps: 25 }),
  sek: Object.freeze({ minChargeCents: 300, minPricePer15Cents: 1_000, maxPricePer15Cents: 1_000_000, highestTopPricePer15Cents: 2_500_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 500, payoutFeeBps: 25 }),
  hkd: Object.freeze({ minChargeCents: 400, minPricePer15Cents: 1_000, maxPricePer15Cents: 1_000_000, highestTopPricePer15Cents: 2_500_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 500, payoutFeeBps: 25 }),
  nzd: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 25, payoutFeeBps: 25 }),
  sgd: Object.freeze({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 50, payoutFeeBps: 25 }),
});

/** The limits of a price in this money. In US dollars they are the constants above, which most of the code still reads by name. */
export function priceLimitsOf(currency: PriceCurrency = "usd"): PriceLimits {
  // (Refused by the list, not by what the table happens to hold: a price must never be judged by another money's
  // numbers, nor by a word like "constructor" that every table answers to.)
  if (!isPriceCurrency(currency)) throw new Error(`No price limits for the money "${String(currency)}".`);
  return LIMITS[currency];
}

const QUARTER_HOUR_SECONDS = 900;

/** Divide two non-negative whole numbers, rounding halves up. */
function roundDiv(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/**
 * `a` times `b`, divided by `by`, rounding halves up, for non-negative whole numbers whose product may be larger than
 * JavaScript counts exactly (plans/189: a six-hour call at 40,000 Czech koruna per quarter hour is 96,000,000
 * hundredths, and two such numbers multiplied are past 2^53).
 */
function mulDivRound(a: number, b: number, by: number): number {
  return Number((BigInt(2) * BigInt(a) * BigInt(b) + BigInt(by)) / (BigInt(2) * BigInt(by)));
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
  /** The money of the call's price; US dollars when it is not said. */
  currency?: PriceCurrency;
}): number {
  assertWholeNonNegative("countedSeconds", input.countedSeconds);
  const booked = bookedTotalCents(input.pricePer15Cents, input.bookedSeconds);
  const billableSeconds = Math.min(input.countedSeconds, input.bookedSeconds);
  const charge = Math.min(booked, roundDiv(input.pricePer15Cents * billableSeconds, QUARTER_HOUR_SECONDS));
  return charge < priceLimitsOf(input.currency).minChargeCents ? 0 : charge;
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
  const hostShareCents = mulDivRound(originalHostShareCents, paidCents, chargeCents);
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
 * The charge for one collection of this much, in this money: the fixed amount, and where the money has one, the
 * part that grows with the amount. That part is counted on everything that is collected and rounded UP to a whole
 * cent, so it is never less than what Stripe then takes on the smaller amount that reaches the bank: Connect never
 * pays a part of it. US dollars: 25 cents whatever the amount. Australian dollars: A$75.30 costs 44 cents.
 */
export function collectionChargeOf(totalCents: number, currency: PriceCurrency = "usd"): number {
  assertWholeNonNegative("totalCents", totalCents);
  const limits = priceLimitsOf(currency);
  return limits.payoutFeeCents + Math.ceil((totalCents * limits.payoutFeeBps) / 10_000);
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
  options: { wholeIfSmall?: boolean; currency?: PriceCurrency } = {},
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
  // The payout fee of the money the shares are counted in (US dollars when it is not said), for this much.
  const charge = collectionChargeOf(total, options.currency);
  if (options.wholeIfSmall && total <= charge) return total > 0 ? shares.map((share) => ({ id: share.id, amountCents: share.shareCents, payoutFeeCents: 0 })) : null;
  if (!largest || total <= charge) return null;
  const carrier = largest;
  // Where the charge grows with the amount (Australian dollars) it is Stripe's own price, and Connect pays none of
  // it (plans/182, decision 9): what the largest share cannot carry is taken from the next largest, and so on.
  // More than the charge is ready in all, so it is always taken whole.
  if (priceLimitsOf(options.currency).payoutFeeBps > 0) {
    const bySize = shares.map((share, at) => ({ share, at })).sort((a, b) => b.share.shareCents - a.share.shareCents || (a.share.id < b.share.id ? -1 : a.share.id > b.share.id ? 1 : a.at - b.at));
    const taken = new Array<number>(shares.length).fill(0);
    let left = charge;
    for (const { share, at } of bySize) {
      if (left === 0) break;
      taken[at] = Math.min(left, share.shareCents);
      left -= taken[at];
    }
    return shares.map((share, at) => ({ id: share.id, amountCents: share.shareCents - taken[at], payoutFeeCents: taken[at] }));
  }
  // US dollars, as always: from the largest share only, and never more than that share.
  return shares.map((share) => {
    const payoutFeeCents = share === carrier ? Math.min(charge, share.shareCents) : 0;
    return { id: share.id, amountCents: share.shareCents - payoutFeeCents, payoutFeeCents };
  });
}

/** A small amount waits for a weekly payment no longer than this, counted from the day its oldest part became ready (plans/209). */
export const WEEKLY_SMALL_WAITS_DAYS = 28;

/**
 * What each share carries of an amount that is set aside for a refund the host gave after she had been paid
 * (plans/210-a-hosts-refund-after-she-was-paid.md, rule 5): her payment takes it first. Filled share after share,
 * the smallest id first, so that a page and the press after it name the same shares whatever order they come in.
 * With $40.00 set aside and shares of $25.00 and $70.00: $25.00 and $15.00. The answer is in the order of `shares`.
 */
/**
 * What a host had the benefit of for one share that is marked as sent: what Stripe transferred for it, and the part
 * of it that went to a refund she gave out of her earnings, or to money she owed back (plans/210, part D: "the part
 * a share carried counts as sent to her"). Not the payout fee. Nothing while the share is not sent.
 */
export function benefitCents(share: { transferStatus: string; transferCents: number | null; refundCarriedCents: number }): number {
  return share.transferStatus === "sent" ? (share.transferCents ?? 0) + share.refundCarriedCents : 0;
}

export function carriedBy(shares: ReadonlyArray<{ id: string; shareCents: number }>, setAsideCents: number): number[] {
  assertWholeNonNegative("setAsideCents", setAsideCents);
  const carried = new Array<number>(shares.length).fill(0);
  let left = setAsideCents;
  for (const { share, at } of shares.map((share, at) => ({ share, at })).sort((a, b) => (a.share.id < b.share.id ? -1 : a.share.id > b.share.id ? 1 : a.at - b.at))) {
    if (left === 0) break;
    assertWholeNonNegative("shareCents", share.shareCents);
    carried[at] = Math.min(left, share.shareCents);
    left -= carried[at];
  }
  return carried;
}

/**
 * What the weekly payment sends for each share of one place (plans/209-paid-automatically-every-week.md,
 * decision 2): every share whole, with no payout fee. Null when there is nothing, or too little to send by
 * itself: less than the lowest price a call can have in that money ($1.00, A$1.00, 25 Kč: the number the app keeps
 * for each money, and about one US dollar everywhere). Each payment costs Connect about 25 cents at Stripe. Such an
 * amount joins the next payment. But never for ever: once its oldest part has been ready for 28 days it is sent
 * anyway, so a host who stops with 50 cents is still paid.
 *
 * `readyAt` is the day a share became ready (its own date in the books); `now` the moment of the payment.
 */
export function weeklyAmounts(
  shares: Array<{ id: string; shareCents: number; readyAt: Date | null }>,
  options: { currency?: PriceCurrency; now: Date },
): Array<{ id: string; amountCents: number; payoutFeeCents: number }> | null {
  let total = 0;
  let oldest: number | null = null;
  for (const share of shares) {
    assertWholeNonNegative("shareCents", share.shareCents);
    total += share.shareCents;
    // (A share of which nothing is left, because it went whole to a refund she gave, plans/210, is not waiting.)
    if (share.shareCents > 0 && share.readyAt && (oldest === null || share.readyAt.getTime() < oldest)) oldest = share.readyAt.getTime();
  }
  if (total <= 0) return null;
  const small = total < priceLimitsOf(options.currency).minPricePer15Cents;
  if (small && (oldest === null || options.now.getTime() - oldest < WEEKLY_SMALL_WAITS_DAYS * 24 * 3_600_000)) return null;
  return shares.map((share) => ({ id: share.id, amountCents: share.shareCents, payoutFeeCents: 0 }));
}

/**
 * The smallest amount a card can be charged in the money of a payment (plans/189): 50 US cents, 30 pence, 175
 * forints. Every step that lets a small amount go, or refuses to ask a card for it, reads it by the money of that
 * payment. With no money said: US dollars. A money a price cannot be in is refused, never judged by another's number.
 */
export function minChargeOf(currency?: string | null): number {
  return priceLimitsOf(currency ? asPriceCurrency(currency) : undefined).minChargeCents;
}

/**
 * About how many of a money are worth one US dollar, as a round number (plans/189). The amounts the app sets in US
 * dollars for everyone (a tip is from $2 to $500, a price is at least $1, an example price is $20) are these many
 * times as much in a money whose unit is worth far less than a dollar: a tip in Swedish kronor is from 20 to 5,000
 * kronor. One for the moneys whose unit is worth about a dollar (the euro, the
 * pound, the franc, every dollar): there the number stays what it is, as plans/182 decided for Australian dollars.
 * Round numbers chosen on 28 December 2026, not an exchange rate: nothing is ever converted with them.
 */
const ROUND_WORTH: Record<PriceCurrency, number> = { usd: 1, aud: 1, eur: 1, gbp: 1, cad: 1, chf: 1, nzd: 1, sgd: 1, pln: 5, ron: 5, dkk: 10, nok: 10, sek: 10, hkd: 10, czk: 25 };

/** An amount the app sets in US cents for everyone, as the same rule's amount in this money (see `ROUND_WORTH`). US dollars when no money is said. */
export function worthIn(usdCents: number, currency?: string | null): number {
  return usdCents * ROUND_WORTH[currency ? asPriceCurrency(currency) : "usd"];
}
