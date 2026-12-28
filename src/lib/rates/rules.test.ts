import { describe, expect, it } from "vitest";
import { roughMoneyText } from "@/lib/home/money";
import { aboutIn, daysOld, parseDayRates } from "./rules";
import { BANK_FILE } from "./sample-file";

describe("reading the bank's daily file (plans/182, part 13)", () => {
  it("a file in the real shape gives the day and every money's units for one euro, the euro added as 1", () => {
    const found = parseDayRates(BANK_FILE);
    expect(found?.day).toBe("2026-12-24");
    expect(Object.keys(found?.rates ?? {})).toHaveLength(30);
    expect(found?.rates).toMatchObject({ eur: 1, usd: 1.0695, jpy: 173.21, gbp: 0.83718, aud: 1.6412, idr: 17842.5 });
    // Double marks and other spacing are the same file.
    expect(parseDayRates(BANK_FILE.replaceAll("'", '"').replaceAll("\n\t\t\t", " "))).toEqual(found);
  });

  it("a broken file is refused whole", () => {
    expect(parseDayRates("")).toBeNull();
    expect(parseDayRates("<html><body>Service unavailable</body></html>")).toBeNull();
    expect(parseDayRates('{"rates":{"USD":1.0695}}')).toBeNull();
    // Cut off in the middle: too few moneys.
    expect(parseDayRates(BANK_FILE.slice(0, BANK_FILE.indexOf("<Cube currency='PLN'")))).toBeNull();
    // A line that starts like a money's line and cannot be read.
    expect(parseDayRates(BANK_FILE.replace("rate='24.335'", "rate='24,335'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='24.335'", "rate='-24.335'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='24.335'", "rate='1e5'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='24.335'", "rate=''"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("currency='CZK'", "currency='czk'"))).toBeNull();
    // A money named twice.
    expect(parseDayRates(BANK_FILE.replace("currency='CZK'", "currency='JPY'"))).toBeNull();
    // Far longer than the real file.
    expect(parseDayRates(BANK_FILE + " ".repeat(100_000))).toBeNull();
  });

  it("a file cut short after enough moneys, or with a hidden part, is refused", () => {
    // Cut off after the twentieth money: every line that is there reads well, and the file is still not whole.
    const at = BANK_FILE.indexOf("<Cube currency='INR'");
    expect(at).toBeGreaterThan(0);
    expect((BANK_FILE.slice(0, at).match(/<Cube\s+currency=/g) ?? []).length).toBeGreaterThanOrEqual(20);
    expect(parseDayRates(BANK_FILE.slice(0, at))).toBeNull();
    // A line inside a comment is not meant, and must not be read.
    expect(parseDayRates(BANK_FILE.replace("<Cube currency='USD' rate='1.0695'/>", "<!-- <Cube currency='USD' rate='1.25'/> --><Cube rate='1.0695' currency='USD'/>"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("<gesmes:Envelope", '<!DOCTYPE x [<!ENTITY a "b">]><gesmes:Envelope'))).toBeNull();
  });

  it("a US dollar rate no euro ever had is refused, with no earlier list to compare with", () => {
    expect(parseDayRates(BANK_FILE.replace("rate='1.0695'", "rate='106.95'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='1.0695'", "rate='0.10695'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='1.0695'", "rate='1.45'"))?.rates.usd).toBe(1.45);
  });

  it("a list of a day that has not come gives no figure", () => {
    const list = parseDayRates(BANK_FILE);
    expect(list).not.toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", list, new Date("2026-12-23T12:00:00Z"))).toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", list, new Date("2026-12-24T00:30:00Z"))).toEqual({ whole: 52, currency: "usd" });
  });

  it("a file without a real day is refused, and so is one with two days", () => {
    expect(parseDayRates(BANK_FILE.replace("time='2026-12-24'", "time='2026-02-30'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("time='2026-12-24'", "time='2026-13-01'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("time='2026-12-24'", "time='yesterday'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("<Cube time='2026-12-24'>", "<Cube>"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("</Cube>\n\t</Cube>", "</Cube>\n\t\t<Cube time='2026-12-23'>\n\t\t</Cube>\n\t</Cube>"))).toBeNull();
  });

  it("a rate of 0 refuses the file", () => {
    expect(parseDayRates(BANK_FILE.replace("rate='173.21'", "rate='0'"))).toBeNull();
    expect(parseDayRates(BANK_FILE.replace("rate='173.21'", "rate='0.000'"))).toBeNull();
  });

  it("a file without the US dollar is refused", () => {
    expect(parseDayRates(BANK_FILE.replace("\t\t\t<Cube currency='USD' rate='1.0695'/>\n", ""))).toBeNull();
    // The same file without another money is still read: 28 moneys are enough.
    expect(parseDayRates(BANK_FILE.replace("\t\t\t<Cube currency='ZAR' rate='19.4136'/>\n", ""))?.rates.zar).toBeUndefined();
  });
});

describe("the rough figure (plans/182, part 13)", () => {
  const list = { day: "2026-12-24", rates: { eur: 1, usd: 1.0695, aud: 1.6412, gbp: 0.83718, jpy: 173.21, huf: 391.05 } };
  const now = new Date("2026-12-27T09:00:00Z");
  const about = (cents: number, currency: string, to: string) => {
    const figure = aboutIn({ cents, currency }, to, list, now);
    return figure && roughMoneyText(figure.whole, figure.currency);
  };

  it("the plan's examples", () => {
    expect(about(8000, "aud", "usd")).toBe("US$52");
    expect(about(8000, "aud", "gbp")).toBe("£41");
    expect(about(5000, "usd", "aud")).toBe("A$77");
    expect(about(5000, "usd", "jpy")).toBe("¥8,098");
    expect(aboutIn({ cents: 8000, currency: "AUD" }, "USD", list, now)).toEqual({ whole: 52, currency: "usd" });
  });

  it("the same money has no figure: the price stands alone", () => {
    expect(about(8000, "aud", "aud")).toBeNull();
    expect(about(8000, "AUD", "aud")).toBeNull();
    expect(about(5000, "usd", "USD")).toBeNull();
  });

  it("a money without a rate has no figure, whichever side it is on, and neither has a list that is not there", () => {
    expect(about(8000, "aud", "sgd")).toBeNull();
    expect(about(8000, "sgd", "usd")).toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", null, now)).toBeNull();
    // A rate that is no number above nothing counts as missing, and so do letters that are no money at all.
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "1.07" as unknown as number]) {
      expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", { day: list.day, rates: { ...list.rates, usd: bad } }, now)).toBeNull();
      expect(aboutIn({ cents: 8000, currency: "usd" }, "aud", { day: list.day, rates: { ...list.rates, usd: bad } }, now)).toBeNull();
    }
    expect(about(8000, "aud", "constructor")).toBeNull();
    expect(about(8000, "toString", "usd")).toBeNull();
  });

  it("a list is believed for seven days after the day it names, and not on the eighth", () => {
    const at = (moment: string) => aboutIn({ cents: 8000, currency: "aud" }, "usd", list, new Date(moment))?.whole ?? null;
    expect(at("2026-12-24T15:10:00Z")).toBe(52);
    expect(at("2026-12-31T00:00:00Z")).toBe(52);
    // Exactly seven days: the whole of the seventh day still counts.
    expect(at("2026-12-31T23:59:59Z")).toBe(52);
    expect(at("2027-01-01T00:00:00Z")).toBeNull();
    expect(at("2027-01-01T12:00:00Z")).toBeNull();
    // The day as the database may hand it over, and a day that is none.
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", { ...list, day: new Date("2026-12-24T00:00:00Z") }, new Date("2026-12-31T12:00:00Z"))?.whole).toBe(52);
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", { ...list, day: new Date("2026-12-24T00:00:00Z") }, new Date("2027-01-01T12:00:00Z"))).toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", { ...list, day: "no day" }, now)).toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", { ...list, day: new Date(Number.NaN) }, now)).toBeNull();
    expect(aboutIn({ cents: 8000, currency: "aud" }, "usd", list, new Date(Number.NaN))).toBeNull();
    expect(daysOld("2026-12-24", new Date("2026-12-31T23:59:59Z"))).toBe(7);
    expect(daysOld("2026-12-24", new Date("2026-12-23T23:59:59Z"))).toBe(-1);
  });

  it("an amount above nothing is never about 0, and nothing or less has no figure", () => {
    expect(about(1, "usd", "gbp")).toBe("£1");
    expect(about(1, "aud", "usd")).toBe("US$1");
    expect(about(40, "aud", "usd")).toBe("US$1");
    expect(about(0, "aud", "usd")).toBeNull();
    expect(about(-8000, "aud", "usd")).toBeNull();
    expect(about(Number.NaN, "aud", "usd")).toBeNull();
  });

  it("the yen has no cents and the forint has: both come out right, on either side", () => {
    // 8,098 yen are 8,098 units, not 80.98.
    expect(about(8098, "jpy", "usd")).toBe("US$50");
    expect(about(8098, "jpy", "huf")).toBe("HUF 18,283");
    // 5,000 forints arrive as 500000, in hundredths: about 12.79 euros.
    expect(about(500_000, "huf", "usd")).toBe("US$14");
    expect(about(500_000, "huf", "jpy")).toBe("¥2,215");
    expect(about(5000, "usd", "huf")).toBe("HUF 18,282");
  });
});
