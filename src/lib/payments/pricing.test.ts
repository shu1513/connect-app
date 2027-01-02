import { describe, expect, it } from "vitest";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import { hostProfiles } from "@/db/schema";
import { MAX_LENGTH_MINUTES } from "@/lib/booking/rules";
import { MEMBERSHIP } from "@/lib/membership/rules";
import {
  attendanceChargeCents,
  bookedTotalCents,
  minChargeOf,
  worthIn,
  collectionAmounts,
  DEFAULT_FEE_TERMS,
  HIGHEST_TOP_PRICE_PER_15_CENTS,
  hostPriceProblem,
  asPriceCurrency,
  collectionChargeOf,
  isPriceCurrency,
  MAX_PRICE_PER_15_CENTS,
  MIN_CHARGE_CENTS,
  MIN_PRICE_PER_15_CENTS,
  PAYOUT_FEE_CENTS,
  PRICE_CURRENCIES,
  priceLimitsOf,
  reviewChargeLimitCents,
  shortInOwnAccountCents,
  splitAfterRefunds,
  splitCharge,
  STRIPE_MAX_CHARGE_CENTS,
  topPriceOf,
  topPriceProblem,
  weeklyAmounts,
  WEEKLY_SMALL_WAITS_DAYS,
} from "./pricing";

// The founder's example: $20 per 15 minutes.
const PRICE = 2000;
const HOUR = 3600;

describe("the booked total", () => {
  it("is $80 for one hour at $20 per 15 minutes", () => {
    expect(bookedTotalCents(PRICE, HOUR)).toBe(8000);
  });
  it("is $20 for 15 minutes", () => {
    expect(bookedTotalCents(PRICE, 900)).toBe(2000);
  });
  it("is zero for a free call", () => {
    expect(bookedTotalCents(0, HOUR)).toBe(0);
  });
  it("the largest there can be: the longest call (6 hours) at the highest price ($1,000 per 15 minutes) is $24,000", () => {
    expect(bookedTotalCents(100_000, 6 * HOUR)).toBe(2_400_000);
  });
  it("a 5-minute call is a third of the 15-minute price: $6.67 at $20, $1.67 at $5", () => {
    expect(bookedTotalCents(PRICE, 300)).toBe(667);
    expect(bookedTotalCents(500, 300)).toBe(167);
    expect(bookedTotalCents(500, 600)).toBe(333);
  });
  it("on a 5-minute call at $5 the fixed 30 cents is most of our fee: 38 cents of $1.67, and the host gets $1.29", () => {
    expect(splitCharge(167, DEFAULT_FEE_TERMS, false)).toEqual({ feeCents: 38, hostShareCents: 129 });
  });
  it("rounds to the nearest cent, halves up", () => {
    // $5.00 per 15 minutes for 61 seconds = 33.888… cents
    expect(bookedTotalCents(500, 61)).toBe(34);
    // 1 cent per 15 minutes for 450 seconds = exactly half a cent
    expect(bookedTotalCents(1, 450)).toBe(1);
  });
});

describe("what the customer owes for a call that took place", () => {
  const call = { pricePer15Cents: PRICE, bookedSeconds: HOUR };

  it("is the full price when the host was there the whole time", () => {
    expect(attendanceChargeCents({ ...call, countedSeconds: HOUR })).toBe(8000);
  });
  it("drops when the host is 5 minutes late", () => {
    // 55 minutes at $20 per 15 minutes = $73.33
    expect(attendanceChargeCents({ ...call, countedSeconds: 3300 })).toBe(7333);
  });
  it("drops when the host leaves 4 minutes early", () => {
    // 56 minutes = $74.67
    expect(attendanceChargeCents({ ...call, countedSeconds: 3360 })).toBe(7467);
  });
  it("is nothing when the host never showed up", () => {
    expect(attendanceChargeCents({ ...call, countedSeconds: 0 })).toBe(0);
  });
  it("does not depend on the customer: it is charged for the time the host waited", () => {
    // The pricing rule only ever sees the host's time. A late or absent customer changes nothing.
    expect(attendanceChargeCents({ ...call, countedSeconds: HOUR })).toBe(8000);
  });
  it("is counted to the second", () => {
    // 1 second at $20 per 15 minutes = 2.22 cents; 100 seconds = $2.22
    expect(attendanceChargeCents({ ...call, countedSeconds: 100 })).toBe(222);
  });
  it("is never more than the booked total, even if more time is reported", () => {
    expect(attendanceChargeCents({ ...call, countedSeconds: HOUR + 500 })).toBe(8000);
  });
  it("is nothing when it would come to less than 50 cents", () => {
    // 20 seconds = 44 cents
    expect(attendanceChargeCents({ ...call, countedSeconds: 20 })).toBe(0);
    // 23 seconds = 51 cents
    expect(attendanceChargeCents({ ...call, countedSeconds: 23 })).toBe(51);
  });
  it("is nothing for a free call", () => {
    expect(attendanceChargeCents({ pricePer15Cents: 0, bookedSeconds: HOUR, countedSeconds: HOUR })).toBe(0);
  });
});

