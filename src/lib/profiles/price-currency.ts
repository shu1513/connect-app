/**
 * The money of a host's price (plans/182-a-hosts-own-currency.md, part 4). She is never asked (the founder, 28
 * December 2026: "do native currency only", "no button anywhere"): someone who applies gets the money of the
 * country she picks where the plan has reached it and the founder has opened it (Australia first), and US dollars
 * everywhere else. From then on the money of her price stays, unless she changes her country (below). One place
 * says which money a country's new host gets, so the page that draws the field and the step that saves her price
 * can never disagree.
 */
import { db } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { canBePaidIn, ownCurrencyOf } from "@/lib/payments/pay-way";
import { asPriceCurrency, hostPriceProblem, priceLimitsOf, topPriceOf, type PriceCurrency } from "@/lib/payments/pricing";
import { ownCurrencyOn } from "@/lib/safety/switches";
import { COUNTRY_REFUSALS } from "./country-refusals";

type Reader = Pick<typeof db, "select">;

/**
 * For someone who applies: the money her price is in, by the country she picks on the form, as two capital
 * letters. Only countries with a money of their own are in it (every other country is US dollars), and none while
 * the founder has not opened it. Inside the step that saves her profile, `reader` is that step.
 */
export async function newHostCurrencies(countries: readonly { code: string }[], reader: Reader = db): Promise<Record<string, PriceCurrency>> {
  if (!(await ownCurrencyOn(reader))) return {};
  return Object.fromEntries(countries.flatMap(({ code }) => {
    const own = ownCurrencyOf(code);
    return own ? [[code, own]] : [];
  }));
}

/** What the price field of a form is drawn from (src/components/price-field.tsx; the phone apps get the same). */
export type PriceFieldView = {
  currency: PriceCurrency;
  /** The lowest and the highest price by money, in whole units of it. */
  limits: Record<string, { min: number; max: number }>;
};

/** The price field of a host there is: the money her price is in, and its limits, with her own top price from the founder. */
export function priceFieldOf(profile: { priceCurrency: string; topPricePer15Cents: number | null }): PriceFieldView {
  const currency = asPriceCurrency(profile.priceCurrency);
  return { currency, limits: { [currency]: { min: priceLimitsOf(currency).minPricePer15Cents / 100, max: topPriceOf(profile, currency) / 100 } } };
}

/** The price field of someone who applies: the money by the country she picks, and the limits of every money on it. US dollars where her country has no money of its own. */
export async function newPriceField(countries: readonly { code: string }[], reader: Reader = db): Promise<{ byCountry: Record<string, PriceCurrency>; limits: Record<string, { min: number; max: number }> }> {
  const byCountry = await newHostCurrencies(countries, reader);
  const moneys = [...new Set<PriceCurrency>(["usd", ...Object.values(byCountry)])];
  return { byCountry, limits: Object.fromEntries(moneys.map((one) => [one, { min: priceLimitsOf(one).minPricePer15Cents / 100, max: priceLimitsOf(one).maxPricePer15Cents / 100 }])) };
}

/**
 * The money of a host's price once she is based in `country` (plans/182, part 11). The rule: the money of her price
 * is always one her country can be paid in. So it stays the money it is while that country can be paid in it, and is
 * US dollars otherwise: Tom's price is in Australian dollars and he moves to London, where only US dollars can be
 * paid. Never the new country's own money: a host with a US-dollar price who moves INTO Australia keeps US
 * dollars, because everything she has promised is in them (decision 7).
 */
export function moneyAfter(country: string, priceCurrency: string): PriceCurrency {
  const now = asPriceCurrency(priceCurrency);
  return canBePaidIn(country, now) ? now : "usd";
}

/** What a change of country writes over her price, in the step that writes the country: the price she typed, its money, and no top price of her own. */
export type PriceAfterMove = { pricePer15Cents: number; priceCurrency: PriceCurrency; topPricePer15Cents: null };

/**
 * What a change of country into `toCountry` does to her price (plans/182, part 11): nothing (`set: null`) while that
 * country can be paid in the money of her price, and what she typed is not looked at then. Otherwise the price she
 * typed, in the new money. It is judged by that money's limits for everyone: the founder's own top price for her was
 * an amount in the old money and goes, as when she changes the money herself (profiles.ts, `updateHostProfile`).
 * Not by the prices of her members' months, which are in the old money. With no price, or one outside the limits:
 * the refusal she reads.
 */
export function priceAfterMove(toCountry: string, priceCurrency: string, typedPer15Cents: number | null | undefined): { set: PriceAfterMove | null } | { problem: Refusal } {
  const money = moneyAfter(toCountry, priceCurrency);
  if (money === priceCurrency) return { set: null };
  if (typedPer15Cents === undefined || typedPer15Cents === null) return { problem: new Refusal(COUNTRY_REFUSALS.priceNeeded) };
  const problem = hostPriceProblem(typedPer15Cents, undefined, money);
  return problem ? { problem } : { set: { pricePer15Cents: typedPer15Cents, priceCurrency: money, topPricePer15Cents: null } };
}

/**
 * For the two small forms where a host changes her country or starts a move, and the phone apps' card (plans/182,
 * part 11): the countries of the list that cannot be paid in the money of her price. Picking one of them shows one
 * field, her price in US dollars, with the limits everyone has. Empty for a price in US dollars: nothing is asked.
 */
export function movePriceField(countries: readonly { code: string }[], priceCurrency: string): { countries: string[]; currency: PriceCurrency; limits: Record<string, { min: number; max: number }> } {
  const limits = priceLimitsOf("usd");
  return {
    countries: countries.filter(({ code }) => moneyAfter(code, priceCurrency) !== priceCurrency).map(({ code }) => code),
    currency: "usd",
    limits: { usd: { min: limits.minPricePer15Cents / 100, max: limits.maxPricePer15Cents / 100 } },
  };
}
