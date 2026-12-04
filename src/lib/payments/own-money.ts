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

/** An amount in a host's own money: Stripe's smallest unit of it (cents; whole yen) and Stripe's three letters for the money. */
export type OwnMoney = { amount: number; currency: string };

const formatOf = (currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() });

/** How many places a money has after its point: two for most, none for the yen. Stripe counts in the same smallest unit. */
export function placesOf(currency: string): number {
  return formatOf(currency).resolvedOptions().maximumFractionDigits ?? 2;
}

/** "A$28.31", "¥2,744", "£14.02", "SGD 25.10": written as an American page writes it, so that a dollar that is not a US dollar says whose it is. */
export function ownMoneyText(own: OwnMoney): string {
  // (An American page puts a space that does not break after "SGD": a plain one here.)
  return formatOf(own.currency).format(own.amount / 10 ** placesOf(own.currency)).replace(/\u00a0/g, " ");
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

/** An amount in dollars, with the same in the host's own money after it where there is one: "$18.72 (A$28.31)". */
export function withOwnMoney(dollars: string, own: OwnMoney | null): string {
  return own ? `${dollars} (${ownMoneyText(own)})` : dollars;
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