describe("the split between our fee and the host", () => {
  it("on an $80 call with a US card: fee $4.22, host $75.78", () => {
    // 4.9% of $80 = $3.92, plus 30 cents
    expect(splitCharge(8000, DEFAULT_FEE_TERMS, false)).toEqual({ feeCents: 422, hostShareCents: 7578 });
  });
  it("on a $20 call with a US card: fee $1.28, host $18.72", () => {
    expect(splitCharge(2000, DEFAULT_FEE_TERMS, false)).toEqual({ feeCents: 128, hostShareCents: 1872 });
  });
  it("adds 1.5% for a card from outside the United States", () => {
    // $3.92 + 30 cents + $1.20
    expect(splitCharge(8000, DEFAULT_FEE_TERMS, true)).toEqual({ feeCents: 542, hostShareCents: 7458 });
  });
  it("rounds the fee once, not once per percentage", () => {
    // $5.00 with a foreign card: 6.4% = 32 cents exactly. Rounding 4.9% and 1.5% separately would give 33.
    expect(splitCharge(500, DEFAULT_FEE_TERMS, true)).toEqual({ feeCents: 62, hostShareCents: 438 });
  });
  it("is nothing and nothing when there is no charge", () => {
    expect(splitCharge(0, DEFAULT_FEE_TERMS, false)).toEqual({ feeCents: 0, hostShareCents: 0 });
  });
  it("never takes a fee bigger than the charge", () => {
    expect(splitCharge(50, { percentBps: 490, fixedCents: 100, foreignCardBps: 150 }, false)).toEqual({
      feeCents: 50,
      hostShareCents: 0,
    });
  });
  it("uses the fee settings the call was created with", () => {
    expect(splitCharge(8000, { percentBps: 1000, fixedCents: 0, foreignCardBps: 0 }, true)).toEqual({
      feeCents: 800,
      hostShareCents: 7200,
    });
  });
  it("always adds up to the charge exactly, for every amount", () => {
    for (let charge = 0; charge <= 30_000; charge += 7) {
      for (const foreign of [false, true]) {
        const { feeCents, hostShareCents } = splitCharge(charge, DEFAULT_FEE_TERMS, foreign);
        expect(feeCents + hostShareCents).toBe(charge);
        expect(feeCents).toBeGreaterThanOrEqual(0);
        expect(hostShareCents).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("the split after a refund", () => {
  const original = { chargeCents: 8000, originalHostShareCents: 7578 };

  it("is unchanged when nothing was refunded", () => {
    expect(splitAfterRefunds({ ...original, refundedCents: 0 })).toEqual({ feeCents: 422, hostShareCents: 7578 });
  });
  it("is nothing and nothing after a full refund, so a full refund is truly full", () => {
    expect(splitAfterRefunds({ ...original, refundedCents: 8000 })).toEqual({ feeCents: 0, hostShareCents: 0 });
  });
  it("halves both parts after a half refund", () => {
    expect(splitAfterRefunds({ ...original, refundedCents: 4000 })).toEqual({ feeCents: 211, hostShareCents: 3789 });
    // The largest call there is (plans/189): six hours at 40,000 Czech koruna per quarter hour, 96,000,000 hundredths.
    // Share times what is still paid is past the whole numbers JavaScript counts exactly; the answer is exact all the same.
    const large = { chargeCents: 96_000_000, originalHostShareCents: 93_999_999 };
    expect(large.originalHostShareCents * 95_999_999).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(splitAfterRefunds({ ...large, refundedCents: 1 })).toEqual({ feeCents: 2_000_001, hostShareCents: 93_999_998 });
    expect(splitAfterRefunds({ ...large, refundedCents: 48_000_000 })).toEqual({ feeCents: 1_000_000, hostShareCents: 47_000_000 });
  });
  it("always adds up to what the customer has paid, for every refund amount", () => {
    for (let refunded = 0; refunded <= 8000; refunded += 13) {
      const { feeCents, hostShareCents } = splitAfterRefunds({ ...original, refundedCents: refunded });
      expect(feeCents + hostShareCents).toBe(8000 - refunded);
      expect(feeCents).toBeGreaterThanOrEqual(0);
      expect(hostShareCents).toBeLessThanOrEqual(7578);
    }
  });
  it("refuses a refund bigger than the charge", () => {
    expect(() => splitAfterRefunds({ ...original, refundedCents: 8001 })).toThrow();
  });
});

// plans/209-paid-automatically-every-week.md, decision 2, and "What a host sees".
describe("what a weekly payment sends", () => {
  const now = new Date("2027-01-12T12:00:00Z");
  const daysAgo = (days: number, extraMs = 0) => new Date(now.getTime() - days * 24 * 3_600_000 + extraMs);
  it("sends every share whole, with no payout fee", () => {
    expect(weeklyAmounts([{ id: "a", shareCents: 8000, readyAt: daysAgo(3) }, { id: "b", shareCents: 4000, readyAt: daysAgo(1) }], { now })).toEqual([
      { id: "a", amountCents: 8000, payoutFeeCents: 0 },
      { id: "b", amountCents: 4000, payoutFeeCents: 0 },
    ]);
  });
  it("sends nothing for no shares, and nothing for shares that come to nothing", () => {
    expect(weeklyAmounts([], { now })).toBeNull();
    expect(weeklyAmounts([{ id: "a", shareCents: 0, readyAt: daysAgo(40) }], { now })).toBeNull();
  });
  it("less than $1.00 waits for the next payment; $1.00 is sent", () => {
    expect(weeklyAmounts([{ id: "a", shareCents: 99, readyAt: daysAgo(2) }], { now })).toBeNull();
    expect(weeklyAmounts([{ id: "a", shareCents: 60, readyAt: daysAgo(2) }, { id: "b", shareCents: 39, readyAt: daysAgo(1) }], { now })).toBeNull();
    expect(weeklyAmounts([{ id: "a", shareCents: 100, readyAt: daysAgo(2) }], { now })).toEqual([{ id: "a", amountCents: 100, payoutFeeCents: 0 }]);
    expect(weeklyAmounts([{ id: "a", shareCents: 60, readyAt: daysAgo(2) }, { id: "b", shareCents: 40, readyAt: daysAgo(1) }], { now })?.length).toBe(2);
  });
  it("but never for ever: once its oldest part has been ready for 28 days it is sent anyway", () => {
    expect(WEEKLY_SMALL_WAITS_DAYS).toBe(28);
    expect(weeklyAmounts([{ id: "a", shareCents: 50, readyAt: daysAgo(28, 1) }], { now })).toBeNull();
    expect(weeklyAmounts([{ id: "a", shareCents: 50, readyAt: daysAgo(28) }], { now })).toEqual([{ id: "a", amountCents: 50, payoutFeeCents: 0 }]);
    // The oldest part counts, and everything that is ready goes with it.
    expect(weeklyAmounts([{ id: "a", shareCents: 30, readyAt: daysAgo(2) }, { id: "b", shareCents: 20, readyAt: daysAgo(30) }], { now })).toEqual([
      { id: "a", amountCents: 30, payoutFeeCents: 0 },
      { id: "b", amountCents: 20, payoutFeeCents: 0 },
    ]);
    // A share with no date in the books is never old enough by itself.
    expect(weeklyAmounts([{ id: "a", shareCents: 50, readyAt: null }], { now })).toBeNull();
  });
  it("the small amount is the lowest price a call can have in that money", () => {
    for (const money of PRICE_CURRENCIES) {
      const lowest = priceLimitsOf(money).minPricePer15Cents;
      expect(weeklyAmounts([{ id: "a", shareCents: lowest - 1, readyAt: daysAgo(2) }], { now, currency: money }), money).toBeNull();
      expect(weeklyAmounts([{ id: "a", shareCents: lowest, readyAt: daysAgo(2) }], { now, currency: money }), money).toEqual([{ id: "a", amountCents: lowest, payoutFeeCents: 0 }]);
    }
  });
});

describe("the payout fee", () => {
  it("takes 25 cents from a collection of one share", () => {
    expect(collectionAmounts([{ id: "a", shareCents: 7578 }])).toEqual([{ id: "a", amountCents: 7553, payoutFeeCents: 25 }]);
  });
  it("is taken once for several shares collected together, from the largest", () => {
    expect(
      collectionAmounts([
        { id: "a", shareCents: 1872 },
        { id: "b", shareCents: 7578 },
        { id: "c", shareCents: 523 },
      ]),
    ).toEqual([
      { id: "a", amountCents: 1872, payoutFeeCents: 0 },
      { id: "b", amountCents: 7553, payoutFeeCents: 25 },
      { id: "c", amountCents: 523, payoutFeeCents: 0 },
    ]);
  });
  it("with two equal shares, the one with the smaller id carries it, whatever order they come in", () => {
    const amounts = collectionAmounts([{ id: "a", shareCents: 1238 }, { id: "b", shareCents: 1238 }]);
    expect(amounts).toEqual([{ id: "a", amountCents: 1213, payoutFeeCents: 25 }, { id: "b", amountCents: 1238, payoutFeeCents: 0 }]);
    // (The page's estimate reads the shares in one order and the collection in another: both must pick the same one.)
    expect(collectionAmounts([{ id: "b", shareCents: 1238 }, { id: "a", shareCents: 1238 }])).toEqual([{ id: "b", amountCents: 1238, payoutFeeCents: 0 }, { id: "a", amountCents: 1213, payoutFeeCents: 25 }]);
  });
  it("is never more than the share it is taken from, and never spread over several", () => {
    // Two shares of 20 cents: the charge is 20 cents, taken from one; the host receives the other 20.
    expect(collectionAmounts([{ id: "a", shareCents: 20 }, { id: "b", shareCents: 20 }])).toEqual([
      { id: "a", amountCents: 0, payoutFeeCents: 20 },
      { id: "b", amountCents: 20, payoutFeeCents: 0 },
    ]);
  });
  it("there is no collection when 25 cents or less is ready", () => {
    expect(collectionAmounts([])).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 25 }])).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 10 }, { id: "b", shareCents: 15 }])).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 26 }])).toEqual([{ id: "a", amountCents: 1, payoutFeeCents: 25 }]);
  });
  it("for a closed account the usual charge is taken, and 25 cents or less is sent whole", () => {
    expect(collectionAmounts([{ id: "a", shareCents: 2936 }], { wholeIfSmall: true })).toEqual([{ id: "a", amountCents: 2911, payoutFeeCents: 25 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 26 }], { wholeIfSmall: true })).toEqual([{ id: "a", amountCents: 1, payoutFeeCents: 25 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 25 }], { wholeIfSmall: true })).toEqual([{ id: "a", amountCents: 25, payoutFeeCents: 0 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 10 }, { id: "b", shareCents: 10 }], { wholeIfSmall: true })).toEqual([
      { id: "a", amountCents: 10, payoutFeeCents: 0 },
      { id: "b", amountCents: 10, payoutFeeCents: 0 },
    ]);
    expect(collectionAmounts([], { wholeIfSmall: true })).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 0 }], { wholeIfSmall: true })).toBeNull();
  });
});

