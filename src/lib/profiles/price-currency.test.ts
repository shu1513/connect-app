import { describe, expect, it, vi } from "vitest";

// The file under test asks the founder's switch, which reads the database: these tests set the switch themselves.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
const ownCurrencyOn = vi.hoisted(() => vi.fn(async () => false));
vi.mock("@/lib/safety/switches", () => ({ ownCurrencyOn }));

import { Refusal } from "@/lib/home/refusal";
import { hostCountries } from "./countries";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";
import { moveCountryNotes, moneyAfter, movePriceField, newHostCurrencies, newPriceField, priceAfterMove, priceFieldOf } from "./price-currency";

/**
 * The money of a host's price follows her country (plans/182-a-hosts-own-currency.md, part 11): it is always one her
 * country can be paid in. Tom in Sydney has a price in Australian dollars and moves to London.
 */
describe("the money of her price after a change of country", () => {
  it("Australian dollars leave with Australia: the price is in the new country's own money after (plans/189)", () => {
    expect(moneyAfter("GB", "aud")).toBe("gbp");
    expect(moneyAfter("NZ", "aud")).toBe("nzd");
    expect(moneyAfter("DE", "aud")).toBe("eur");
    // US dollars where the new country has no money of its own on the fee list: the United States, and Japan until the yen is built.
    expect(moneyAfter("US", "aud")).toBe("usd");
    expect(moneyAfter("JP", "aud")).toBe("usd");
  });
  it("euros stay between two countries of the euro: Marie moves from Belgium to France", () => {
    expect(moneyAfter("FR", "eur")).toBe("eur");
    expect(moneyAfter("GB", "eur")).toBe("gbp");
    expect(moneyAfter("LI", "chf")).toBe("chf");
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
    expect(() => moneyAfter("GB", "jpy")).toThrow();
    expect(() => moneyAfter("GB", "EUR")).toThrow();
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
    expect(priceAfterMove("US", "aud", 3000)).toEqual({ set: { pricePer15Cents: 3000, priceCurrency: "usd", topPricePer15Cents: null } });
    // The limits everyone has in US dollars: $1.00 to $1,000.00.
    expect(priceAfterMove("US", "aud", 100)).toEqual({ set: { pricePer15Cents: 100, priceCurrency: "usd", topPricePer15Cents: null } });
    expect(priceAfterMove("US", "aud", 100_000)).toEqual({ set: { pricePer15Cents: 100_000, priceCurrency: "usd", topPricePer15Cents: null } });
  });
  it("to London: the typed price in pounds, judged by the limits of pounds (plans/189)", () => {
    expect(priceAfterMove("GB", "aud", 3000)).toEqual({ set: { pricePer15Cents: 3000, priceCurrency: "gbp", topPricePer15Cents: null } });
    expect(problemOf(priceAfterMove("GB", "aud", 99))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceAtLeast);
    // To Stockholm: kronor, whose lowest price is 10 kronor.
    expect(priceAfterMove("SE", "aud", 20_000)).toEqual({ set: { pricePer15Cents: 20_000, priceCurrency: "sek", topPricePer15Cents: null } });
    expect(problemOf(priceAfterMove("SE", "aud", 900))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceAtLeast);
    // To Budapest, which has no money of its own here: US dollars, as to any such country.
    expect(priceAfterMove("HU", "aud", 3000)).toEqual({ set: { pricePer15Cents: 3000, priceCurrency: "usd", topPricePer15Cents: null } });
  });
  it("out of Australia with no price: refused with the one short sentence", () => {
    for (const none of [undefined, null]) {
      const problem = problemOf(priceAfterMove("US", "aud", none));
      expect(problem).toBeInstanceOf(Refusal);
      expect(problem?.sentence).toBe(COUNTRY_REFUSALS.priceNeeded);
      expect(problem?.message).toBe("Enter your price for your new country.");
    }
  });
  it("out of Australia with a price outside the limits: refused with the profile form's sentences", () => {
    // (Nothing typed in the field is read as zero, and "abc" as -1: profiles/hosting-steps.ts.)
    expect(problemOf(priceAfterMove("US", "aud", 0))?.message).toBe("Your price must be at least $4.00 per hour.");
    expect(problemOf(priceAfterMove("US", "aud", 99))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceAtLeast);
    expect(problemOf(priceAfterMove("US", "aud", -1))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceWhole);
    expect(problemOf(priceAfterMove("US", "aud", 30.5))?.sentence).toBe(HOST_PROFILE_REFUSALS.priceWhole);
    // Her own top price from the founder was an amount in Australian dollars: everyone's holds for the new money.
    expect(problemOf(priceAfterMove("US", "aud", 100_001))?.message).toBe("Your price can be up to $4,000.00 per hour.");
  });
});

