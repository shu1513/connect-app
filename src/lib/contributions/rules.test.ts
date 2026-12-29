import { describe, expect, it } from "vitest";
import { collectFrom, CONTRIBUTION, ContributionError, dueMonths, kindsOffered, lastMomentToTake, mayTake, monthlyDue, monthMissed, monthsBetween, readAmount, readSuggested, suggestedOf, waitFor, type PairPayment } from "./rules";

const DAY = 24 * 3_600_000;
const at = (iso: string) => new Date(iso);

describe("reading a typed amount", () => {
  it("takes dollars, with or without cents, a dollar sign and commas", () => {
    expect(readAmount("5")).toBe(500);
    expect(readAmount(" 25.5 ")).toBe(2550);
    expect(readAmount("25.50")).toBe(2550);
    expect(readAmount("$1,000.00")).toBe(100_000);
    expect(readAmount("100000")).toBe(10_000_000);
    expect(readAmount("100,000.00")).toBe(10_000_000);
  });
  it("refuses less than $5 and more than $100,000, in words for the person", () => {
    expect(() => readAmount("4.99")).toThrow(/smallest contribution is \$5/);
    expect(() => readAmount("0")).toThrow(ContributionError);
    expect(() => readAmount("100000.01")).toThrow(/largest contribution is \$100,000/);
    expect(() => readAmount("99999999999")).toThrow(/largest/);
  });
  it("refuses what is not an amount", () => {
    for (const typed of ["", "ten", "5.555", "-5", "5,00", "1,00,000", "5 dollars", "1e3", "5.", ".50", "$"]) expect(() => readAmount(typed), typed).toThrow(ContributionError);
  });
});

describe("the day of a monthly payment", () => {
  it("is the same day and minute each month, by the UTC clock", () => {
    const first = at("2026-03-10T14:07:30.000Z");
    expect(monthlyDue(first, 1)).toEqual(first);
    expect(monthlyDue(first, 2)).toEqual(at("2026-04-10T14:07:30.000Z"));
    expect(monthlyDue(first, 11)).toEqual(at("2027-01-10T14:07:30.000Z"));
  });
  it("is counted from the first hold each time, so a short month does not move it for good", () => {
    const first = at("2027-01-31T23:59:00.000Z");
    expect(monthlyDue(first, 2)).toEqual(at("2027-02-28T23:59:00.000Z"));
    expect(monthlyDue(first, 3)).toEqual(at("2027-03-31T23:59:00.000Z"));
    expect(monthlyDue(first, 4)).toEqual(at("2027-04-30T23:59:00.000Z"));
  });
  it("knows a leap year", () => {
    expect(monthlyDue(at("2028-01-30T08:00:00.000Z"), 2)).toEqual(at("2028-02-29T08:00:00.000Z"));
    expect(monthlyDue(at("2027-01-30T08:00:00.000Z"), 2)).toEqual(at("2027-02-28T08:00:00.000Z"));
  });
  it("refuses a number below 1", () => {
    expect(() => monthlyDue(at("2026-03-10T00:00:00Z"), 0)).toThrow();
  });
});

describe("whether held money may be taken", () => {
  const held = { status: "held", endedHow: null, problem: null, takeAt: at("2026-06-04T12:03:00Z"), takeBy: at("2026-06-08T11:00:00Z") };
  it("not before its planned moment, and from that moment on", () => {
    expect(mayTake(held, at("2026-06-04T12:02:59Z"))).toBe(false);
    expect(mayTake(held, at("2026-06-04T12:03:00Z"))).toBe(true);
    expect(mayTake(held, at("2026-06-06T00:00:00Z"))).toBe(true);
  });
  it("until its last moment, one hour before the hold ends, and never after", () => {
    expect(lastMomentToTake(at("2026-06-08T12:00:00Z"))).toEqual(at("2026-06-08T11:00:00Z"));
    expect(mayTake(held, at("2026-06-08T11:00:00Z"))).toBe(true);
    expect(mayTake(held, at("2026-06-08T11:00:01Z"))).toBe(false);
  });
  it("never once it was given up, set aside for the founder, or is not held", () => {
    const now = at("2026-06-05T00:00:00Z");
    expect(mayTake({ ...held, endedHow: "cancelled" }, now)).toBe(false);
    expect(mayTake({ ...held, problem: "look at this" }, now)).toBe(false);
    expect(mayTake({ ...held, status: "to_pay" }, now)).toBe(false);
    expect(mayTake({ ...held, status: "taken" }, now)).toBe(false);
    expect(mayTake({ ...held, takeBy: null }, now)).toBe(false);
  });
});

