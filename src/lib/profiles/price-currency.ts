/**
 * The money of a host's price, where she can choose it (plans/182-a-hosts-own-currency.md, part 4): US dollars,
 * or the money of her own country where the plan has reached it (Australia first). One place says who has the
 * choice, so the page that draws the two words and the step that saves her price can never disagree.
 *
 * She has the choice while three things hold: her country has a money of its own on the fee list
 * (`priceCurrenciesOf`), the founder opened it for her (`ownCurrencyOnFor`), and nobody has a money promise with
 * her yet (decision 7: her first request, member, project or thank-you fixes it).
 */
import { and, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { priceCurrenciesOf } from "@/lib/payments/pay-way";
import { asPriceCurrency, priceLimitsOf, topPriceOf, type PriceCurrency } from "@/lib/payments/pricing";
import { ownCurrencyOnFor } from "@/lib/safety/switches";

type Reader = Pick<typeof db, "select">;

/** The word for each money on the bar at the price field. Never translated: they are marks, not words. */
export const CURRENCY_MARK: Readonly<Record<PriceCurrency, string>> = { usd: "US$", aud: "A$" };

/** The moneys in the order of the bar: her own first, US dollars second. */
const barOrder = (currencies: readonly PriceCurrency[]): PriceCurrency[] => [...currencies.filter((one) => one !== "usd"), ...currencies.filter((one) => one === "usd")];

/**
 * Whether anything that has an amount in her money stands with this host: a request or a call, a membership she
 * offers or has, a contribution to a project or a thank-you, a debt. Their amounts keep the money they were agreed
 * in, so from the first of them on her money stays (decision 7).
 *
 * A request counts as it does for her country (country-change.ts, `nothingWithMoney`): one that was sent, whatever
 * became of it, or one whose card step is still open. A paid request whose card was never entered and that was
 * dropped for it never reached her, so it fixes nothing: otherwise anyone could take her choice away without
 * asking her for a call.
 */
export async function hasMoneyPromise(reader: Reader, hostId: string): Promise<boolean> {
  const [request] = await reader
    .select({ one: sql<number>`1` })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.hostId, hostId), or(isNotNull(schema.bookings.requestedAt), isNull(schema.bookings.endedAt))))
    .limit(1);
  if (request) return true;
  const tables = [schema.calls, schema.membershipOffers, schema.memberships, schema.contributions, schema.hostDebts] as const;
  for (const table of tables) {
    const [one] = await reader.select({ one: sql<number>`1` }).from(table).where(eq(table.hostId, hostId)).limit(1);
    if (one) return true;
  }
  return false;
}

/**
 * The moneys this host can choose between at this moment, in the order of the bar; empty when she has no choice
 * (then her price stays in the money it is in). Inside a step that saves her price, `reader` is that step.
 */
export async function priceCurrencyChoices(reader: Reader, host: { userId: string; country: string }): Promise<PriceCurrency[]> {
  const ofCountry = priceCurrenciesOf(host.country);
  if (ofCountry.length < 2) return [];
  if (!(await ownCurrencyOnFor(host.userId, reader))) return [];
  if (await hasMoneyPromise(reader, host.userId)) return [];
  return barOrder(ofCountry);
}

/**
 * For someone who applies: the choice by the country she picks on the form, as two capital letters. Only countries
 * with a choice are in it, and none while the founder has not opened it for everyone (nobody without a profile can
 * be named).
 */
export async function newHostCurrencyChoices(countries: readonly { code: string }[], reader: Reader = db): Promise<Record<string, PriceCurrency[]>> {
  if (!(await ownCurrencyOnFor(null, reader))) return {};
  return Object.fromEntries(countries.flatMap(({ code }) => (priceCurrenciesOf(code).length < 2 ? [] : [[code, barOrder(priceCurrenciesOf(code))]])));
}

/** What the price field of a form is drawn from (src/components/price-field.tsx; the phone apps get the same). */
export type PriceFieldView = {
  currency: PriceCurrency;
  /** The two words of the bar, her own money first; empty when she has no choice. */
  choices: { value: PriceCurrency; label: string }[];
  /** The lowest and the highest price by money, in whole units of it. */
  limits: Record<string, { min: number; max: number }>;
};

/**
 * The price field of a host there is: the money her price is in, the choice if she has one, and each money's
 * limits. Her own top price from the founder holds for the money she has; in another she is at everyone's, as the
 * step that saves it judges (profiles.ts, `updateHostProfile`).
 */
export async function priceFieldOf(reader: Reader, profile: { userId: string; country: string; priceCurrency: string; topPricePer15Cents: number | null }): Promise<PriceFieldView> {
  const currency = asPriceCurrency(profile.priceCurrency);
  const choices = await priceCurrencyChoices(reader, profile);
  return {
    currency,
    choices: choices.map((one) => ({ value: one, label: CURRENCY_MARK[one] })),
    limits: Object.fromEntries([...new Set([currency, ...choices])].map((one) => [one, { min: priceLimitsOf(one).minPricePer15Cents / 100, max: (one === currency ? topPriceOf(profile, one) : priceLimitsOf(one).maxPricePer15Cents) / 100 }])),
  };
}

/** The price field of someone who applies: the choice by the country she picks, and the limits of every money on it. US dollars where her country has no choice. */
export async function newPriceField(countries: readonly { code: string }[], reader: Reader = db): Promise<{ byCountry: Record<string, { value: PriceCurrency; label: string }[]>; limits: Record<string, { min: number; max: number }> }> {
  const byCountry = await newHostCurrencyChoices(countries, reader);
  const moneys = [...new Set<PriceCurrency>(["usd", ...Object.values(byCountry).flat()])];
  return {
    byCountry: Object.fromEntries(Object.entries(byCountry).map(([code, choices]) => [code, choices.map((one) => ({ value: one, label: CURRENCY_MARK[one] }))])),
    limits: Object.fromEntries(moneys.map((one) => [one, { min: priceLimitsOf(one).minPricePer15Cents / 100, max: priceLimitsOf(one).maxPricePer15Cents / 100 }])),
  };
}
