/**
 * The line under a price field works its amounts out on the device (home/fee-line.ts). They must be the server's,
 * to the cent: `splitCharge` (./pricing.ts) and `feeParts` (./fee-parts.ts).
 */
import { describe, expect, it, vi } from "vitest";

// (The server's reading of a typed price stands in a file that also reads the database; nothing is read here.)
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { feeLineAt, feeLineTyped, typedPriceCents, type FeeLine } from "@/lib/home/fee-line";
import { moneyText } from "@/lib/home/money";
import { feeParts } from "./fee-parts";
import { FEE_TERMS } from "./fee-terms";
import { feeWordsViewFor, signUpFeeLines, signUpOwnMoneyLinesSaid } from "./pay-way";
import { priceCents } from "@/lib/profiles/hosting-steps";
import { DEFAULT_FEE_TERMS, splitCharge } from "./pricing";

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
    for (const typed of ["20", "20.5", "20,50", "7,5", "1", "0.5", "9999999.99"]) expect(typedPriceCents(typed), typed).toBe(priceCents(typed));
    const line = signUpOwnMoneyLinesSaid(FEE_TERMS).BE;
    expect(feeLineTyped(line, "")).toBeNull();
    expect(feeLineTyped(null, "20")).toBeNull();
    expect(feeLineTyped(undefined, "20")).toBeNull();
    expect(feeLineTyped(line, "20")).toBe(feeLineAt(line, 2000));
    // Every blank of the sentence is filled: none is left standing in what she reads.
    expect(feeLineTyped(line, "20")).not.toMatch(/[{}]/);
  });
});
