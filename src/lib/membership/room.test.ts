import { describe, expect, it } from "vitest";
import { hostMinutesInFourWeeks, placesKept, priceFloorOf } from "./rules";

const at = (iso: string) => new Date(iso);

describe("what a host's weekly hours offer in four weeks", () => {
  it("is the week's total times four", () => {
    expect(hostMinutesInFourWeeks([{ weekday: 1, startMinute: 540, endMinute: 600 }])).toBe(240);
    expect(
      hostMinutesInFourWeeks([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 3, startMinute: 1080, endMinute: 1440 },
      ]),
    ).toBe((180 + 360) * 4);
  });
  it("does not count two stretches that overlap twice", () => {
    expect(
      hostMinutesInFourWeeks([
        { weekday: 2, startMinute: 540, endMinute: 660 },
        { weekday: 2, startMinute: 600, endMinute: 720 },
        { weekday: 2, startMinute: 600, endMinute: 630 },
      ]),
    ).toBe(180 * 4);
  });
  it("is no room at all without weekly hours", () => {
    expect(hostMinutesInFourWeeks([])).toBe(0);
    expect(hostMinutesInFourWeeks([{ weekday: 1, startMinute: 600, endMinute: 600 }])).toBe(0);
  });
});

describe("who keeps their place at a renewal", () => {
  const older = { id: "a", since: at("2026-01-01T00:00:00Z"), minutes: 360 };
  const newer = { id: "b", since: at("2026-06-01T00:00:00Z"), minutes: 120 };
  it("gives the longest-standing members who fit a place", () => {
    expect([...placesKept({ hostMinutes: 480, members: [newer, older] })]).toEqual(["a", "b"]);
    expect([...placesKept({ hostMinutes: 360, members: [newer, older] })]).toEqual(["a"]);
  });
  it("lets a newer member with less time stay when an older one no longer fits (the rulebook's example)", () => {
    // Room for 4 hours, an older member at 6 hours and a newer one at 2: the newer one stays, in either order.
    expect([...placesKept({ hostMinutes: 240, members: [older, newer] })]).toEqual(["b"]);
    expect([...placesKept({ hostMinutes: 240, members: [newer, older] })]).toEqual(["b"]);
  });
  it("gives the same answer for members who joined at the same moment", () => {
    const twin = { id: "c", since: older.since, minutes: 360 };
    expect([...placesKept({ hostMinutes: 360, members: [twin, older] })]).toEqual(["a"]);
    expect([...placesKept({ hostMinutes: 360, members: [older, twin] })]).toEqual(["a"]);
  });
  it("keeps nobody without hours", () => {
    expect(placesKept({ hostMinutes: 0, members: [older, newer] }).size).toBe(0);
  });
});

describe("the lowest regular price a host may have", () => {
  const usdOffer = { on: true, pricePer15Cents: 1500, currency: "usd" };
  it("is her member price while her membership is on, or the highest price of an open month", () => {
    expect(priceFloorOf(usdOffer, [])).toBe(1500);
    expect(priceFloorOf(usdOffer, [{ price: 2000, currency: "usd" }, { price: 1200, currency: "usd" }])).toBe(2000);
    expect(priceFloorOf({ ...usdOffer, on: false }, [{ price: 1200, currency: "usd" }])).toBe(1200);
    expect(priceFloorOf(undefined, [])).toBe(0);
  });
  it("in one money is the same whether the money is named or not", () => {
    const months = [{ price: 2000, currency: "usd" }, { price: 1200, currency: "usd" }];
    expect(priceFloorOf(usdOffer, months, "usd")).toBe(priceFloorOf(usdOffer, months));
  });
  // Tom moved from Sydney to London (plans/182, part 11): Mia's month at A$20.00 still runs, and he types US$15.00.
  it("Mia's running month at A$20.00 does not hold Tom's new US dollar price up", () => {
    const miasMonth = [{ price: 2000, currency: "aud" }];
    expect(priceFloorOf({ on: false, pricePer15Cents: 2000, currency: "aud" }, miasMonth, "usd")).toBe(0);
    // Nor does a member price that is still on in the old money.
    expect(priceFloorOf({ on: true, pricePer15Cents: 2000, currency: "aud" }, miasMonth, "usd")).toBe(0);
  });
  it("while a month in the money being judged still does, beside hers", () => {
    expect(priceFloorOf(usdOffer, [{ price: 2000, currency: "aud" }, { price: 1800, currency: "usd" }], "usd")).toBe(1800);
    expect(priceFloorOf(usdOffer, [{ price: 2000, currency: "aud" }], "usd")).toBe(1500);
  });
  it("and with no money named every month counts, as it always did", () => {
    expect(priceFloorOf(usdOffer, [{ price: 2000, currency: "aud" }])).toBe(2000);
  });
});
