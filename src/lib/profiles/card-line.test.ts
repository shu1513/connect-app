import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/home/languages";
import { cardPriceLine } from "./card-line";

// Leo: $40.00 per 15 minutes, and he offers 30 minutes and 1 hour. He sells no call of 15 minutes.
const leo = { pricePer15Cents: 4000, priceCurrency: "usd", lengths: "30,60" };

describe("the price line of a host's card (plans/194, part 1)", () => {
  it("says her shortest call and what it costs, in her own money", () => {
    expect(cardPriceLine(leo, "en")).toBe("$80.00 for 30 minutes");
    expect(cardPriceLine({ ...leo, lengths: "15,30,60" }, "en")).toBe("$40.00 for 15 minutes");
    expect(cardPriceLine({ ...leo, lengths: null }, "en")).toBe("$40.00 for 15 minutes");
    expect(cardPriceLine({ ...leo, priceCurrency: "aud" }, "en")).toBe("A$80.00 for 30 minutes");
    expect(cardPriceLine({ ...leo, pricePer15Cents: 0 }, "en")).toBe("Free calls");
  });

  it("is never half one language and half another: the length is English while the sentence waits in English", () => {
    for (const { code } of LANGUAGES) {
      // (Arabic sets an English sentence between two marks that keep its direction: they are not words.)
      const line = cardPriceLine(leo, code).replace(/[\u2066\u2069]/g, "");
      expect(line.includes(" for ") ? line : "translated", code).toBe(line.includes(" for ") ? "$80.00 for 30 minutes" : "translated");
      expect(line, code).toContain("$80.00");
      expect(line, code).not.toContain("15");
    }
  });
});