describe("bad inputs are refused, not guessed", () => {
  it("refuses fractions of a cent or of a second", () => {
    expect(() => bookedTotalCents(19.99, 900)).toThrow();
    expect(() => attendanceChargeCents({ pricePer15Cents: 2000, bookedSeconds: 900, countedSeconds: 1.5 })).toThrow();
  });
  it("refuses negative numbers", () => {
    expect(() => bookedTotalCents(-1, 900)).toThrow();
    expect(() => splitCharge(-5, DEFAULT_FEE_TERMS, false)).toThrow();
  });
});

describe("the most the founder may charge on one payment after a review", () => {
  const t = (iso: string) => new Date(`2026-01-01T${iso}Z`);
  // Booked 09:00 to 09:15 at $20 per 15 minutes, then 10 minutes were added.
  const own = { pricePer15Cents: 2000, coversFrom: t("09:00:00"), coversUntil: t("09:15:00"), callEndsAt: t("09:25:00") };
  const extra = { pricePer15Cents: 2000, coversFrom: t("09:15:00"), coversUntil: t("09:25:00"), callEndsAt: t("09:25:00") };

  it("is the price of the payment's own stretch", () => {
    expect(reviewChargeLimitCents({ ...own, safetyEndedAt: null })).toBe(2000);
    expect(reviewChargeLimitCents({ ...extra, safetyEndedAt: null })).toBe(1333);
  });
  it("for a call stopped during the added time, the added time counts only up to the stop", () => {
    expect(reviewChargeLimitCents({ ...own, safetyEndedAt: t("09:21:00") })).toBe(2000);
    expect(reviewChargeLimitCents({ ...extra, safetyEndedAt: t("09:21:00") })).toBe(800);
  });
  it("for a call stopped before the added time, nothing can be charged for it", () => {
    expect(reviewChargeLimitCents({ ...own, safetyEndedAt: t("09:06:00") })).toBe(800);
    expect(reviewChargeLimitCents({ ...extra, safetyEndedAt: t("09:06:00") })).toBe(0);
  });
});

