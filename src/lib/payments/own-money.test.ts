import { describe, expect, it } from "vitest";
import { inOwnMoney, ownMoneySum, ownMoneyText, placesOf, ratePerDollar, withOwnMoney } from "./own-money";

describe("a share in the host's own money (plans/78, piece 2d)", () => {
  it("is written in that money's own unit: cents for most, whole yen for Japan", () => {
    expect(ownMoneyText({ amount: 2831, currency: "aud" })).toBe("A$28.31");
    expect(ownMoneyText({ amount: 2744, currency: "jpy" })).toBe("¥2,744");
    expect(ownMoneyText({ amount: 1402, currency: "gbp" })).toBe("£14.02");
    expect(ownMoneyText({ amount: 3105, currency: "nzd" })).toBe("NZ$31.05");
    expect(ownMoneyText({ amount: 14630, currency: "hkd" })).toBe("HK$146.30");
    expect(ownMoneyText({ amount: 2510, currency: "sgd" })).toBe("SGD 25.10");
    expect(ownMoneyText({ amount: -172, currency: "aud" })).toBe("-A$1.72");
  });

  it("the exchange rate is said per US dollar, also for a money without cents", () => {
    // Stripe gives the rate between the smallest units: a US cent became 1.5187 Australian cents, or 1.60836 yen.
    expect(ratePerDollar(1.5187, "aud")).toBe("1.5187");
    expect(ratePerDollar(1.60836, "jpy")).toBe("160.836");
    expect(ratePerDollar(0.772509, "gbp")).toBe("0.772509");
    expect(placesOf("jpy")).toBe(0);
    expect(placesOf("hkd")).toBe(2);
  });

  it("the 25-cent collection charge in the host's own money, at the rate of one payment", () => {
    // $20.00 became 3,042 Australian cents, or 3,218 yen.
    expect(inOwnMoney(25, { chargedCents: 2000, arrivedAmount: 3042 })).toBe(38);
    expect(inOwnMoney(25, { chargedCents: 2000, arrivedAmount: 3218 })).toBe(40);
    // Never nothing for an amount above nothing, and nothing for nothing.
    expect(inOwnMoney(1, { chargedCents: 2000, arrivedAmount: 1000 })).toBe(1);
    expect(inOwnMoney(0, { chargedCents: 2000, arrivedAmount: 3042 })).toBe(0);
  });

  it("stands in brackets after the dollars, and only where there is one", () => {
    expect(withOwnMoney("$18.72", { amount: 2831, currency: "aud" })).toBe("$18.72 (A$28.31)");
    expect(withOwnMoney("$18.72", null)).toBe("$18.72");
  });

  it("is added up only when every share has one, all in the same money", () => {
    expect(ownMoneySum([{ own: { amount: 2831, currency: "aud" } }, { own: { amount: 169, currency: "aud" } }])).toEqual({ amount: 3000, currency: "aud" });
    expect(ownMoneySum([{ own: { amount: 2831, currency: "aud" } }, { own: null }])).toBeNull();
    expect(ownMoneySum([{ own: { amount: 2831, currency: "aud" } }, { own: { amount: 100, currency: "nzd" } }])).toBeNull();
    expect(ownMoneySum([])).toBeNull();
  });
});
