import { describe, expect, it } from "vitest";
import { moneyMark, moneysText, moneyText, placesOf, roughMoneyText, sumByMoney } from "./money";

describe("the mark an amount begins with, as it stands inside a price field", () => {
  it("is the one `moneyText` writes: \"$\", \"A$\"; a money with no mark is its code", () => {
    expect(moneyMark()).toBe("$");
    expect(moneyMark("usd")).toBe("$");
    expect(moneyMark("AUD")).toBe("A$");
    expect(moneyMark("sgd")).toBe("SGD");
    for (const one of ["usd", "aud", "gbp", "eur"]) expect(moneyText(100, one).startsWith(moneyMark(one))).toBe(true);
  });
});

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
    // As it always was at the edge of nothing: the sign is the amount's own.
    expect(moneyText(-0.5)).toBe("-$0.00");
    expect(moneyText(-1.5)).toBe("-$0.01");
    expect(moneyText(-0)).toBe("$0.00");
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
    // Letters that are no money at all are written the same plain way, never as something of the language's own.
    expect(moneyText(1402, "constructor")).toBe("CONSTRUCTOR 14.02");
  });

  it("the yen has no cents: the amount is whole yen", () => {
    expect(moneyText(2744, "jpy")).toBe("¥2,744");
    expect(moneyText(-150_000, "JPY")).toBe("-¥150,000");
    expect(placesOf("jpy")).toBe(0);
    expect(placesOf("aud")).toBe(2);
    expect(placesOf("USD")).toBe(2);
  });

  /** A host's own money as it was written before plan 182: by the device's own American writing, places and all. */
  const before = (amount: number, currency: string) => {
    const format = new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() });
    return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2)).replace(/\u00a0/g, " ");
  };

  it("is written as it was before, for the money of every country a host can be based in but one", () => {
    // (src/lib/profiles/currency-words.ts, and US dollars. The forint is the one: the next test.)
    for (const currency of ["usd", "aud", "nzd", "hkd", "sgd", "jpy", "gbp", "eur", "cad", "chf", "czk", "dkk", "nok", "pln", "ron", "sek"]) {
      for (const amount of [0, 5, 2831, 100_000, 6_871_651, -172]) {
        expect(moneyText(amount, currency), `${amount} ${currency}`).toBe(before(amount, currency));
      }
    }
  });

  it("the forint is counted as Stripe counts it, in hundredths: the one amount that reads differently, because it was wrong", () => {
    // Stripe gives a forint amount in hundredths of a forint, like cents (docs.stripe.com/currencies, "Special
    // cases"): 5,000 forints arrive as 500000. The device's own writing took that for 500,000 forints.
    expect(before(500_000, "huf")).toBe("HUF 500,000");
    expect(placesOf("huf")).toBe(2);
    expect(moneyText(500_000, "huf")).toBe("HUF 5,000.00");
    // The same for the Icelandic króna and the Ugandan shilling; the won is counted whole, like the yen.
    expect(placesOf("isk")).toBe(2);
    expect(placesOf("ugx")).toBe(2);
    expect(placesOf("krw")).toBe(0);
  });
});

describe("amounts added up by their money (plans/182, rule 4; part 12)", () => {
  it("one money is one sum, written as one amount always was", () => {
    const sums = sumByMoney([{ cents: 5000 }, { cents: 7000, currency: "usd" }, { cents: 0, currency: null }]);
    expect(sums).toEqual([{ currency: "usd", cents: 12000 }]);
    expect(moneysText(sums)).toBe("$120.00");
  });

  it("two moneys are never added: each has its sum, the host's money of today first", () => {
    const calls = [{ cents: 2936, currency: "usd" }, { cents: 5000, currency: "AUD" }, { cents: 2678, currency: "aud" }];
    expect(sumByMoney(calls)).toEqual([{ currency: "aud", cents: 7678 }, { currency: "usd", cents: 2936 }]);
    expect(moneysText(sumByMoney(calls, "usd"))).toBe("$29.36 + A$76.78");
    expect(moneysText(sumByMoney(calls, "aud"))).toBe("A$76.78 + $29.36");
    // The same order whatever came first.
    expect(sumByMoney([...calls].reverse(), "usd")).toEqual(sumByMoney(calls, "usd"));
  });

  it("a money that comes to nothing is left out, and nothing at all is written in the money that is named", () => {
    expect(sumByMoney([{ cents: 500, currency: "aud" }, { cents: -500, currency: "aud" }, { cents: 100 }])).toEqual([{ currency: "usd", cents: 100 }]);
    expect(moneysText([])).toBe("$0.00");
    expect(moneysText(sumByMoney([]), "aud")).toBe("A$0.00");
  });
});

describe("the rough figure beside a price in another money (plans/182, part 13)", () => {
  it("is a whole amount that always says whose money it is, US dollars too", () => {
    expect(roughMoneyText(52, "usd")).toBe("US$52");
    expect(roughMoneyText(77, "aud")).toBe("A$77");
    expect(roughMoneyText(41, "gbp")).toBe("£41");
    expect(roughMoneyText(41, "eur")).toBe("€41");
    expect(roughMoneyText(8098, "jpy")).toBe("¥8,098");
    expect(roughMoneyText(68, "sgd")).toBe("SGD 68");
    expect(roughMoneyText(52, "USD")).toBe("US$52");
    // `moneyText` itself still writes a US dollar amount with a plain "$".
    expect(moneyText(5200)).toBe("$52.00");
  });

  it("has a mark at every thousand, as every amount has, and never cents", () => {
    expect(roughMoneyText(1_234_567, "usd")).toBe("US$1,234,567");
    expect(roughMoneyText(18_250, "huf")).toBe("HUF 18,250");
    expect(roughMoneyText(1, "nzd")).toBe("NZ$1");
    expect(roughMoneyText(51.6, "cad")).toBe("CA$52");
  });
});
