import { describe, expect, it, vi } from "vitest";

// The file under test asks the founder's switch, which reads the database: these tests set the switch themselves.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
const ownCurrencyOn = vi.hoisted(() => vi.fn(async () => false));
vi.mock("@/lib/safety/switches", () => ({ ownCurrencyOn }));

import { Refusal } from "@/lib/home/refusal";
import { hostCountries } from "./countries";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";
import { moneyAfter, movePriceField, newHostCurrencies, newPriceField, priceAfterMove, priceFieldOf } from "./price-currency";

/**
 * The money of a host's price follows her country (plans/182-a-hosts-own-currency.md, part 11): it is always one her
 * country can be paid in. Tom in Sydney has a price in Australian dollars and moves to London.
 */
describe("the money of her price after a change of country", () => {
  it("Australian dollars leave with Australia: the price is in US dollars after", () => {
    expect(moneyAfter("GB", "aud")).toBe("usd");
    expect(moneyAfter("US", "aud")).toBe("usd");
    // (New Zealand has no money of its own on the list: US dollars there too.)
    expect(moneyAfter("NZ", "aud")).toBe("usd");
  });
  it("Australian dollars stay for a host who stays in Australia", () => {
    expect(moneyAfter("AU", "aud")).toBe("aud");
  });
  it("US dollars stay everywhere, also for a host who moves INTO Australia: its money is not offered at a move", () => {
    expect(moneyAfter("GB", "usd")).toBe("usd");
    expect(moneyAfter("US", "usd")).toBe("usd");
    expect(moneyAfter("JP", "usd")).toBe("usd");
    expect(moneyAfter("AU", "usd")).toBe("usd");
  });
  it("refuses a money a price cannot be in", () => {
    expect(() => moneyAfter("GB", "eur")).toThrow();
  });
});

describe("the price a change of country writes", () => {
  const problemOf = (answer: ReturnType<typeof priceAfterMove>) => ("problem" in answer ? answer.problem : null);

  it("nothing for a price in US dollars, whatever was typed: she changes her country as she always did", () => {
    expect(priceAfterMove("GB", "usd", undefined)).toEqual({ set: null });
    expect(priceAfterMove("AU", "usd", undefined)).toEqual({ set: null });
    expect(priceAfterMove("AU", "usd", 4000)).toEqual({ set: null });
    expect(priceAfterMove("GB", "usd", -1)).toEqual({ set: null });
  });
  it("nothing for a price in Australian dollars that stays in Australia", () => {
    expect(priceAfterMove("AU", "aud", undefined)).toEqual({ set: null });
  });
  it("out of Australia: the typed price in US dollars, its money, and no top price of her own", () => {
    expect(priceAfterMove("GB", "aud", 3000)).toEqual({ set: { pricePer15Cents: 3000, priceCurrency: "usd", topPricePer15Cents: null } });
    // The limits everyone has in US dollars: $1.00 to $1,000.00.
    expect(priceAfterMove("GB", "aud", 100)).toEqual({ set: { pricePer15Cents: 100, priceCurrency: "usd", topPricePer15Cents: null } });
    expect(priceAfterMove("GB", "aud", 100_000)).toEqual({ set: { pricePer15Cents: 100_000, priceCurrency: "usd", topPricePer15Cents: null } });
  });
  it("out of Australia with no price: refused with the one short sentence", () => {
    for (const none of [undefined, null]) {
      const problem = problemOf(priceAfterMove("GB", "aud", none));
      expect(problem).toBeInstanceOf(Refusal);
      expect(problem?.sentence).toBe(COUNTRY_REFUSALS.priceNeeded);
      expect(problem?.message).toBe("Enter your price in US dollars.");
    }
  });
  it("out of Australia with a price outside the limits: refused with the profile form's sentences", () => {
    // (Nothing typed in the field is read as zero, and "abc" as -1: profiles/hosting-steps.ts.)
    expect(problemOf(priceAfterMove("GB", "aud", 0))?.message).toBe("Your price must be at least $1.00 per 15 minutes.");
    expect(problemOf(priceAfterMove("GB", "aud", 99))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceAtLeast);
    expect(problemOf(priceAfterMove("GB", "aud", -1))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceWhole);
    expect(problemOf(priceAfterMove("GB", "aud", 30.5))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceWhole);
    // Her own top price from the founder was an amount in Australian dollars: everyone's holds for the new money.
    expect(problemOf(priceAfterMove("GB", "aud", 100_001))?.message).toBe("Your price can be up to $1,000.00 per 15 minutes.");
  });
});

describe("which countries ask for a price in the two country forms", () => {
  const HOST_COUNTRIES = hostCountries(true);
  it("none for a price in US dollars", () => {
    expect(movePriceField(HOST_COUNTRIES, "usd").countries).toEqual([]);
  });
  it("every country but Australia for a price in Australian dollars, with everyone's limits in US dollars", () => {
    const field = movePriceField(HOST_COUNTRIES, "aud");
    expect(field.countries).toEqual(HOST_COUNTRIES.map((country) => country.code).filter((code) => code !== "AU"));
    expect(field.countries).toContain("GB");
    expect(field.currency).toBe("usd");
    expect(field.limits).toEqual({ usd: { min: 1, max: 1000 } });
  });
});

/**
 * Nobody chooses the money of a price (the founder, 28 December 2026: "do native currency only"): someone who
 * applies gets the money of the country she picks. Tom in Sydney gets Australian dollars, Maya in New York US dollars.
 */
describe("the money of a new host's price is her country's, with no choice", () => {
  const countries = [{ code: "AU" }, { code: "US" }, { code: "GB" }, { code: "JP" }];
  it("with the founder's switch off, no country has another money than US dollars", async () => {
    ownCurrencyOn.mockResolvedValue(false);
    expect(await newHostCurrencies(countries)).toEqual({});
    expect(await newPriceField(countries)).toEqual({ byCountry: {}, limits: { usd: { min: 1, max: 1000 } } });
  });
  it("with it on, Australia has Australian dollars and every other country is left out: US dollars", async () => {
    ownCurrencyOn.mockResolvedValue(true);
    expect(await newHostCurrencies(countries)).toEqual({ AU: "aud" });
    expect(await newHostCurrencies([{ code: "US" }, { code: "constructor" }])).toEqual({});
    expect(await newPriceField(countries)).toEqual({ byCountry: { AU: "aud" }, limits: { usd: { min: 1, max: 1000 }, aud: { min: 1, max: 1000 } } });
  });
  it("a host there is: the one money her price is in, with her own top price from the founder", () => {
    expect(priceFieldOf({ priceCurrency: "aud", topPricePer15Cents: null })).toEqual({ currency: "aud", limits: { aud: { min: 1, max: 1000 } } });
    expect(priceFieldOf({ priceCurrency: "usd", topPricePer15Cents: 200_000 })).toEqual({ currency: "usd", limits: { usd: { min: 1, max: 2000 } } });
  });
});
