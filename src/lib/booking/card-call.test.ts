import { describe, expect, it } from "vitest";
import { cardCallOf } from "./card-call";

describe("the call a host's card names (plans/194, part 1)", () => {
  it("is her shortest length with what that call costs, never a quarter hour she does not sell", () => {
    // Leo: $40.00 per 15 minutes, 30 minutes and 1 hour.
    expect(cardCallOf({ pricePer15Cents: 4000, lengths: "30,60" })).toEqual({ minutes: 30, cents: 8000 });
    // Maya: $25.00 per 15 minutes, with a call of 15 minutes.
    expect(cardCallOf({ pricePer15Cents: 2500, lengths: "15,30,60" })).toEqual({ minutes: 15, cents: 2500 });
    expect(cardCallOf({ pricePer15Cents: 2500, lengths: "60" })).toEqual({ minutes: 60, cents: 10000 });
    // The order they were stored in plays no part.
    expect(cardCallOf({ pricePer15Cents: 2500, lengths: "60,20,45" })).toEqual({ minutes: 20, cents: 3333 });
  });

  it("is not the length closest to 30 minutes, which her page shows first", () => {
    expect(cardCallOf({ pricePer15Cents: 1000, lengths: "10,30,60" })).toEqual({ minutes: 10, cents: 667 });
  });

  it("uses the lengths a new calendar starts with for a host who has saved none", () => {
    expect(cardCallOf({ pricePer15Cents: 2000, lengths: null })).toEqual({ minutes: 15, cents: 2000 });
    expect(cardCallOf({ pricePer15Cents: 2000, lengths: "" })).toEqual({ minutes: 15, cents: 2000 });
    expect(cardCallOf({ pricePer15Cents: 2000, lengths: "nonsense" })).toEqual({ minutes: 15, cents: 2000 });
  });

  it("skips a length that is too short for a card to be charged: asking for it is refused", () => {
    // $1.00 per 15 minutes: 5 minutes would be 33 cents, under the 50 cents a card takes in US dollars.
    expect(cardCallOf({ pricePer15Cents: 100, lengths: "5,10,30" })).toEqual({ minutes: 10, cents: 67 });
    expect(cardCallOf({ pricePer15Cents: 100, priceCurrency: "usd", lengths: "5,30" })).toEqual({ minutes: 30, cents: 200 });
    // Every length too short (only a price under the lowest allowed could do it): her shortest is named.
    expect(cardCallOf({ pricePer15Cents: 30, lengths: "5,10" })).toEqual({ minutes: 5, cents: 10 });
  });

  it("judges a price by its own money's smallest charge, and an unknown money as US dollars", () => {
    expect(cardCallOf({ pricePer15Cents: 4000, priceCurrency: "aud", lengths: "30,60" })).toEqual({ minutes: 30, cents: 8000 });
    expect(cardCallOf({ pricePer15Cents: 4000, priceCurrency: "not a money", lengths: "30,60" })).toEqual({ minutes: 30, cents: 8000 });
  });

  it("names the shortest length of a host whose price was set to zero before 19 November 2026", () => {
    expect(cardCallOf({ pricePer15Cents: 0, lengths: "5,30" })).toEqual({ minutes: 5, cents: 0 });
  });
});
