/**
 * The line under a price field works its amounts out on the device (home/fee-line.ts). They must be the server's,
 * to the cent: `splitCharge` (./pricing.ts) and `feeParts` (./fee-parts.ts).
 */
import { describe, expect, it, vi } from "vitest";

// (The server's reading of a typed price stands in a file that also reads the database; nothing is read here.)
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { feeLineAt, feeLineTyped, typedPriceCents, type FeeLine } from "@/lib/home/fee-line";
import { hourBox, hourOf, hourTaken, minuteOf, quarterOf } from "@/lib/home/hourly-price";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { priceBoxRead } from "@/lib/home/price-box";
import { HOST_PROFILE_REFUSALS } from "@/lib/profiles/host-profile-refusals";
import { moneyText } from "@/lib/home/money";
import { feeParts } from "./fee-parts";
import { FEE_TERMS } from "./fee-terms";
import { feeWordsViewFor, signUpFeeLines, signUpOwnMoneyLinesSaid } from "./pay-way";
import { priceCents } from "@/lib/profiles/hosting-steps";
import { DEFAULT_FEE_TERMS, hostPriceProblem, splitCharge } from "./pricing";

describe("the fee line that follows a typed price", () => {
  const bare = (line: FeeLine): FeeLine => ({ ...line, text: "{price}|{share}|{hostingFee}|{stripeFee}" });

  it("has the server's amounts for every country, in US dollars and in its own money, at many prices", () => {
    const all: Array<[string, FeeLine]> = [...Object.entries(signUpFeeLines()), ...Object.entries(signUpOwnMoneyLinesSaid(FEE_TERMS))];
    expect(all.length).toBeGreaterThan(60);
    for (const [code, line] of all) {
      // (The United States and Hungary are paid Connect's way: no view of their own, Connect's terms.)
      const terms = feeWordsViewFor(code, line.currency === "usd" ? undefined : (line.currency as never))?.terms ?? DEFAULT_FEE_TERMS;
      expect({ percentBps: line.percentBps, fixedCents: line.fixedCents }, code).toEqual({ percentBps: terms.percentBps, fixedCents: terms.fixedCents });
      for (const price of [1, 7, 20, 33, 99, 100, 101, 250, 999, 2000, 2555, 3333, 5550, 12345, 99999, 250000, 4000000]) {
        const split = splitCharge(price, terms, false);
        const parts = feeParts({ paidCents: price, feeCents: split.feeCents, percentBps: terms.percentBps });
        const money = (cents: number) => moneyText(cents, line.currency);
        expect(feeLineAt(bare(line), price), `${code} ${line.currency} ${price}`).toBe([price, split.hostShareCents, parts.connectCents, parts.stripeCents].map(money).join("|"));
      }
    }
  });

  it("reads what stands in the field: nothing for an empty field or for what is no price", () => {
    expect(typedPriceCents("20")).toBe(2000);
    expect(typedPriceCents(" 20.5 ")).toBe(2050);
    expect(typedPriceCents("20,50")).toBe(2050);
    expect(typedPriceCents("20.")).toBe(2000);
    expect(typedPriceCents("9999999.99")).toBe(999999999);
    // Only what the server would read as a price (hosting-steps.ts): no fraction of a cent rounded into another
    // price, "1,000" never one euro, no eighth digit.
    for (const none of ["", " ", "0", "0.00", "abc", "-5", "1e3", "2.3.4", ".", ".5", "19.999", "1,000", "20,505", "12345678", "80000000000000.01"]) expect(typedPriceCents(none), none).toBeNull();
    // What she types is her price per hour; what the server stores of it is a quarter, the price for 15 minutes (plans/194, part 2).
    for (const typed of ["20", "20.5", "20,50", "7,5", "1", "0.5", "99.99", "9999999.99"]) expect(quarterOf(typedPriceCents(typed)!), typed).toBe(priceCents(typed));
    expect(priceCents("100")).toBe(2500);
    expect(priceCents("99.99")).toBe(2500);
    expect(priceCents("99.97")).toBe(2499);
    expect(priceCents("0.01")).toBe(0);
    const line = signUpOwnMoneyLinesSaid(FEE_TERMS).BE;
    expect(feeLineTyped(line, "")).toBeNull();
    expect(feeLineTyped(null, "20")).toBeNull();
    expect(feeLineTyped(undefined, "20")).toBeNull();
    expect(feeLineTyped(line, "20")).toBe(feeLineAt(line, 2000));
    // The line is for a 1-hour call at the price as it is taken: $99.99 per hour is taken as $100.00 (plans/194, part 2).
    expect(feeLineTyped(line, "99.99")).toBe(feeLineAt(line, 10_000));
    expect(feeLineTyped(line, "0.01")).toBeNull();
    // Every blank of the sentence is filled: none is left standing in what she reads.
    expect(feeLineTyped(line, "20")).not.toMatch(/[{}]/);
  });
});