describe("the price a host may set", () => {
  it("is at least $1 per 15 minutes, said to her as $4 per hour (the founder's decision of 11 December 2026, while the app is tried out; $5 before; per hour since plans/194, part 2)", () => {
    expect(MIN_PRICE_PER_15_CENTS).toBe(100);
    expect(hostPriceProblem(100)).toBeNull();
    expect(hostPriceProblem(2000)).toBeNull();
    expect(hostPriceProblem(99)?.message).toBe("Your price must be at least $4.00 per hour.");
    expect(hostPriceProblem(1)?.message).toMatch(/at least \$4\.00 per hour/);
  });
  it("is never zero: a host cannot offer free calls", () => {
    expect(hostPriceProblem(0)?.message).toMatch(/at least \$4\.00 per hour/);
  });
  it("at the lowest price a quarter of an hour can be charged, 5 minutes cannot: 33 cents is under Stripe's smallest charge", () => {
    expect(bookedTotalCents(MIN_PRICE_PER_15_CENTS, 15 * 60)).toBeGreaterThanOrEqual(MIN_CHARGE_CENTS);
    expect(bookedTotalCents(MIN_PRICE_PER_15_CENTS, 5 * 60)).toBe(33);
    expect(bookedTotalCents(MIN_PRICE_PER_15_CENTS, 10 * 60)).toBe(67);
    // A member price follows the same number, and so does the database's rule for it (drizzle/0119).
    expect(MEMBERSHIP.minPricePer15Cents).toBe(MIN_PRICE_PER_15_CENTS);
  });
  it("is a whole number of cents, and not below zero", () => {
    expect(hostPriceProblem(500.5)?.message).toMatch(/whole number/);
    expect(hostPriceProblem(-500)?.message).toMatch(/whole number/);
    expect(hostPriceProblem(Number.NaN)?.message).toMatch(/whole number/);
  });
  it("is at most $1,000 for a host without a top price of her own", () => {
    expect(hostPriceProblem(100_000)).toBeNull();
    expect(hostPriceProblem(100_001)?.message).toBe("Your price can be up to $4,000.00 per hour.");
    expect(hostPriceProblem(250_000)?.message).toMatch(/up to \$4,000\.00 per hour/);
    expect(hostPriceProblem(100_001, topPriceOf({ topPricePer15Cents: null }))?.message).toMatch(/up to \$4,000\.00 per hour/);
  });
  it("goes up to the top price the founder gave that one host, and no further", () => {
    const top = topPriceOf({ topPricePer15Cents: 200_000 });
    expect(hostPriceProblem(100_001, top)).toBeNull();
    expect(hostPriceProblem(200_000, top)).toBeNull();
    expect(hostPriceProblem(200_001, top)?.message).toBe("Your price can be up to $8,000.00 per hour.");
    expect(hostPriceProblem(99, top)?.message).toMatch(/at least \$4\.00 per hour/);
  });
});

