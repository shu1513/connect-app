import { describe, expect, it } from "vitest";
import { amountCut } from "./ready-amount";

describe("the ready amount, cut out of its sentence", () => {
  it("is found where the sentence holds it", () => {
    expect(amountCut("Ready to collect: $94.80", "$94.80")).toEqual({ before: "Ready to collect: ", amount: "$94.80", after: "" });
    // A language that says the amount first, and two moneys said as one amount.
    expect(amountCut("$5.00 BEREIT", "$5.00")).toEqual({ before: "", amount: "$5.00", after: " BEREIT" });
    expect(amountCut("Ready to collect: $5.00 + €3.00", "$5.00 + €3.00")).toEqual({ before: "Ready to collect: ", amount: "$5.00 + €3.00", after: "" });
  });

  it("cuts nothing without an amount, or with one the sentence does not hold", () => {
    expect(amountCut("Ready to collect: $94.80", null)).toBeNull();
    expect(amountCut("Ready to collect: $94.80", undefined)).toBeNull();
    expect(amountCut("Ready to collect: $94.80", "")).toBeNull();
    expect(amountCut("Ready to collect: $94.80", "$12.00")).toBeNull();
  });
});
