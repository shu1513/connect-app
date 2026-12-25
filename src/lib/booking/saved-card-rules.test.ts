import { describe, expect, it } from "vitest";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { cardExpired, cardExpires, cardLabel, cardsShown } from "./saved-card-rules";

const at = new Date("2026-12-15T12:00:00Z");
const card = (id: string, expMonth: number, expYear: number, brand = "visa", last4 = "4242") => ({ id, brand, last4, expMonth, expYear });

describe("a saved card", () => {
  it("is named by its brand and last four digits", () => {
    expect(cardLabel(SMALL_WORDS, { brand: "visa", last4: "4242" }, "en")).toBe("Visa ending 4242");
    expect(cardLabel(SMALL_WORDS, { brand: "amex", last4: "0005" }, "en")).toBe("American Express ending 0005");
    expect(cardLabel(SMALL_WORDS, { brand: "something_new", last4: "1111" }, "en")).toBe("Card ending 1111");
  });

  it("says its last month as 08/29", () => {
    expect(cardExpires({ expMonth: 8, expYear: 2029 })).toBe("08/29");
  });

  it("can be used to the end of the month on it", () => {
    expect(cardExpired({ expMonth: 12, expYear: 2026 }, at)).toBe(false);
    expect(cardExpired({ expMonth: 11, expYear: 2026 }, at)).toBe(true);
    expect(cardExpired({ expMonth: 1, expYear: 2027 }, at)).toBe(false);
    expect(cardExpired({ expMonth: 12, expYear: 2025 }, at)).toBe(true);
  });

  it("the card used first is the first in the list that has not expired", () => {
    const shown = cardsShown(SMALL_WORDS, [card("a", 11, 2026), card("b", 8, 2029), card("c", 1, 2028)], at, "en");
    expect(shown.map((one) => [one.id, one.expired, one.first])).toEqual([
      ["a", true, false],
      ["b", false, true],
      ["c", false, false],
    ]);
  });

  it("with only expired cards none is used first", () => {
    expect(cardsShown(SMALL_WORDS, [card("a", 11, 2026)], at, "en").some((one) => one.first)).toBe(false);
  });
});