describe("a host types her price per hour (plans/194, part 2)", () => {
  it("what is stored is a quarter of it, to the nearest cent, a half upwards", () => {
    expect([quarterOf(10_000), quarterOf(9_999), quarterOf(9_998), quarterOf(9_997), quarterOf(1), quarterOf(2), quarterOf(0)]).toEqual([2500, 2500, 2500, 2499, 0, 1, 0]);
    expect(hourOf(2500)).toBe(10_000);
    expect([hourTaken(9_999), hourTaken(10_000), hourTaken(9_997)]).toEqual([10_000, 10_000, 9_996]);
    // What the field starts with for a stored price: Maya's $25.00 per 15 minutes is "100.00".
    expect(hourBox(2500)).toBe("100.00");
    expect(hourBox(2000)).toBe("80.00");
    expect(hourBox(33)).toBe("1.32");
    // One minute of an hour, to the nearest cent: $100.00 is $1.67, $80.00 is $1.33, $4.00 is 7 cents.
    expect([minuteOf(10_000), minuteOf(8_000), minuteOf(400), minuteOf(90)]).toEqual([167, 133, 7, 2]);
  });

  const lines = { perMinute: "{amount} per minute", takenAs: "Taken as {amount} per hour.", atLeast: "Your price must be at least {amount} per hour.", upTo: "Your price can be up to {amount} per hour." };
  const limits = { min: 4, max: 4000 };

  it("under the field: the price per minute, and \"Taken as\" only for a price that cannot be divided by four", () => {
    expect(priceBoxRead(lines, "100", "usd", limits)).toEqual({ red: null, perMinute: "$1.67 per minute", takenAs: null });
    expect(priceBoxRead(lines, "99.99", "usd", limits)).toEqual({ red: null, perMinute: "$1.67 per minute", takenAs: "Taken as $100.00 per hour." });
    expect(priceBoxRead(lines, "80", "aud", limits)).toEqual({ red: null, perMinute: "A$1.33 per minute", takenAs: null });
    // Nothing typed, or what is no amount: nothing under the field.
    for (const none of ["", " ", "abc", "1e3", "19.999"]) expect(priceBoxRead(lines, none, "usd", limits), none).toEqual({ red: null, perMinute: null, takenAs: null });
    // A server from before sends no sentences: nothing.
    expect(priceBoxRead(undefined, "100", "usd", limits)).toEqual({ red: null, perMinute: null, takenAs: null });
    // No limits known for this money: no red line, the rest as ever.
    expect(priceBoxRead(lines, "1", "usd")).toEqual({ red: null, perMinute: "$0.02 per minute", takenAs: null });
  });

  it("a price that is too low or too high has ONE red line, and nothing else (the founder, 30 December 2026)", () => {
    expect(priceBoxRead(lines, "3", "usd", limits)).toEqual({ red: "Your price must be at least $4.00 per hour.", perMinute: null, takenAs: null });
    expect(priceBoxRead(lines, "0", "usd", limits).red).toBe("Your price must be at least $4.00 per hour.");
    expect(priceBoxRead(lines, "0.00", "usd", limits).red).toBe("Your price must be at least $4.00 per hour.");
    expect(priceBoxRead(lines, "4000.01", "usd", limits).red).toBeNull();
    expect(priceBoxRead(lines, "4000.03", "usd", limits).red).toBe("Your price can be up to $4,000.00 per hour.");
    expect(priceBoxRead(lines, "5000", "sek", { min: 40, max: 40_000 }).red).toBeNull();
    expect(priceBoxRead(lines, "39", "sek", { min: 40, max: 40_000 }).red).toBe("Your price must be at least SEK 40.00 per hour.");
    // A host's own top price with cents (stored 102,409 cents for 15 minutes: $4,096.36 per hour): the limit is counted in whole cents.
    expect(priceBoxRead(lines, "4096.36", "usd", { min: 4, max: 4096.36 }).red).toBeNull();
    expect(priceBoxRead(lines, "4096.39", "usd", { min: 4, max: 4096.36 }).red).toBe("Your price can be up to $4,096.36 per hour.");
    // The lowest price itself is fine: $4.00 per hour, and $3.99 is taken as $4.00.
    expect(priceBoxRead(lines, "4", "usd", limits).red).toBeNull();
    expect(priceBoxRead(lines, "3.99", "usd", limits)).toEqual({ red: null, perMinute: "$0.07 per minute", takenAs: "Taken as $4.00 per hour." });
  });

  it("the red sentences are the ones the server refuses such a price with", () => {
    expect(hostPriceProblem(99)?.message).toBe(priceBoxRead(lines, "3", "usd", limits).red);
    expect(hostPriceProblem(100_001)?.message).toBe(priceBoxRead(lines, "5000", "usd", limits).red);
    expect([HOST_PROFILE_WORDS.priceAtLeast, HOST_PROFILE_WORDS.topPrice]).toEqual([HOST_PROFILE_REFUSALS.priceAtLeast, HOST_PROFILE_REFUSALS.priceUpTo]);
    expect([HOST_PROFILE_WORDS.pricePerMinute, HOST_PROFILE_WORDS.priceTakenAs]).toEqual([lines.perMinute, lines.takenAs]);
  });
});
