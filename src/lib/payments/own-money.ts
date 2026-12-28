/**
 * A host's share in the host's own money
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2d).
 *
 * For a payment made in the host's name the customer pays in US dollars, and Stripe turns the
 * host's share into the host's own money when the call is paid. It then stands in the host's own
 * Stripe account. The earnings page shows such a share in dollars, as everywhere, and in brackets
 * as it stands there: "$18.72 (A$28.31)".
 *
 * No database and no network.
 */

import { moneyText, placesOf } from "@/lib/home/money";

/** An amount in a host's own money: Stripe's smallest unit of it (cents; whole yen) and Stripe's three letters for the money. */
export type OwnMoney = { amount: number; currency: string };

// How many places a money has after its point: two for most, none for the yen. (Kept in src/lib/home/money.ts, with the one way of writing an amount.)
export { placesOf };

/**
 * "A$28.31", "¥2,744", "£14.02", "SGD 25.10": written as an American page writes it, so that a dollar that is not
 * a US dollar says whose it is. The one way of writing an amount (plans/182, part 1), also in the phone apps.
 */
export function ownMoneyText(own: OwnMoney): string {
  return moneyText(own.amount, own.currency);
}

/**
 * Stripe's exchange rate as a person reads one: how much of the host's money one US dollar became
 * ("1.5187" Australian dollars, "160.836" yen). Stripe itself gives the rate between the two
 * smallest units, a US cent and, for Japan, a whole yen: that is 100 times smaller for a money
 * without cents, so it is set right here.
 */
export function ratePerDollar(stripeRate: number, currency: string): string {
  return String(Number(((stripeRate * 100) / 10 ** placesOf(currency)).toPrecision(12)));
}

/**
 * Several shares together in the host's own money. Only when every one of them has such an amount,
 * all in the same money: a total that leaves a share out would be a wrong total, so then there is none.
 */
export function ownMoneySum(shares: readonly { own: OwnMoney | null }[]): OwnMoney | null {
  if (shares.length === 0) return null;
  let amount = 0;
  let currency: string | null = null;
  for (const { own } of shares) {
    if (!own || (currency !== null && own.currency !== currency)) return null;
    currency = own.currency;
    amount += own.amount;
  }
  return currency === null ? null : { amount, currency };
}

/**
 * A share as the earnings page writes it (plans/182, part 9): in the money of its payment, and after it, in
 * brackets, as it stands in the host's own Stripe account, but only where that is another money. A payment in US
 * dollars for a host in Sydney: "$18.72 (A$28.31)". A payment in Australian dollars: "A$76.78", once.
 */
export function shareText(cents: number, currency: string, own: OwnMoney | null): string {
  const text = moneyText(cents, currency);
  return own && own.currency !== currency ? `${text} (${ownMoneyText(own)})` : text;
}

/**
 * Several shares together, as the earnings page writes a total: added up in each money by itself, never across
 * two (plans/182, rule 4). Nearly every host has one money: "A$76.78". A host with shares in two reads both,
 * "$29.36 + A$76.78": `emptyIn`, the money of her price today, first, as on Home (`sumByMoney`), then by their
 * letters. With no share at all: nothing, in `emptyIn`.
 */
export function sharesText(shares: readonly { shareCents: number; payment: { currency: string }; own: OwnMoney | null }[], emptyIn: string = "usd"): string {
  if (shares.length === 0) return moneyText(0, emptyIn);
  const byMoney = new Map<string, Array<{ shareCents: number; own: OwnMoney | null }>>();
  for (const share of shares) {
    const its = byMoney.get(share.payment.currency);
    if (its) its.push(share);
    else byMoney.set(share.payment.currency, [share]);
  }
  const inOrder = [...byMoney].sort(([a], [b]) => (a === emptyIn ? -1 : b === emptyIn ? 1 : a < b ? -1 : 1));
  return inOrder.map(([currency, its]) => shareText(its.reduce((sum, one) => sum + one.shareCents, 0), currency, ownMoneySum(its))).join(" + ");
}

/**
 * An amount of US cents in the host's own money, at the rate of one payment: that payment's
 * dollars became `arrivedAmount` of the host's money when it was paid. Used for the collection
 * charge, which is 25 US cents and is taken from the host's Stripe account in the host's money.
 * Never less than one unit for an amount above nothing.
 */
export function inOwnMoney(cents: number, payment: { chargedCents: number; arrivedAmount: number }): number {
  if (cents <= 0 || payment.chargedCents <= 0) return 0;
  return Math.max(1, Math.round((cents * payment.arrivedAmount) / payment.chargedCents));
}
