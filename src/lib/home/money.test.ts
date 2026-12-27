import { describe, expect, it } from "vitest";
import { moneyText, placesOf } from "./money";

describe("an amount as it is written (plans/61; plans/182, part 1)", () => {
  it("in US dollars it is written exactly as it always was, and that is what an amount without a money is", () => {
    expect(moneyText(1333)).toBe("$13.33");
    expect(moneyText(6871651)).toBe("$68,716.51");
    expect(moneyText(-500)).toBe("-$5.00");
    expect(moneyText(0)).toBe("$0.00");
    expect(moneyText(5)).toBe("$0.05");
    expect(moneyText(100_000)).toBe("$1,000.00");
    expect(moneyText(1333, "usd")).toBe("$13.33");
    expect(moneyText(-500, "USD")).toBe("-$5.00");
  });

  it("a part of a cent is rounded to the nearest cent", () => {
    expect(moneyText(1333.4)).toBe("$13.33");
    expect(moneyText(1333.5)).toBe("$13.34");
    expect(moneyText(7999.6, "aud")).toBe("A$80.00");
  });

  it("an amount in another money says whose it is", () => {
    expect(moneyText(8000, "aud")).toBe("A$80.00");
    expect(moneyText(100_000, "aud")).toBe("A$1,000.00");
    expect(moneyText(-172, "aud")).toBe("-A$1.72");
    expect(moneyText(3105, "nzd")).toBe("NZ$31.05");
    expect(moneyText(14630, "hkd")).toBe("HK$146.30");
    expect(moneyText(2510, "cad")).toBe("CA$25.10");
    expect(moneyText(1402, "gbp")).toBe("£14.02");
    expect(moneyText(1402, "eur")).toBe("€14.02");
  });

  it("a money without a mark of its own is written with its three letters", () => {
    expect(moneyText(2510, "sgd")).toBe("SGD 25.10");
    expect(moneyText(1402, "chf")).toBe("CHF 14.02");
    expect(moneyText(-1402, "sek")).toBe("-SEK 14.02");
  });

  it("the yen has no cents: the amount is whole yen", () => {
    expect(moneyText(2744, "jpy")).toBe("¥2,744");
    expect(moneyText(-150_000, "JPY")).toBe("-¥150,000");
    expect(placesOf("jpy")).toBe(0);
    expect(placesOf("aud")).toBe(2);
    expect(placesOf("USD")).toBe(2);
  });

  it("is written the same way as a browser's own American writing of that money, so nothing a host already reads changes", () => {
    const american = (amount: number, currency: string) =>
      new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(amount / 10 ** placesOf(currency)).replace(/\u00a0/g, " ");
    // The moneys of the countries a host can be based in (src/lib/profiles/currency-words.ts).
    for (const currency of ["usd", "aud", "nzd", "hkd", "sgd", "jpy", "gbp", "eur", "cad", "chf", "czk", "dkk", "nok", "pln", "ron", "sek"]) {
      for (const amount of [0, 5, 2831, 100_000, 6_871_651, -172]) {
        expect(moneyText(amount, currency), `${amount} ${currency}`).toBe(american(amount, currency));
      }
    }
  });

  it("the forint is counted as Stripe counts it, in hundredths, though a browser writes it without any", () => {
    // Stripe gives a forint amount in hundredths of a forint, like cents (docs.stripe.com/currencies, "Special
    // cases"). 5,000 forints arrive as 500000: written with the device's own rule that would read "HUF 500,000".
    expect(placesOf("huf")).toBe(2);
    expect(moneyText(500_000, "huf")).toBe("HUF 5,000.00");
    // The same for the Icelandic króna and the Ugandan shilling; the won is counted whole, like the yen.
    expect(placesOf("isk")).toBe(2);
    expect(placesOf("ugx")).toBe(2);
    expect(placesOf("krw")).toBe(0);
  });
});