describe("the note under a country in the two country forms follows the money her price will be in (plans/189)", () => {
  const usd = { SE: "Sweden in US dollars", DE: "Germany in US dollars", HU: "Hungary in US dollars", JP: "Japan in US dollars", US: "" };
  const own = { SE: "Sweden in kronor", DE: "Germany in euros" };
  it("Marie, with a price in euros: Sweden in kronor, Germany in euros; Hungary and Japan, which have no money of their own here, in US dollars", () => {
    expect(moveCountryNotes(usd, own, "eur")).toEqual({ SE: "Sweden in kronor", DE: "Germany in euros", HU: "Hungary in US dollars", JP: "Japan in US dollars", US: "" });
  });
  it("a host with a US-dollar price keeps US dollars wherever she goes, and reads the US-dollar notes", () => {
    expect(moveCountryNotes(usd, own, "usd")).toEqual(usd);
  });
});

describe("which countries ask for a price in the two country forms", () => {
  const HOST_COUNTRIES = hostCountries(true);
  it("none for a price in US dollars", () => {
    expect(movePriceField(HOST_COUNTRIES, "usd").countries).toEqual([]);
  });
  it("every country but Australia for a price in Australian dollars, each with its own money and everyone's limits in it", () => {
    const field = movePriceField(HOST_COUNTRIES, "aud");
    expect(field.countries).toEqual(HOST_COUNTRIES.map((country) => country.code).filter((code) => code !== "AU"));
    expect(field.countries).toContain("GB");
    expect(field.currency).toBe("usd");
    // The money each country brings (plans/189), and the limits of every one of them.
    expect(field.byCountry.GB).toBe("gbp");
    expect(field.byCountry.DE).toBe("eur");
    expect(field.byCountry.US).toBe("usd");
    expect(field.byCountry.JP).toBe("usd");
    // (Per hour, as she types her price: plans/194, part 2.)
    expect(field.limits.usd).toEqual({ min: 4, max: 4000 });
    expect(field.limits.gbp).toEqual({ min: 4, max: 4000 });
    expect(field.limits.sek).toEqual({ min: 40, max: 40_000 });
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
    expect(await newPriceField(countries)).toEqual({ byCountry: {}, limits: { usd: { min: 4, max: 4000 } } });
  });
  it("with it on, every country has its own money (plans/189); the United States, and Japan until the yen is built, are left out: US dollars", async () => {
    ownCurrencyOn.mockResolvedValue(true);
    expect(await newHostCurrencies(countries)).toEqual({ AU: "aud", GB: "gbp" });
    expect(await newHostCurrencies([{ code: "US" }, { code: "JP" }, { code: "constructor" }])).toEqual({});
    expect(await newHostCurrencies([{ code: "BE" }, { code: "DE" }, { code: "HU" }, { code: "CH" }, { code: "LI" }, { code: "GI" }])).toEqual({ BE: "eur", DE: "eur", CH: "chf", LI: "chf", GI: "gbp" });
    expect(await newPriceField(countries)).toEqual({ byCountry: { AU: "aud", GB: "gbp" }, limits: { usd: { min: 4, max: 4000 }, aud: { min: 4, max: 4000 }, gbp: { min: 4, max: 4000 } } });
  });
  it("a host there is: the one money her price is in, with her own top price from the founder", () => {
    expect(priceFieldOf({ priceCurrency: "aud", topPricePer15Cents: null })).toEqual({ currency: "aud", limits: { aud: { min: 4, max: 4000 } } });
    expect(priceFieldOf({ priceCurrency: "usd", topPricePer15Cents: 200_000 })).toEqual({ currency: "usd", limits: { usd: { min: 4, max: 8000 } } });
  });
});
