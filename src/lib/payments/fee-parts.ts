/**
 * The fee, shown as its two parts (plans/78-six-more-host-countries/01-the-fee-in-two-parts.md):
 * Stripe's part, which is what the card payment costs, and Connect's part, which is 2%.
 *
 * Nothing here decides an amount. The whole fee and the host's share are still worked out by
 * `splitCharge` in pricing.ts, exactly as before. This file only says how much of that fee is
 * whose, and writes the sentences, so that every page and the phone apps say the same.
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { DEFAULT_FEE_TERMS, PAYOUT_FEE_CENTS, splitCharge, type FeeTerms } from "./pricing";

/** Connect's own part of the fee, in hundredths of a percent: 2%. The rest of the fee is Stripe's part. */
export const CONNECT_PART_BPS = 200;

/**
 * The two parts of a fee that was taken. Connect's part is 2% of what the customer paid, rounded
 * to the cent (halves up), and never more than the whole fee; Stripe's part is the rest. So the
 * two always add up to the fee, also after a refund and for a member's month.
 *
 * `percentBps` is the percentage the payment was written with. A payment written with less than
 * 2% (none is today) has all of its percentage as Connect's part.
 */
export function feeParts(input: { paidCents: number; feeCents: number; percentBps: number }): { stripeCents: number; connectCents: number } {
  const bps = Math.min(CONNECT_PART_BPS, Math.max(0, input.percentBps));
  const connectCents = Math.min(input.feeCents, Math.floor((2 * input.paidCents * bps + 10_000) / 20_000));
  return { stripeCents: input.feeCents - connectCents, connectCents };
}

/** "93.6%", "2%": a part of a whole, to one place after the point. Empty when there is no whole. */
export function percentText(partCents: number, wholeCents: number): string {
  return wholeCents > 0 ? `${Math.round((partCents * 1000) / wholeCents) / 10}%` : "";
}

/** "2.9", "2": hundredths of a percent as a percentage, without a needless ".0". */
const percentOf = (bps: number) => String(bps / 100);

/**
 * The fee in words, for the paragraph under "Getting paid" (the website and the phone apps). The
 * numbers are read from the terms the code charges by, so the sentence cannot drift from them.
 */
export function feeRuleWords(terms: FeeTerms = DEFAULT_FEE_TERMS): string {
  return (
    `The fee has two parts. Stripe's part, for the card payment: ${percentOf(terms.percentBps - CONNECT_PART_BPS)}% plus ${terms.fixedCents} cents per paid call, ` +
    `and another ${percentOf(terms.foreignCardBps)}% of the payment when the customer's card is from outside the United States. Connect's part: ${percentOf(CONNECT_PART_BPS)}%. ` +
    `Together that is ${percentOf(terms.percentBps)}% plus ${terms.fixedCents} cents. ` +
    `If Stripe's own bill for a payment is a little more or less than its part, that is Connect's, not yours. Each time you collect, ${PAYOUT_FEE_CENTS} cents are taken.`
  );
}

/**
 * The fee worked out for one price, for the line under the price field: what a host gets of a
 * 15-minute call, the two parts with their rates and the total percentage, with a card from the
 * United States and with any other. It stands on the sign-up form too, so nobody applies without
 * having read the rates.
 */
export function feeExampleWords(pricePer15Cents: number, options: { example?: boolean; terms?: FeeTerms } = {}): string {
  const terms = options.terms ?? DEFAULT_FEE_TERMS;
  const home = splitCharge(pricePer15Cents, terms, false);
  const abroad = splitCharge(pricePer15Cents, terms, true);
  const parts = feeParts({ paidCents: pricePer15Cents, feeCents: home.feeCents, percentBps: terms.percentBps });
  const partsAbroad = feeParts({ paidCents: pricePer15Cents, feeCents: abroad.feeCents, percentBps: terms.percentBps });
  return (
    `${options.example ? "For example, of" : "Of"} a 15-minute call at ${moneyText(pricePer15Cents)} you get ${moneyText(home.hostShareCents)} (${percentText(home.hostShareCents, pricePer15Cents)}). ` +
    `Stripe's part is ${moneyText(parts.stripeCents)} (${percentOf(terms.percentBps - CONNECT_PART_BPS)}% plus ${terms.fixedCents} cents) and Connect's part is ${moneyText(parts.connectCents)} (${percentOf(CONNECT_PART_BPS)}%): ` +
    `${percentText(home.feeCents, pricePer15Cents)} in total. ` +
    `With a card from outside the United States, Stripe's part is higher by ${percentOf(terms.foreignCardBps)}% of the payment (${moneyText(partsAbroad.stripeCents)}), so ${percentText(abroad.feeCents, pricePer15Cents)} in total, and you get ${moneyText(abroad.hostShareCents)}.`
  );
}

/** The price a new host's form starts with, which the example on the sign-up form is worked out for: $20. */
export const EXAMPLE_PRICE_PER_15_CENTS = 2000;
