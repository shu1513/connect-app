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
import { APP_NAME } from "@/lib/home/app-name";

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
 * What the sentences about the fee need to know about a host's country: the terms the code
 * charges by there, whose cards are "from home", the smaller extra percentage for a card from
 * the European Economic Area where there is one (Gibraltar), and whether Stripe's part includes
 * turning dollars into the host's own money. `feeWordsViewFor` in pay-way.ts gives it for a
 * country; without one the sentences are those of the 33 countries of plan 27.
 */
export type FeeWordsView = { terms: FeeTerms; home: string; nearCardBps: number | null; exchangeIncluded: boolean };

const CONNECT_WAY_VIEW: FeeWordsView = { terms: DEFAULT_FEE_TERMS, home: "the United States", nearCardBps: null, exchangeIncluded: false };

/** "2.9% plus 30 cents", or "5.6%" where Stripe has no fixed amount. */
const rateWords = (bps: number, fixedCents: number) => `${percentOf(bps)}%${fixedCents > 0 ? ` plus ${fixedCents} cents` : ""}`;

/** The cards that cost more than a card from home, each with where it is from and how much more: none, one or (Gibraltar) two. */
function dearerCards(view: FeeWordsView): Array<{ from: string; bps: number }> {
  if (view.terms.foreignCardBps <= 0) return [];
  if (view.nearCardBps === null) return [{ from: `from outside ${view.home}`, bps: view.terms.foreignCardBps }];
  return [
    { from: "from the European Economic Area", bps: view.nearCardBps },
    { from: "from anywhere else", bps: view.terms.foreignCardBps },
  ];
}

/**
 * The fee in words, for the paragraph under "Getting paid" (the website and the phone apps). The
 * numbers are read from the terms the code charges by, so the sentence cannot drift from them.
 */
export function feeRuleWords(view: FeeWordsView = CONNECT_WAY_VIEW): string {
  const { terms } = view;
  const dearer = dearerCards(view);
  const cards =
    dearer.length === 0
      ? ""
      : dearer.length === 1
        ? ` A card ${dearer[0].from} costs another ${percentOf(dearer[0].bps)}%.`
        : ` A card ${dearer[0].from} costs another ${percentOf(dearer[0].bps)}%, and a card ${dearer[1].from} outside ${view.home} another ${percentOf(dearer[1].bps)}%.`;
  // Kept short on purpose (the founder, 6 December 2026): the whole fee first, then its two parts in one sentence.
  return (
    `The fee is ${rateWords(terms.percentBps, terms.fixedCents)} per paid call${dearer.length === 0 ? ", whatever card the customer pays with" : ""}: ` +
    // The founder, 21 December 2026: say what each fee is for, in his words of the "Become a host" page.
    `${APP_NAME}'s fee for hosting is ${percentOf(CONNECT_PART_BPS)}%, and the card payment company, Stripe, has a payment processing fee of ${rateWords(terms.percentBps - CONNECT_PART_BPS, terms.fixedCents)}.` +
    `${view.exchangeIncluded ? " Stripe's fee includes its 2% for turning dollars into your own money." : ""}` +
    cards +
    // The founder, 7 December 2026: say whose charge the 25 cents is (Stripe takes it from Connect for each payout).
    ` Each collection costs ${PAYOUT_FEE_CENTS} cents, which is Stripe's charge.`
  );
}

/**
 * The fee worked out for one price, for the line under the price field: what a host gets of a
 * 15-minute call, the two parts with their rates and the total percentage, with a card from
 * home and with each kind of card that costs more. It stands on the sign-up form too, so nobody
 * applies without having read the rates.
 */
export function feeExampleWords(pricePer15Cents: number, options: { example?: boolean; view?: FeeWordsView } = {}): string {
  const view = options.view ?? CONNECT_WAY_VIEW;
  const { terms } = view;
  const home = splitCharge(pricePer15Cents, terms, false);
  const parts = feeParts({ paidCents: pricePer15Cents, feeCents: home.feeCents, percentBps: terms.percentBps });
  const others = dearerCards(view).map((card) => {
    const split = splitCharge(pricePer15Cents, { ...terms, foreignCardBps: card.bps }, true);
    const stripeCents = feeParts({ paidCents: pricePer15Cents, feeCents: split.feeCents, percentBps: terms.percentBps }).stripeCents;
    return ` With a card ${card.from}, Stripe's fee is ${moneyText(stripeCents)} (another ${percentOf(card.bps)}% of the payment), so ${percentText(split.feeCents, pricePer15Cents)} in total, and you get ${moneyText(split.hostShareCents)}.`;
  });
  return (
    `${options.example ? "For example, of" : "Of"} a 15-minute call at ${moneyText(pricePer15Cents)}${view.exchangeIncluded ? `, paid with a card from ${view.home},` : ""} you get ${moneyText(home.hostShareCents)} (${percentText(home.hostShareCents, pricePer15Cents)}). ` +
    `${APP_NAME}'s fee for hosting is ${moneyText(parts.connectCents)} (${percentOf(CONNECT_PART_BPS)}%), and the card payment company, Stripe, has a payment processing fee of ${moneyText(parts.stripeCents)} (${rateWords(terms.percentBps - CONNECT_PART_BPS, terms.fixedCents)}): ` +
    `${percentText(home.feeCents, pricePer15Cents)} in total.` +
    others.join("")
  );
}

/**
 * The one line under the price field of a host who has a profile (the founder, 21 December 2026: less to read): what
 * she gets of a 15-minute call, with a card from home. It names the card where another card would leave her less.
 * The whole example stands folded under it, and on the sign-up form in full.
 */
export function feeShortWords(pricePer15Cents: number, view: FeeWordsView = CONNECT_WAY_VIEW): string {
  const home = splitCharge(pricePer15Cents, view.terms, false);
  const namesCard = dearerCards(view).length > 0 || view.exchangeIncluded;
  return `At ${moneyText(pricePer15Cents)} per 15 minutes you get ${moneyText(home.hostShareCents)}${namesCard ? ` with a card from ${view.home}` : ""}.`;
}

/** The price a new host's form starts with, which the example on the sign-up form is worked out for: $20. */
export const EXAMPLE_PRICE_PER_15_CENTS = 2000;