describe("the wait before a host can collect", () => {
  it("is 7 days from the taking, or 30", () => {
    const taken = at("2026-06-04T12:03:00Z");
    expect(collectFrom(taken, false)).toEqual(at("2026-06-11T12:03:00Z"));
    expect(collectFrom(taken, true)).toEqual(at("2026-07-04T12:03:00Z"));
  });
});

describe("the $1,000 rule", () => {
  const now = at("2026-07-01T00:00:00Z");
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
  const taken = (id: string, amountCents: number, days: number, more: Partial<PairPayment> = {}): PairPayment => ({ id, amountCents, state: "taken", takenAt: daysAgo(days), sent: false, released: false, ...more });
  const held = (id: string, amountCents: number): PairPayment => ({ id, amountCents, state: "held", takenAt: null, sent: false, released: false });

  it("exactly $1,000 does not cross the line; one cent more does", () => {
    expect(waitFor([taken("a", 60_000, 3), taken("b", 40_000, 1)], now)).toMatchObject({ countedCents: 100_000, over: false, thirtyDays: [], markHeld: [] });
    const over = waitFor([taken("a", 60_000, 3), taken("b", 40_001, 1)], now);
    expect(over.over).toBe(true);
    expect(over.thirtyDays).toEqual(["a", "b"]);
  });
  it("the line stands in each money: 10,000 kronor, not 1,000 (plans/189)", () => {
    const kronor = (id: string, amountCents: number) => taken(id, amountCents, 1, { currency: "sek" });
    expect(waitFor([kronor("a", 600_000), kronor("b", 400_000)], now)).toMatchObject({ countedCents: 1_000_000, over: false, thirtyDays: [] });
    expect(waitFor([kronor("a", 600_000), kronor("b", 400_001)], now)).toMatchObject({ over: true, thirtyDays: ["a", "b"] });
    // In euros the line is the dollar one.
    expect(waitFor([taken("a", 100_001, 1, { currency: "eur" })], now).over).toBe(true);
    expect(waitFor([taken("a", 100_000, 1, { currency: "eur" })], now).over).toBe(false);
  });
  it("counts what the contributor paid, each payment once, with holds that are in place", () => {
    const result = waitFor([taken("a", 50_000, 2), held("b", 50_001)], now);
    expect(result).toMatchObject({ countedCents: 100_001, over: true, markHeld: ["b"], thirtyDays: ["a"] });
  });
  it("two payments made together are counted together", () => {
    expect(waitFor([held("a", 60_000), held("b", 60_000)], now)).toMatchObject({ over: true, markHeld: ["a", "b"] });
  });
  it("does not count a hold that was let go or failed, nor money taken more than 30 days ago", () => {
    const gone: PairPayment = { id: "g", amountCents: 90_000, state: "other", takenAt: null, sent: false, released: false };
    expect(waitFor([gone, taken("old", 90_000, 31), taken("a", 20_000, 1)], now)).toMatchObject({ countedCents: 20_000, over: false });
    expect(waitFor([taken("edge", 100_001, 30)], now).over).toBe(false);
    expect(waitFor([taken("inside", 100_001, 29.99)], now).over).toBe(true);
  });
  it("a refund does not reset the count, and money that was collected still counts", () => {
    // (A refunded payment is still a taken payment of its full amount here: the caller does not lower it.)
    const result = waitFor([taken("collected", 70_000, 10, { sent: true }), taken("new", 40_000, 0)], now);
    expect(result).toMatchObject({ countedCents: 110_000, over: true });
    expect(result.thirtyDays).toEqual(["new"]);
  });
  it("earlier payments that are not sent yet wait too, also one taken long ago; sent money is left alone", () => {
    const result = waitFor([taken("long ago", 10_000, 45), taken("sent", 30_000, 5, { sent: true }), taken("waiting", 30_000, 4), taken("crossing", 80_000, 0)], now);
    expect(result.over).toBe(true);
    expect(result.thirtyDays).toEqual(["long ago", "waiting", "crossing"]);
  });
  it("a payment the founder released stays released", () => {
    expect(waitFor([taken("released", 60_000, 2, { released: true }), taken("b", 60_000, 1)], now).thirtyDays).toEqual(["b"]);
  });
  it("gives nothing back below the line: a wait never gets shorter by counting again", () => {
    expect(waitFor([taken("a", 60_000, 3)], now)).toMatchObject({ over: false, thirtyDays: [], markHeld: [] });
  });
  it("crossing while held marks the hold, whatever happens to the other hold afterwards", () => {
    const both = waitFor([held("a", 60_000), held("b", 60_000)], now);
    expect(both.markHeld).toEqual(["a", "b"]);
    // The other hold was cancelled: the count is under the line again, and nothing is given back. The mark that was written stays written.
    expect(waitFor([held("a", 60_000), { ...held("b", 60_000), state: "other" }], now)).toMatchObject({ over: false, markHeld: [] });
  });
  it("uses the limits the rulebook names", () => {
    expect([CONTRIBUTION.minCents, CONTRIBUTION.maxCents, CONTRIBUTION.lineCents]).toEqual([500, 10_000_000, 100_000]);
  });

  describe("each money counted by itself (plans/182, part 8)", () => {
    const aud = (payment: PairPayment): PairPayment => ({ ...payment, currency: "aud" });
    const usd = (payment: PairPayment): PairPayment => ({ ...payment, currency: "usd" });
    it("the line for Australian dollars is the same number: exactly A$1,000.00 is not over, one cent more is", () => {
      expect(waitFor([aud(taken("a", 60_000, 3)), aud(held("b", 40_000))], now)).toEqual({ countedCents: 100_000, counted: [{ currency: "aud", cents: 100_000 }], over: false, markHeld: [], thirtyDays: [] });
      expect(waitFor([aud(taken("a", 60_000, 3)), aud(held("b", 40_001))], now)).toEqual({ countedCents: 100_001, counted: [{ currency: "aud", cents: 100_001 }], over: true, markHeld: ["b"], thirtyDays: ["a"] });
      expect(waitFor([aud(taken("a", 100_000, 0))], now).over).toBe(false);
      expect(waitFor([aud(taken("a", 100_001, 0))], now).over).toBe(true);
    });
    it("money in two moneys inside the 30 days counts as crossing the line, and their cents are never added", () => {
      // US$900 and A$900: neither is over its own line, and together they are not "1,800" of anything.
      const both = waitFor([usd(taken("us", 90_000, 10)), aud(held("au", 90_000))], now);
      expect(both).toEqual({ countedCents: 90_000, counted: [{ currency: "usd", cents: 90_000 }, { currency: "aud", cents: 90_000 }], over: true, markHeld: ["au"], thirtyDays: ["us"] });
      // The same for small amounts, and whichever of the two is held: the rule is about splitting, not about the sum.
      expect(waitFor([aud(taken("au", 500, 1)), held("us", 500)], now)).toMatchObject({ countedCents: 500, over: true, markHeld: ["us"], thirtyDays: ["au"] });
      // The largest of the moneys is what `countedCents` says, never their sum.
      expect(waitFor([usd(taken("us", 30_000, 10)), aud(taken("au1", 50_000, 2)), aud(taken("au2", 20_000, 1))], now)).toMatchObject({ countedCents: 70_000, counted: [{ currency: "usd", cents: 30_000 }, { currency: "aud", cents: 70_000 }], over: true });
    });
    it("a money that no longer counts is not a second money: taken more than 30 days ago, or a hold that is gone", () => {
      expect(waitFor([usd(taken("old", 90_000, 31)), aud(taken("au", 90_000, 1))], now)).toEqual({ countedCents: 90_000, counted: [{ currency: "aud", cents: 90_000 }], over: false, markHeld: [], thirtyDays: [] });
      expect(waitFor([{ ...usd(held("gone", 90_000)), state: "other" }, aud(held("au", 90_000))], now)).toMatchObject({ counted: [{ currency: "aud", cents: 90_000 }], over: false, markHeld: [] });
      // Still inside the 30 days, it is one.
      expect(waitFor([usd(taken("inside", 90_000, 29.99)), aud(taken("au", 90_000, 1))], now).over).toBe(true);
    });
    it("`counted` lists each money once, in the order it was first met", () => {
      expect(waitFor([aud(held("a", 100)), usd(held("b", 200)), aud(held("c", 300)), held("d", 400)], now).counted).toEqual([{ currency: "aud", cents: 400 }, { currency: "usd", cents: 600 }]);
      expect(waitFor([], now)).toEqual({ countedCents: 0, counted: [], over: false, markHeld: [], thirtyDays: [] });
    });
    it("one money behaves exactly as before: named as US dollars or not named at all, and Australian dollars by the same sums", () => {
      const cases: PairPayment[][] = [
        [taken("a", 60_000, 3), taken("b", 40_000, 1)],
        [taken("a", 60_000, 3), taken("b", 40_001, 1)],
        [taken("a", 50_000, 2), held("b", 50_001)],
        [held("a", 60_000), held("b", 60_000)],
        [taken("old", 90_000, 31), taken("a", 20_000, 1)],
        [taken("collected", 70_000, 10, { sent: true }), taken("new", 40_000, 0)],
        [taken("long ago", 10_000, 45), taken("sent", 30_000, 5, { sent: true }), taken("waiting", 30_000, 4), taken("crossing", 80_000, 0)],
        [taken("released", 60_000, 2, { released: true }), taken("b", 60_000, 1)],
        [taken("a", 60_000, 3)],
      ];
      for (const [place, payments] of cases.entries()) {
        const plain = waitFor(payments, now);
        // The count is the plain sum of what counts, as it was before there were moneys.
        const sum = payments.reduce((cents, payment) => cents + (payment.state === "held" || (payment.state === "taken" && payment.takenAt!.getTime() > now.getTime() - 30 * DAY) ? payment.amountCents : 0), 0);
        expect(plain.countedCents, String(place)).toBe(sum);
        expect(plain.over, String(place)).toBe(sum > 100_000);
        expect(plain.counted, String(place)).toEqual([{ currency: "usd", cents: sum }]);
        expect(waitFor(payments.map(usd), now), String(place)).toEqual(plain);
        expect(waitFor(payments.map(aud), now), String(place)).toEqual({ ...plain, counted: [{ currency: "aud", cents: sum }] });
      }
    });
  });
});

