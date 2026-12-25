import { describe, expect, it } from "vitest";
import { askWindow, canStillAccept, choicesThatFit, extensionPriceCents, minutesProblem, minutesThatFit, readShown, tooSmallForCard } from "./rules";

const endsAt = new Date("2026-01-01T10:00:00Z");
/** A 15-minute call, unless a test says otherwise. */
const startsAt = new Date(endsAt.getTime() - 15 * 60_000);
const before = (seconds: number) => new Date(endsAt.getTime() - seconds * 1000);
const after = (minutes: number) => new Date(endsAt.getTime() + minutes * 60_000);

describe("when the customer can ask for more time", () => {
  it("is too early with more than 2 minutes left", () => {
    expect(askWindow({ now: before(121), endsAt })).toBe("too_early");
  });
  it("opens with exactly 2 minutes left", () => {
    expect(askWindow({ now: before(120), endsAt })).toBe("open");
  });
  it("is still open with 16 seconds left", () => {
    expect(askWindow({ now: before(16), endsAt })).toBe("open");
  });
  it("closes with 15 seconds left", () => {
    expect(askWindow({ now: before(15), endsAt })).toBe("too_late");
  });
  it("is closed after the end", () => {
    expect(askWindow({ now: after(1), endsAt })).toBe("too_late");
  });
});

describe("until when the host can accept", () => {
  it("can accept with 6 seconds left", () => {
    expect(canStillAccept({ now: before(6), endsAt })).toBe(true);
  });
  it("cannot accept with 5 seconds left", () => {
    expect(canStillAccept({ now: before(5), endsAt })).toBe(false);
  });
  it("cannot accept after the end", () => {
    expect(canStillAccept({ now: after(1), endsAt })).toBe(false);
  });
});

describe("how many minutes fit", () => {
  it("is the most one request may ask for when nothing is coming up", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: null, customerNextAt: null })).toBe(60);
  });
  it("leaves the host their break before their next call", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: after(30), customerNextAt: null })).toBe(25);
  });
  it("leaves the customer the 2 minutes that are free after every call before their next one", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: null, customerNextAt: after(12) })).toBe(10);
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: null, customerNextAt: after(2) })).toBe(0);
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: null, customerNextAt: after(1) })).toBe(0);
  });
  it("takes whichever of the two is tighter", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 10, hostNextAt: after(30), customerNextAt: after(25) })).toBe(20);
  });
  it("rounds down to whole minutes", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 0, hostNextAt: new Date(endsAt.getTime() + 7 * 60_000 + 59_000), customerNextAt: null })).toBe(7);
  });
  it("is zero when the next call starts right after the break", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 5, hostNextAt: after(5), customerNextAt: null })).toBe(0);
  });
  it("is never below zero", () => {
    expect(minutesThatFit({ startsAt, endsAt, breakMinutes: 15, hostNextAt: after(5), customerNextAt: null })).toBe(0);
  });
  it("never takes a call past 6 hours in all", () => {
    const long = (minutes: number) => minutesThatFit({ startsAt: new Date(endsAt.getTime() - minutes * 60_000), endsAt, breakMinutes: 5, hostNextAt: null, customerNextAt: null });
    // A 4-hour call can go to 5 hours, and from there to 6, and no further.
    expect(long(240)).toBe(60);
    expect(long(300)).toBe(60);
    expect(long(301)).toBe(59);
    expect(long(337)).toBe(23);
    expect(long(360)).toBe(0);
    // Fewer than 5 minutes left to the limit: nothing can be asked for, and no quick choice is offered.
    expect(long(356)).toBe(4);
    expect(minutesProblem(5, long(356))?.message).toMatch(/no room/);
    expect(choicesThatFit(long(356))).toEqual([]);
    // Whatever comes first decides: the 6 hours, or the host's next call.
    expect(minutesThatFit({ startsAt: new Date(endsAt.getTime() - 340 * 60_000), endsAt, breakMinutes: 5, hostNextAt: after(15), customerNextAt: null })).toBe(10);
  });
});

