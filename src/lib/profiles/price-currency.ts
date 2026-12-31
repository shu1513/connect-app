/**
 * The money of a host's price (plans/182-a-hosts-own-currency.md, part 4). She is never asked (the founder, 28
 * December 2026: "do native currency only", "no button anywhere"): someone who applies gets the money of the
 * country she picks where the plan has reached it and the founder has opened it (Australia first), and US dollars
 * everywhere else. From then on the money of her price stays, unless she changes her country (below). One place
 * says which money a country's new host gets, so the page that draws the field and the step that saves her price
 * can never disagree.
 */
import { db } from "@/db";
import { hourOf } from "@/lib/home/hourly-price";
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
  /** The lowest and the highest price per hour by money, in whole units of it (she types her price per hour: plans/194, part 2). */
  limits: Record<string, { min: number; max: number }>;
};

/** Everyone's lowest and highest price per hour in one money, in whole units of it. */
const hourlyLimitsOf = (currency: PriceCurrency): { min: number; max: number } => ({ min: hourOf(priceLimitsOf(currency).minPricePer15Cents) / 100, max: hourOf(priceLimitsOf(currency).maxPricePer15Cents) / 100 });

/** The price field of a host there is: the money her price is in, and its limits, with her own top price from the founder. */
export function priceFieldOf(profile: { priceCurrency: string; topPricePer15Cents: number | null }): PriceFieldView {
  const currency = asPriceCurrency(profile.priceCurrency);
  return { currency, limits: { [currency]: { min: hourOf(priceLimitsOf(currency).minPricePer15Cents) / 100, max: hourOf(topPriceOf(profile, currency)) / 100 } } };
}

/** The price field of someone who applies: the money by the country she picks, and the limits of every money on it. US dollars where her country has no money of its own. */
export async function newPriceField(countries: readonly { code: string }[], reader: Reader = db): Promise<{ byCountry: Record<string, PriceCurrency>; limits: Record<string, { min: number; max: number }> }> {
  const byCountry = await newHostCurrencies(countries, reader);
  const moneys = [...new Set<PriceCurrency>(["usd", ...Object.values(byCountry)])];
  return { byCountry, limits: Object.fromEntries(moneys.map((one) => [one, hourlyLimitsOf(one)])) };
}

/**
 * The money of a host's price once she is based in `country` (plans/182, part 11). The rule: the money of her price
 * is always one her country can be paid in. So it stays the money it is while that country can be paid in it: Marie's
 * price is in euros and she moves from Belgium to France. Where it cannot, it becomes the new country's own money
 * (plans/189; the founder, 28 December 2026: the currency follows the country): Tom's price is in Australian dollars
 * and he moves to London, so he types a price in pounds. US dollars only where the new country has no money of its
 * own on the fee list (the United States, and Japan until the yen is built).
 *
 * A host with a US-dollar price keeps US dollars wherever she moves, because everything she has promised is in
 * them (decision 7): the money changes only when it must.
 */
export function moneyAfter(country: string, priceCurrency: string): PriceCurrency {
  const now = asPriceCurrency(priceCurrency);
  return canBePaidIn(country, now) ? now : (ownCurrencyOf(country) ?? "usd");
}

/**
 * The note under each country in the two country forms, for a host whose price is in this money (plans/189): the note
 * of the money her price will be in there. Marie, with a price in euros, picks Sweden: her price will be in kronor, so
 * she reads Sweden's fee in kronor, and nothing about an exchange. A host with a US-dollar price keeps US dollars
 * wherever she goes, and reads each country's US-dollar note as before.
 */
export function moveCountryNotes<Note>(usd: Record<string, Note>, own: Record<string, Note>, priceCurrency: string): Record<string, Note> {
  return Object.fromEntries(Object.keys(usd).map((country) => [country, (moneyAfter(country, priceCurrency) !== "usd" && own[country]) || usd[country]]));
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
 * field, her price in the money that country brings (`byCountry`, plans/189: pounds for London, US dollars for the
 * United States), with the limits everyone has in it. Empty for a price in US dollars: nothing is asked.
 * `currency`: US dollars, for a reader that knows no `byCountry` (a phone app from before plans/189).
 */
export function movePriceField(
  countries: readonly { code: string }[],
  priceCurrency: string,
): { countries: string[]; currency: PriceCurrency; byCountry: Record<string, PriceCurrency>; limits: Record<string, { min: number; max: number }> } {
  const changing = countries.filter(({ code }) => moneyAfter(code, priceCurrency) !== priceCurrency).map(({ code }) => code);
  const byCountry = Object.fromEntries(changing.map((code) => [code, moneyAfter(code, priceCurrency)]));
  const moneys = [...new Set<PriceCurrency>(["usd", ...Object.values(byCountry)])];
  return {
    countries: changing,
    currency: "usd",
    byCountry,
    limits: Object.fromEntries(moneys.map((one) => [one, hourlyLimitsOf(one)])),
  };
}

/**
 * The currency sentence under a country in the two country forms ("You'll be paid in your own currency, the
 * Japanese yen. Stripe converts it …"): only for a country where her price will be in US dollars. In her own money
 * nothing is converted, and nothing is said.
 */
export function moveCurrencyNotes(notes: Record<string, string>, priceCurrency: string): Record<string, string> {
  return Object.fromEntries(Object.entries(notes).filter(([country]) => moneyAfter(country, priceCurrency) === "usd"));
}