describe("a top price of a host's own (plans/48)", () => {
  it("is everyone's $1,000 for a host who was given none, and for nobody at all", () => {
    expect(MAX_PRICE_PER_15_CENTS).toBe(100_000);
    expect(topPriceOf({ topPricePer15Cents: null })).toBe(100_000);
    expect(topPriceOf(null)).toBe(100_000);
    expect(topPriceOf(undefined)).toBe(100_000);
    expect(topPriceOf({ topPricePer15Cents: 175_050 })).toBe(175_050);
  });
  it("the founder can give one from just above $1,000 up to $2,500 (the founder's ceiling of 20 November 2026)", () => {
    expect(HIGHEST_TOP_PRICE_PER_15_CENTS).toBe(250_000);
    expect(topPriceProblem(100_001)).toBeNull();
    expect(topPriceProblem(200_000)).toBeNull();
    expect(topPriceProblem(250_000)).toBeNull();
  });
  it("refuses one that is not above everyone's, above the ceiling, or not an amount", () => {
    expect(topPriceProblem(100_000)).toMatch(/must be more than that/);
    expect(topPriceProblem(50_000)).toMatch(/must be more than that/);
    expect(topPriceProblem(0)).toMatch(/must be more than that/);
    expect(topPriceProblem(-200_000)).toMatch(/must be more than that/);
    expect(topPriceProblem(250_001)).toMatch(/highest top price a host can be given is \$10,000\.00 per hour/);
    expect(topPriceProblem(10_000_000)).toMatch(/highest top price/);
    expect(topPriceProblem(150_000.5)).toMatch(/in dollars/);
    expect(topPriceProblem(Number.NaN)).toMatch(/in dollars/);
    expect(topPriceProblem(Number.POSITIVE_INFINITY)).toMatch(/in dollars/);
  });
  it("the database holds the same two numbers", () => {
    const [range] = getTableConfig(hostProfiles).checks;
    expect(range.name).toBe("host_profiles_top_price_range");
    const said = new PgDialect().sqlToQuery(range.value).sql;
    expect(said).toContain(`> ${MAX_PRICE_PER_15_CENTS} `);
    // Up to the highest any money allows (plans/189: 40,000 Czech koruna); which amount her own money allows is
    // the app's rule.
    const highest = Math.max(...PRICE_CURRENCIES.map((money) => priceLimitsOf(money).highestTopPricePer15Cents));
    expect(highest).toBe(4_000_000);
    expect(said).toContain(`<= ${highest})`);
    expect(HIGHEST_TOP_PRICE_PER_15_CENTS).toBeLessThanOrEqual(highest);
  });
  it("the largest payments it allows stay within what Stripe takes at once and what the database's numbers hold", () => {
    // The longest call at the highest top price: the hold on the customer's card.
    const longestCall = bookedTotalCents(HIGHEST_TOP_PRICE_PER_15_CENTS, MAX_LENGTH_MINUTES * 60);
    expect(longestCall).toBe(6_000_000);
    expect(longestCall).toBeLessThanOrEqual(STRIPE_MAX_CHARGE_CENTS);
    // A membership month never costs more than it could before (100 hours at $1,000 per 15 minutes).
    expect(MEMBERSHIP.maxMonthCents).toBe((MAX_PRICE_PER_15_CENTS * MEMBERSHIP.maxMinutes) / 15);
    expect(MEMBERSHIP.maxMonthCents).toBeLessThanOrEqual(STRIPE_MAX_CHARGE_CENTS);
    // Money columns are 32-bit whole numbers.
    expect(STRIPE_MAX_CHARGE_CENTS).toBeLessThan(2 ** 31);
    // The fee sum of the largest call, with a card from abroad, adds up and loses nothing.
    const split = splitCharge(longestCall, DEFAULT_FEE_TERMS, true);
    expect(split).toEqual({ feeCents: 384_030, hostShareCents: 5_615_970 });
  });
});

describe("what a host paid in her own name is short of after a refund that failed", () => {
  // A $30.00 payment: $6.00 fee, $24.00 hers. A refund of $10.00 that failed at the customer's bank.
  const base = { madeInHostsName: true, shareSent: false, refundAfterCollection: false, refundCents: 1000, chargeCents: 3000, originalHostShareCents: 2400, refundedCents: 0, hostSideRefundedCents: 0 };

  it("is the whole refund when no fee had come back to her for it", () => {
    // Stripe took $10.00 out of her account, and the $6.00 fee is where it was.
    expect(shortInOwnAccountCents(base)).toBe(1000);
  });

  it("is the refund less the fee that had already come back to her account for it", () => {
    // Her account had been set right for the $10.00: $2.00 of the fee came back to her, and she keeps it. $24.00 is hers again, and she holds $16.00.
    expect(shortInOwnAccountCents({ ...base, hostSideRefundedCents: 1000 })).toBe(800);
  });

  it("counts only the fee of the failed refund when an earlier refund stands", () => {
    // An earlier refund of $5.00 stands and was set right. The failed one was the next $10.00: its part of the fee that came back is $2.00.
    expect(shortInOwnAccountCents({ ...base, refundedCents: 500, hostSideRefundedCents: 1500 })).toBe(800);
    // The helper had only got as far as the earlier refund: nothing came back for the failed one.
    expect(shortInOwnAccountCents({ ...base, refundedCents: 500, hostSideRefundedCents: 500 })).toBe(1000);
  });

  it("is nothing for a payment in Connect's name, a refund Connect paid alone after she collected, or a share that has left for her bank", () => {
    expect(shortInOwnAccountCents({ ...base, madeInHostsName: false })).toBe(0);
    expect(shortInOwnAccountCents({ ...base, refundAfterCollection: true })).toBe(0);
    expect(shortInOwnAccountCents({ ...base, shareSent: true })).toBe(0);
    expect(shortInOwnAccountCents({ ...base, refundCents: 0 })).toBe(0);
  });

  it("is everything she had for a whole refund that failed after her account was set right", () => {
    // All $30.00 refunded: the whole fee came back to her, and all of it was taken. $24.00 is hers again.
    expect(shortInOwnAccountCents({ ...base, refundCents: 3000, hostSideRefundedCents: 3000 })).toBe(2400);
  });
});


