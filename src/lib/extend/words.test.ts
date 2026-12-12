import { describe, expect, it } from "vitest";
import { canBeAsked, MORE_TIME_WORDS, priceWords, shownFor, wayOf } from "./words";

const free = { fits: 60, pricePer15Cents: 0 };
const paid = { fits: 60, pricePer15Cents: 2000 };
const member = { fits: 60, pricePer15Cents: 2000, membershipCovers: 10 };

describe("how a request for more time would be paid", () => {
  it("costs nothing on a free call", () => {
    expect(wayOf(free, 10)).toBe("free");
    expect(priceWords(free, 10)).toBe("");
    expect(shownFor(free, 10)).toBeUndefined();
  });
  it("is paid by card on a paid call, at the call's price for those minutes", () => {
    expect(wayOf(paid, 10)).toBe("card");
    expect(priceWords(paid, 10)).toBe("$13.33");
    // Nothing is sent back for a call that was not booked with a membership.
    expect(shownFor(paid, 10)).toBeUndefined();
  });
  it("is paid from the membership when it covers the whole request, and wholly by card when it does not", () => {
    expect(wayOf(member, 10)).toBe("membership");
    expect(shownFor(member, 10)).toEqual({ paidFrom: "membership" });
    expect(wayOf(member, 15)).toBe("card");
    expect(shownFor(member, 15)).toEqual({ paidFrom: "card", priceCents: 2000 });
    expect(priceWords(member, 15)).toBe("$20.00 by card");
  });
  it("cannot be asked for by card when it would cost less than a card can be charged (only at a price under $1.50)", () => {
    const cheap = { fits: 60, pricePer15Cents: 100 };
    expect([5, 7, 8, 15].map((minutes) => canBeAsked(cheap, minutes))).toEqual([false, false, true, true]);
    expect(canBeAsked(paid, 5)).toBe(true);
    expect(canBeAsked(free, 5)).toBe(true);
    // From a membership's month no card is charged, so the small number stays; by card it does not.
    expect(canBeAsked({ ...cheap, membershipCovers: 5 }, 5)).toBe(true);
    expect(canBeAsked({ ...cheap, membershipCovers: 5 }, 6)).toBe(false);
  });
});

describe("the sentences of more time", () => {
  it("writes each button with its price and how it is paid", () => {
    expect(MORE_TIME_WORDS.choice(free, 5)).toBe("+5 min");
    expect(MORE_TIME_WORDS.choice(paid, 5)).toBe("+5 min $6.67");
    expect(MORE_TIME_WORDS.choice(member, 5)).toBe("+5 min · from your membership");
    expect(MORE_TIME_WORDS.choice(member, 15)).toBe("+15 min · $20.00 by card");
  });
  it("says under the choices how it is paid, and how much fits when that is less than an hour", () => {
    expect(MORE_TIME_WORDS.small(free)).toBe("The host is asked right away.");
    expect(MORE_TIME_WORDS.small(paid)).toBe("The price is held on your card when you ask, and let go if the host says no.");
    expect(MORE_TIME_WORDS.small({ ...paid, fits: 7 })).toBe("You can add up to 7 more minutes. The price is held on your card when you ask, and let go if the host says no.");
    expect(MORE_TIME_WORDS.small(member)).toMatch(/^Up to 10 more minutes are taken from your membership time/);
    expect(MORE_TIME_WORDS.small({ ...member, membershipCovers: 0 })).toMatch(/^Your membership time does not cover more time on this call/);
  });
  it("says which numbers can be typed in the phone app, in words that name no way of paying", () => {
    expect(MORE_TIME_WORDS.otherRange(5, 40)).toBe("Enter a whole number of minutes from 5 to 40.");
    expect(MORE_TIME_WORDS.otherRange(11, 60)).toBe("Enter a whole number of minutes from 11 to 60.");
    expect(MORE_TIME_WORDS.otherRange(5, 5)).toBe("The only number of minutes you can enter is 5.");
    expect(MORE_TIME_WORDS.otherRange(5, 40)).not.toMatch(/membership|card/i);
  });
  it("says where a request stands and what became of it", () => {
    expect(MORE_TIME_WORDS.waiting(10, "Maya")).toBe("Asked for 10 more minutes. Waiting for Maya.");
    expect(MORE_TIME_WORDS.ended("declined", "Maya")).toBe("Maya cannot add time now. The call ends as booked.");
    expect(MORE_TIME_WORDS.ended("ran_out", "Maya")).toBe("Maya did not answer in time. The call ends as booked.");
    expect(MORE_TIME_WORDS.ended("failed", "Maya")).toBe("The time could not be added. The call ends as booked.");
    expect(MORE_TIME_WORDS.asks("Sam", 10, 1333)).toBe("Sam asks for 10 more minutes ($13.33 more).");
    expect(MORE_TIME_WORDS.asks("Sam", 5, 0)).toBe("Sam asks for 5 more minutes.");
  });
});
