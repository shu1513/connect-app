import { describe, expect, it } from "vitest";
import { figureFrom, moneyOfReader } from "./figure";

const LIST = { day: "2026-12-24", rates: { eur: 1, usd: 1.0695, aud: 1.6412, gbp: 0.83718, jpy: 173.21 } };
const NOW = new Date("2026-12-27T12:00:00Z");
const headers = (country: string | null) => ({ get: (name: string) => (name === "cf-ipcountry" ? country : null) });

describe("the rough figure for one reader (plans/182, part 13)", () => {
  it("writes the figure in the reader's money, and nothing when the moneys are the same", () => {
    expect(figureFrom("usd", LIST, NOW)(8000, "aud")).toBe("US$52");
    expect(figureFrom("gbp", LIST, NOW)(8000, "aud")).toBe("£41");
    expect(figureFrom("aud", LIST, NOW)(5000, "usd")).toBe("A$77");
    expect(figureFrom("aud", LIST, NOW)(5000, undefined)).toBe("A$77");
    expect(figureFrom("aud", LIST, NOW)(8000, "aud")).toBeNull();
    expect(figureFrom("usd", LIST, NOW)(5000, undefined)).toBeNull();
  });

  it("writes nothing with no list, a list older than a week, or a reader whose money is not known", () => {
    expect(figureFrom("usd", null, NOW)(8000, "aud")).toBeNull();
    expect(figureFrom(null, LIST, NOW)(8000, "aud")).toBeNull();
    expect(figureFrom("usd", LIST, new Date("2027-01-01T12:00:00Z"))(8000, "aud")).toBeNull();
    expect(figureFrom("usd", LIST, new Date("2026-12-31T12:00:00Z"))(8000, "aud")).toBe("US$52");
  });

  it("a reader whose own money the list does not have reads US dollars (decision 13), and nothing for a US-dollar price", () => {
    expect(figureFrom("zar", LIST, NOW)(8000, "aud")).toBe("US$52");
    expect(figureFrom("zar", LIST, NOW)(5000, "usd")).toBeNull();
  });

  it("never throws while a page is drawn: a row whose rates are no list at all gives no figure", () => {
    expect(figureFrom("usd", { day: "2026-12-24", rates: null as never }, NOW)(8000, "aud")).toBeNull();
    expect(figureFrom("usd", { day: "2026-12-24", rates: "none" as never }, NOW)(8000, "aud")).toBeNull();
    expect(figureFrom("usd", { day: "not a day", rates: LIST.rates }, NOW)(8000, "aud")).toBeNull();
  });

  it("takes the reader's money from the saved time zone first, then from the network", () => {
    expect(moneyOfReader({ timeZone: "Australia/Sydney", headers: headers("US") })).toBe("aud");
    expect(moneyOfReader({ timeZone: null, headers: headers("GB") })).toBe("gbp");
    expect(moneyOfReader({ timeZone: "America/New_York", headers: headers(null) })).toBe("usd");
    expect(moneyOfReader({ timeZone: null, headers: headers(null) })).toBeNull();
  });
});