describe("which month is written down", () => {
  const first = at("2026-01-31T10:00:00Z");
  it("writes nothing before the next month's day, and that month on its day", () => {
    expect(dueMonths(first, 1, at("2026-02-28T09:59:59Z"))).toEqual({ write: null, missed: [] });
    expect(dueMonths(first, 1, at("2026-02-28T10:00:00Z"))).toEqual({ write: 2, missed: [] });
    expect(dueMonths(first, 2, at("2026-03-31T10:00:00Z"))).toEqual({ write: 3, missed: [] });
  });
  it("still writes a month up to 7 days late, and not after that", () => {
    expect(dueMonths(first, 1, at("2026-03-07T10:00:00Z"))).toEqual({ write: 2, missed: [] });
    expect(dueMonths(first, 1, at("2026-03-07T10:00:01Z"))).toEqual({ write: null, missed: [2] });
  });
  it("never makes up for months that were missed: only the one whose day has just come is written", () => {
    expect(dueMonths(first, 1, at("2026-04-30T10:00:00Z"))).toEqual({ write: 4, missed: [2, 3] });
    expect(dueMonths(first, 1, at("2026-04-29T10:00:00Z"))).toEqual({ write: null, missed: [2, 3] });
  });
  it("finds the months whose day fell inside a stretch of time", () => {
    expect(monthsBetween(first, 1, at("2026-02-20T00:00:00Z"), at("2026-04-01T00:00:00Z"))).toEqual([2, 3]);
    // A month that fell due before the stretch began is not one of them.
    expect(monthsBetween(first, 1, at("2026-03-01T00:00:00Z"), at("2026-04-01T00:00:00Z"))).toEqual([3]);
    expect(monthsBetween(first, 1, at("2026-02-01T00:00:00Z"), at("2026-02-20T00:00:00Z"))).toEqual([]);
  });
});