describe("the choices offered", () => {
  it("offers 5, 10 and 15 when all fit", () => {
    expect(choicesThatFit(60)).toEqual([5, 10, 15]);
  });
  it("leaves out the ones that do not fit", () => {
    expect(choicesThatFit(12)).toEqual([5, 10]);
  });
  it("offers nothing when fewer than 5 minutes fit", () => {
    expect(choicesThatFit(4)).toEqual([]);
  });
});

describe("a number of minutes the customer asks for", () => {
  it("accepts 5 minutes", () => {
    expect(minutesProblem(5, 60)).toBeNull();
  });
  it("accepts exactly what fits", () => {
    expect(minutesProblem(23, 23)).toBeNull();
  });
  it("refuses fewer than 5", () => {
    expect(minutesProblem(4, 60)?.message).toMatch(/least/);
  });
  it("refuses more than fits", () => {
    expect(minutesProblem(24, 23)?.message).toMatch(/up to 23/);
  });
  it("refuses a part of a minute", () => {
    expect(minutesProblem(7.5, 60)?.message).toMatch(/whole number/);
  });
  it("refuses anything when fewer than 5 minutes fit", () => {
    expect(minutesProblem(5, 4)?.message).toMatch(/no room/);
  });
  it("never allows more than 60, because no more than 60 ever fit", () => {
    expect(minutesProblem(61, minutesThatFit({ startsAt, endsAt, breakMinutes: 0, hostNextAt: null, customerNextAt: null }))?.message).toMatch(/up to 60/);
  });
});

describe("the price of more time", () => {
  it("is the call's price for the extra minutes", () => {
    expect(extensionPriceCents(2000, 10)).toBe(1333);
    expect(extensionPriceCents(2000, 5)).toBe(667);
    expect(extensionPriceCents(2000, 15)).toBe(2000);
  });
  it("from $1.50 per 15 minutes, even the smallest extension is at least Stripe's minimum", () => {
    expect(extensionPriceCents(500, 5)).toBe(167);
    expect(extensionPriceCents(150, 5)).toBe(50);
    expect(tooSmallForCard(150, 5)).toBe(false);
    expect(tooSmallForCard(500, 5)).toBe(false);
  });
  it("at the lowest price ($1), 5 to 7 minutes cost less than a card can be charged, and 8 minutes do not", () => {
    expect(extensionPriceCents(100, 5)).toBe(33);
    expect([5, 6, 7, 8, 10, 15].map((minutes) => tooSmallForCard(100, minutes))).toEqual([true, true, true, false, false, false]);
  });
  it("a free call's minutes cost nothing and are never too small", () => {
    expect(tooSmallForCard(0, 5)).toBe(false);
  });
  it("is zero for a free call", () => {
    expect(extensionPriceCents(0, 10)).toBe(0);
  });
});

describe("what a call screen says it showed", () => {
  it("reads the two ways a request on a member's call can be paid", () => {
    expect(readShown({ paidFrom: "membership" })).toEqual({ paidFrom: "membership" });
    expect(readShown({ paidFrom: "card", priceCents: 1333 })).toEqual({ paidFrom: "card", priceCents: 1333 });
  });
  it("takes a card without a price for a price that matches nothing", () => {
    expect(readShown({ paidFrom: "card" })).toEqual({ paidFrom: "card", priceCents: NaN });
    for (const priceCents of ["1333", null, {}, { toString: null }, [1333]]) expect(readShown({ paidFrom: "card", priceCents })).toEqual({ paidFrom: "card", priceCents: NaN });
  });
  it("reads anything else as nothing shown", () => {
    for (const sent of [undefined, null, "membership", 7, {}, { paidFrom: "gift" }, []]) expect(readShown(sent)).toBeUndefined();
  });
});
