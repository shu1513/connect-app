import { describe, expect, it } from "vitest";
import { readerCurrency } from "./reader-currency";
import { parseDayRates } from "./rules";
import { BANK_FILE } from "./sample-file";

describe("the money a reader thinks in (plans/182, part 13 and decision 13)", () => {
  it("is his country's own where the bank's list has it", () => {
    expect(readerCurrency("US")).toBe("usd");
    expect(readerCurrency("AU")).toBe("aud");
    expect(readerCurrency("GB")).toBe("gbp");
    expect(readerCurrency("JP")).toBe("jpy");
    expect(readerCurrency("HU")).toBe("huf");
    expect(readerCurrency("SG")).toBe("sgd");
    expect(readerCurrency("NZ")).toBe("nzd");
    expect(readerCurrency("HK")).toBe("hkd");
    expect(readerCurrency("CA")).toBe("cad");
    expect(readerCurrency("CH")).toBe("chf");
    expect(readerCurrency("LI")).toBe("chf");
  });

  it("is the euro in every country that uses it", () => {
    for (const country of ["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"]) expect(readerCurrency(country), country).toBe("eur");
  });

  it("is US dollars in a known country whose money the list does not have", () => {
    expect(readerCurrency("AE")).toBe("usd");
    expect(readerCurrency("NG")).toBe("usd");
    expect(readerCurrency("AR")).toBe("usd");
    expect(readerCurrency("GI")).toBe("usd");
  });

  it("is nothing when the country is not known", () => {
    expect(readerCurrency(null)).toBeNull();
    expect(readerCurrency("")).toBeNull();
    expect(readerCurrency("XX")).toBeNull();
    expect(readerCurrency("au")).toBeNull();
    expect(readerCurrency("AUS")).toBeNull();
    expect(readerCurrency("T1")).toBeNull();
  });

  it("names only moneys the bank's file has a rate for, and every one of them", () => {
    const onTheList = new Set(Object.keys(parseDayRates(BANK_FILE)?.rates ?? {}));
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const named = new Set(letters.flatMap((first) => letters.map((second) => readerCurrency(first + second))));
    named.delete(null);
    expect([...named].filter((money) => !onTheList.has(money ?? ""))).toEqual([]);
    expect([...onTheList].filter((money) => !named.has(money))).toEqual([]);
  });
});
