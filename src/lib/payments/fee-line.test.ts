/**
 * The line under a price field works its amounts out on the device (home/fee-line.ts). They must be the server's,
 * to the cent: `splitCharge` (./pricing.ts) and `feeParts` (./fee-parts.ts).
 */
import { describe, expect, it } from "vitest";
import { feeLineAt, feeLineTyped, typedPriceCents, type FeeLine } from "@/lib/home/fee-line";
import { moneyText } from "@/lib/home/money";
import { feeParts } from "./fee-parts";
import { FEE_TERMS } from "./fee-terms";
import { feeWordsViewFor, signUpFeeLines, signUpOwnMoneyLinesSaid } from "./pay-way";
import { splitCharge } from "./pricing";

describe("the fee line that follows a typed price", () => {
  const bare = (line: FeeLine): FeeLine => ({ ...line, text: "{price}|{share}|{hostingFee}|{stripeFee}" });

  it("has the server's amounts for every country, in US dollars and in its own money, at many prices", () => {
    const all: Array<[string, FeeLine]> = [...Object.entries(signUpFeeLines()), ...Object.entries(signUpOwnMoneyLinesSaid(FEE_TERMS))];
    expect(all.length).toBeGreaterThan(60);
    for (const [code, line] of all) {
      const terms = feeWordsViewFor(code, line.currency === "usd" ? undefined : (line.currency as never))!.terms;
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
    expect(typedPriceCents(".5")).toBe(50);
    expect(typedPriceCents("19.999")).toBe(2000);
    for (const none of ["", " ", "0", "0.00", "abc", "-5", "1e3", "2.3.4", "."]) expect(typedPriceCents(none), none).toBeNull();
    const line = signUpOwnMoneyLinesSaid(FEE_TERMS).BE;
    expect(feeLineTyped(line, "")).toBeNull();
    expect(feeLineTyped(null, "20")).toBeNull();
    expect(feeLineTyped(undefined, "20")).toBeNull();
    expect(feeLineTyped(line, "20")).toBe(feeLineAt(line, 2000));
    // Every blank of the sentence is filled: none is left standing in what she reads.
    expect(feeLineTyped(line, "20")).not.toMatch(/[{}]/);
  });
});