describe("a month nobody has tried to pay", () => {
  const monthly = { kind: "monthly", firstHoldAt: at("2026-01-31T10:00:00Z") };
  const second = { number: 2, firstFailedAt: null };
  it("is missed once its day lies more than 7 days back, and not a moment before", () => {
    expect(monthMissed(monthly, second, at("2026-03-07T10:00:00Z"))).toBe(false);
    expect(monthMissed(monthly, second, at("2026-03-07T10:00:01Z"))).toBe(true);
  });
  it("is never the first payment, never a contribution made once, and never a payment that was tried and failed", () => {
    expect(monthMissed(monthly, { number: 1, firstFailedAt: null }, at("2027-01-01T00:00:00Z"))).toBe(false);
    expect(monthMissed({ kind: "once", firstHoldAt: monthly.firstHoldAt }, second, at("2027-01-01T00:00:00Z"))).toBe(false);
    expect(monthMissed(monthly, { number: 2, firstFailedAt: at("2026-03-06T00:00:00Z") }, at("2026-03-10T00:00:00Z"))).toBe(false);
    expect(monthMissed({ kind: "monthly", firstHoldAt: null }, second, at("2027-01-01T00:00:00Z"))).toBe(false);
  });
});

describe("the amounts a host suggests", () => {
  it("reads up to three boxes, leaves empty ones out, and sorts them", () => {
    expect(readSuggested(["25", "", " 5 "])).toEqual([500, 2500]);
    expect(readSuggested(["", "", ""])).toEqual([]);
    expect(readSuggested(["10", "10.00", "$10"])).toEqual([1000]);
  });
  it("refuses an amount that is not a valid contribution, and a fourth amount", () => {
    expect(() => readSuggested(["4"])).toThrow(ContributionError);
    expect(() => readSuggested(["abc"])).toThrow(ContributionError);
    expect(() => readSuggested(["5", "6", "7", "8"])).toThrow(ContributionError);
  });
  it("reads what is kept strictly", () => {
    expect(suggestedOf("500,2500,10000")).toEqual([500, 2500, 10000]);
    expect(suggestedOf("")).toEqual([]);
    expect(suggestedOf("500,abc,-3,100,99999999999")).toEqual([500]);
    expect(suggestedOf("500,600,700,800")).toEqual([500, 600, 700]);
  });
  it("a kind without a suggested amount is not offered", () => {
    expect(kindsOffered({ suggestedOnce: "500", suggestedMonthly: "" })).toEqual(["once"]);
    expect(kindsOffered({ suggestedOnce: "", suggestedMonthly: "1000,2000" })).toEqual(["monthly"]);
    expect(kindsOffered({ suggestedOnce: "", suggestedMonthly: "" })).toEqual([]);
  });
});