describe("a price in a money of its own (plans/182, part 1)", () => {
  it("a price can be in US dollars, Australian dollars and the money of every other host country but the yen (plans/189)", () => {
    expect([...PRICE_CURRENCIES]).toEqual(["usd", "aud", "eur", "gbp", "cad", "chf", "czk", "dkk", "nok", "pln", "ron", "sek", "hkd", "nzd", "sgd"]);
    // The lowest amount a card can be charged is the same number in every money a price can be in today (50 US
    // cents, 50 Australian cents). The steps that take a call's money read the one number (`MIN_CHARGE_CENTS`:
    // payments/actions.ts, take.ts, call-page/results.ts, extend/rules.ts, membership, refunds). A money with
    // another lowest charge (4 Hong Kong dollars, 50 yen) must first make them read `priceLimitsOf`.
    // Since plans/189 they do: the lowest charge is Stripe's for each money (docs.stripe.com/currencies, 28 December 2026).
    expect(Object.fromEntries(PRICE_CURRENCIES.map((money) => [money, priceLimitsOf(money).minChargeCents]))).toEqual({ usd: 50, aud: 50, eur: 50, gbp: 30, cad: 50, chf: 50, czk: 1500, dkk: 250, nok: 300, pln: 200, ron: 200, sek: 300, hkd: 400, nzd: 50, sgd: 50 });
    expect(minChargeOf()).toBe(MIN_CHARGE_CENTS);
    expect(minChargeOf(null)).toBe(50);
    expect(minChargeOf("gbp")).toBe(30);
    expect(minChargeOf("czk")).toBe(1500);
    expect(() => minChargeOf("huf")).toThrow(/not a money a price can be in/);
    expect(() => minChargeOf("jpy")).toThrow(/not a money a price can be in/);
    // Every price can be charged: the lowest price is never under the lowest charge, and the highest fits Stripe's largest.
    for (const money of PRICE_CURRENCIES) {
      const limits = priceLimitsOf(money);
      expect(limits.minPricePer15Cents, money).toBeGreaterThanOrEqual(limits.minChargeCents);
      expect(limits.highestTopPricePer15Cents, money).toBeGreaterThanOrEqual(limits.maxPricePer15Cents);
      // The longest call at the highest price anyone can have is an amount Stripe can charge.
      expect(limits.highestTopPricePer15Cents * (MAX_LENGTH_MINUTES / 15), money).toBeLessThanOrEqual(limits.stripeMaxChargeCents);
      // The lowest and the highest price are $1 and $1,000 in the money's round worth (`worthIn`).
      expect(limits.minPricePer15Cents, money).toBe(worthIn(100, money));
      expect(limits.maxPricePer15Cents, money).toBe(worthIn(100_000, money));
    }
    expect(isPriceCurrency("usd")).toBe(true);
    expect(isPriceCurrency("aud")).toBe(true);
    expect(isPriceCurrency("gbp")).toBe(true);
    for (const other of ["AUD", "jpy", "", null, undefined, 5, {}]) expect(isPriceCurrency(other), String(other)).toBe(false);
    // What is written on a row is taken as it is, or refused.
    expect(asPriceCurrency("usd")).toBe("usd");
    expect(asPriceCurrency("aud")).toBe("aud");
    for (const other of ["AUD", "jpy", "", "constructor"]) expect(() => asPriceCurrency(other), other).toThrow(/not a money a price can be in/);
  });

  it("the limits in US dollars are the numbers the code has always read by name, and nobody who names no money gets others", () => {
    const dollars = { minChargeCents: MIN_CHARGE_CENTS, minPricePer15Cents: MIN_PRICE_PER_15_CENTS, maxPricePer15Cents: MAX_PRICE_PER_15_CENTS, highestTopPricePer15Cents: HIGHEST_TOP_PRICE_PER_15_CENTS, stripeMaxChargeCents: STRIPE_MAX_CHARGE_CENTS, payoutFeeCents: PAYOUT_FEE_CENTS, payoutFeeBps: 0 };
    expect(priceLimitsOf("usd")).toEqual(dollars);
    expect(priceLimitsOf()).toEqual(dollars);
  });

  it("in Australian dollars the numbers are the same: A$1.00 to A$1,000.00, A$2,500.00 at most for one host, A$0.50 Stripe's smallest charge; a collection costs Stripe's 0.25% and 25 cents", () => {
    expect(priceLimitsOf("aud")).toEqual({ minChargeCents: 50, minPricePer15Cents: 100, maxPricePer15Cents: 100_000, highestTopPricePer15Cents: 250_000, stripeMaxChargeCents: 99_999_999, payoutFeeCents: 25, payoutFeeBps: 25 });
  });

  it("a money a price cannot be in has no limits: it is refused, never judged by another money's numbers", () => {
    expect(() => priceLimitsOf("jpy" as never)).toThrow(/No price limits/);
    // Not even a word that every table of JavaScript answers to.
    for (const word of ["constructor", "toString", "__proto__", "AUD"]) expect(() => priceLimitsOf(word as never), word).toThrow(/No price limits/);
    // Every rule that takes a money refuses it, also for a host with a top price of her own.
    expect(() => hostPriceProblem(2000, undefined, "jpy" as never)).toThrow(/No price limits/);
    expect(() => hostPriceProblem(2000, 175_050, "jpy" as never)).toThrow(/No price limits/);
    expect(() => topPriceOf({ topPricePer15Cents: 175_050 }, "jpy" as never)).toThrow(/No price limits/);
    expect(() => topPriceProblem(200_000, "jpy" as never)).toThrow(/No price limits/);
    expect(() => attendanceChargeCents({ pricePer15Cents: 4000, bookedSeconds: 1800, countedSeconds: 900, currency: "jpy" as never })).toThrow(/No price limits/);
    expect(() => collectionAmounts([{ id: "a", shareCents: 500 }], { currency: "constructor" as never })).toThrow(/No price limits/);
  });

  it("nobody can change a limit by accident: the numbers are fixed", () => {
    expect(Object.isFrozen(priceLimitsOf("usd"))).toBe(true);
    expect(Object.isFrozen(priceLimitsOf("aud"))).toBe(true);
  });

  it("a host's price in Australian dollars is refused in Australian dollars", () => {
    expect(hostPriceProblem(4000, undefined, "aud")).toBeNull();
    expect(hostPriceProblem(100, undefined, "aud")).toBeNull();
    expect(hostPriceProblem(99, undefined, "aud")?.message).toBe("Your price must be at least A$4.00 per hour.");
    expect(hostPriceProblem(100_001, undefined, "aud")?.message).toMatch(/A\$4,000\.00 per hour/);
    expect(hostPriceProblem(100_001, 175_050, "aud")).toBeNull();
    expect(hostPriceProblem(175_051, 175_050, "aud")?.message).toMatch(/A\$7,002\.00 per hour/);
    // In US dollars the sentences are what they were.
    expect(hostPriceProblem(99, undefined, "usd")?.message).toBe(hostPriceProblem(99)?.message);
    expect(hostPriceProblem(100_001)?.message).toMatch(/[^A]\$4,000\.00 per hour/);
  });

  it("a top price of a host's own is in the money of her price", () => {
    expect(topPriceOf(null, "aud")).toBe(100_000);
    expect(topPriceOf({ topPricePer15Cents: 175_050 }, "aud")).toBe(175_050);
    expect(topPriceProblem(200_000, "aud")).toBeNull();
    expect(topPriceProblem(100_000, "aud")).toMatch(/up to A\$4,000\.00 per hour/);
    expect(topPriceProblem(250_001, "aud")).toMatch(/is A\$10,000\.00 per hour/);
    expect(topPriceProblem(250_001)).toBe(topPriceProblem(250_001, "usd"));
  });

  it("a call in Australian dollars is charged by the same rule, and nothing under Stripe's smallest charge there", () => {
    const call = { pricePer15Cents: 4000, bookedSeconds: 1800, currency: "aud" as const };
    expect(attendanceChargeCents({ ...call, countedSeconds: 1800 })).toBe(8000);
    expect(attendanceChargeCents({ ...call, countedSeconds: 900 })).toBe(4000);
    // 11 seconds at A$40.00 for 15 minutes is 49 cents: under A$0.50, so nothing. 12 seconds is 53 cents.
    expect(attendanceChargeCents({ ...call, countedSeconds: 11 })).toBe(0);
    expect(attendanceChargeCents({ ...call, countedSeconds: 12 })).toBe(53);
    // Exactly A$0.50 is charged (Stripe takes it), one cent less is not: 30 and 29 seconds at A$15.00 for 15 minutes.
    expect(attendanceChargeCents({ pricePer15Cents: 1500, bookedSeconds: 1800, countedSeconds: 30, currency: "aud" })).toBe(50);
    expect(attendanceChargeCents({ pricePer15Cents: 1470, bookedSeconds: 1800, countedSeconds: 30, currency: "aud" })).toBe(0);
    expect(attendanceChargeCents({ pricePer15Cents: 1530, bookedSeconds: 1800, countedSeconds: 30, currency: "aud" })).toBe(51);
    // Without a money it is the US dollar rule, as before.
    expect(attendanceChargeCents({ pricePer15Cents: 4000, bookedSeconds: 1800, countedSeconds: 11 })).toBe(attendanceChargeCents({ pricePer15Cents: 4000, bookedSeconds: 1800, countedSeconds: 11, currency: "usd" }));
  });

  it("a collection of Australian-dollar shares takes the Australian payout fee once, from the largest share", () => {
    const shares = [{ id: "a", shareCents: 7678 }, { id: "b", shareCents: 7530 }];
    // A$152.08 in all: 0.25% is 38.02 cents, rounded up to 39, and 25: 64 cents (decision 9).
    expect(collectionAmounts(shares, { currency: "aud" })).toEqual([{ id: "a", amountCents: 7614, payoutFeeCents: 64 }, { id: "b", amountCents: 7530, payoutFeeCents: 0 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 25 }], { currency: "aud" })).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 25 }], { currency: "aud", wholeIfSmall: true })).toEqual([{ id: "a", amountCents: 25, payoutFeeCents: 0 }]);
    expect(collectionAmounts(shares)).toEqual(collectionAmounts(shares, { currency: "usd" }));
    expect(collectionAmounts(shares)).toEqual([{ id: "a", amountCents: 7653, payoutFeeCents: 25 }, { id: "b", amountCents: 7530, payoutFeeCents: 0 }]);
  });
});

describe("what a collection costs, by the money it is in (plans/182, decision 9)", () => {
  it("US dollars: 25 cents whatever the amount, as it always was", () => {
    for (const total of [0, 26, 1238, 7530, 5_000_000]) expect(collectionChargeOf(total), String(total)).toBe(25);
    expect(collectionChargeOf(7530, "usd")).toBe(25);
    expect(collectionAmounts([{ id: "a", shareCents: 7530 }])).toEqual([{ id: "a", amountCents: 7505, payoutFeeCents: 25 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 7530 }], { currency: "usd" })).toEqual([{ id: "a", amountCents: 7505, payoutFeeCents: 25 }]);
  });

  it("Australian dollars: Stripe's own price for a payment to a bank, 0.25% and 25 cents, so Connect pays none of it", () => {
    // A$75.30: 0.25% is 18.8 cents, rounded up to 19, and 25: 44 cents.
    expect(collectionChargeOf(7530, "aud")).toBe(44);
    expect(collectionChargeOf(100, "aud")).toBe(26);
    expect(collectionChargeOf(0, "aud")).toBe(25);
    expect(collectionChargeOf(100_000, "aud")).toBe(275);
    // Never less than what Stripe takes on what then reaches the bank (its 0.25% rounded either way, and 25 cents).
    for (let total = 30; total <= 300_000; total += 7) {
      const charge = collectionChargeOf(total, "aud");
      const stripes = Math.ceil(((total - charge) * 25) / 10_000) + 25;
      if (charge < stripes) throw new Error(`A$${total / 100}: ${charge} cents taken, Stripe takes ${stripes}`);
    }
  });

  it("a collection in Australian dollars takes that charge once, from the largest share", () => {
    expect(collectionAmounts([{ id: "a", shareCents: 7530 }], { currency: "aud" })).toEqual([{ id: "a", amountCents: 7486, payoutFeeCents: 44 }]);
    // Two shares, A$75.30 and A$13.87: 0.25% of A$89.17 is 22.3 cents, rounded up to 23, and 25: 48 cents.
    expect(collectionAmounts([{ id: "b", shareCents: 1387 }, { id: "a", shareCents: 7530 }], { currency: "aud" })).toEqual([{ id: "b", amountCents: 1387, payoutFeeCents: 0 }, { id: "a", amountCents: 7482, payoutFeeCents: 48 }]);
    // 26 cents or less is not worth collecting: the charge would take all of it.
    expect(collectionAmounts([{ id: "a", shareCents: 26 }], { currency: "aud" })).toBeNull();
    expect(collectionAmounts([{ id: "a", shareCents: 27 }], { currency: "aud" })).toEqual([{ id: "a", amountCents: 1, payoutFeeCents: 26 }]);
    // Many small shares: the charge is more than the largest share, and is still taken whole (Connect pays none of it).
    const small = Array.from({ length: 400 }, (_, at) => ({ id: `s${String(at).padStart(3, "0")}`, shareCents: 100 }));
    const sent = collectionAmounts(small, { currency: "aud" })!;
    expect(collectionChargeOf(40_000, "aud")).toBe(125);
    expect(sent.reduce((sum, one) => sum + one.payoutFeeCents, 0)).toBe(125);
    expect(sent.reduce((sum, one) => sum + one.amountCents, 0)).toBe(40_000 - 125);
    expect(sent.slice(0, 3)).toEqual([{ id: "s000", amountCents: 0, payoutFeeCents: 100 }, { id: "s001", amountCents: 75, payoutFeeCents: 25 }, { id: "s002", amountCents: 100, payoutFeeCents: 0 }]);
    expect(collectionAmounts([{ id: "a", shareCents: 20 }, { id: "b", shareCents: 20 }], { currency: "aud" })).toEqual([{ id: "a", amountCents: 0, payoutFeeCents: 20 }, { id: "b", amountCents: 14, payoutFeeCents: 6 }]);
    // A closed account's small rest is sent whole, as in US dollars.
    expect(collectionAmounts([{ id: "a", shareCents: 26 }], { currency: "aud", wholeIfSmall: true })).toEqual([{ id: "a", amountCents: 26, payoutFeeCents: 0 }]);
  });
});
