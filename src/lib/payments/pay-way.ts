/**
 * Which way a host is paid, and the fee terms of each country
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2a).
 *
 * There are two ways. Connect's way, for the 33 countries of plan 27: Connect charges the
 * customer and later sends the host their share. The host's way, for six more countries where
 * Stripe does not let Connect send money that way: the customer's card is charged in the host's
 * name and the money lands in the host's own Stripe account.
 *
 * The way follows from the host's country at the moment a payment is created. A payment writes down which way
 * it is made (`sellerCountry`, and the account beside it: payments/place.ts), with the fee terms of that moment,
 * so every later step knows, whatever her country is by then. A host can move between the 33 countries and the
 * six (profiles/move.ts, plan 83, part 3): what was written one way stays that way, and what is written after
 * the switch goes the way of her new country. So one host can have payments of both ways.
 *
 * This file lists a country here before a host can be based there: that list is
 * `HOST_COUNTRIES` in profiles/countries.ts, and the six are added to it last (part 6).
 *
 * No database and no network.
 */
import { countryNameSaid } from "@/lib/home/country-names";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { GETTING_PAID_WORDS } from "@/lib/home/getting-paid-words";
import { say } from "@/lib/home/say";
import { CONNECT_PART_BPS, EXAMPLE_PRICE_PER_15_CENTS, examplePriceOf, feeRuleLinesSaid, feeShortSaid, type CountryNote, type FeeWordsView } from "./fee-parts";
import { FEE_TERMS, type FeeSentences } from "./fee-terms";
import { DEFAULT_FEE_TERMS, splitCharge, type FeeTerms, type PriceCurrency } from "./pricing";

export type PayWay = "connect" | "host";

/**
 * Stripe's stated part of a payment made in a host's name, by the host's country, from Stripe's
 * price list of 3 December 2026 (plans/78-six-more-host-countries.md, "What Stripe keeps in each
 * country"). Each percentage includes Stripe's 2% for turning dollars into the host's money.
 *
 * - `homeBps`: with a card from the host's own country.
 * - `otherBps`: with a card from anywhere else.
 * - `nearBps`: Gibraltar only, with a card from the European Economic Area.
 * - `fixedCents`: Stripe's fixed amount for each payment, in US cents at the exchange rate of
 *   that day (30 Australian cents, 50 Singapore cents, 30 New Zealand cents, 2.35 Hong Kong
 *   dollars, 20 pence). It is looked at again when a rate has moved by a cent.
 */
const HOST_WAY: Record<string, { name: string; homeBps: number; otherBps: number; nearBps?: number; fixedCents: number }> = {
  AU: { name: "Australia", homeBps: 365, otherBps: 550, fixedCents: 20 },
  GI: { name: "Gibraltar", homeBps: 350, otherBps: 525, nearBps: 450, fixedCents: 26 },
  HK: { name: "Hong Kong", homeBps: 540, otherBps: 590, fixedCents: 30 },
  JP: { name: "Japan", homeBps: 560, otherBps: 560, fixedCents: 0 },
  NZ: { name: "New Zealand", homeBps: 465, otherBps: 550, fixedCents: 16 },
  SG: { name: "Singapore", homeBps: 540, otherBps: 590, fixedCents: 39 },
  // The other 26 countries (plans/189-every-host-countrys-own-currency.md): since 28 December 2026 every host outside
  // the United States is paid in her own name, because only such a charge can be in her own money. A US-dollar
  // payment for one of them is rare (her price is in her country's money while the founder's switch is open): it
  // carries Stripe's price there from its pages of that day, 2% for the exchange, and the fixed amount in US cents
  // at the European Central Bank's rates of that day, rounded up.
  ...Object.fromEntries(
    (
      [
        ["AT", "Austria"], ["BE", "Belgium"], ["BG", "Bulgaria"], ["HR", "Croatia"], ["CY", "Cyprus"], ["EE", "Estonia"], ["FI", "Finland"],
        ["FR", "France"], ["DE", "Germany"], ["GR", "Greece"], ["IE", "Ireland"], ["IT", "Italy"], ["LV", "Latvia"], ["LT", "Lithuania"],
        ["LU", "Luxembourg"], ["MT", "Malta"], ["NL", "the Netherlands"], ["PT", "Portugal"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["ES", "Spain"],
      ] as const
    ).map(([code, name]) => [code, { name, homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 27 }]),
  ),
  CZ: { name: "Czechia", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 29 },
  DK: { name: "Denmark", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 26 },
  // (Hungary is not here: it stays paid Connect's way and in US dollars, as before plans/189. The forint is counted in
  // hundredths of a unit worth a quarter of a US cent, so its amounts outgrow the whole numbers the database and
  // Stripe's payouts take: see that plan, "What is not built".)
  RO: { name: "Romania", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 20 },
  SE: { name: "Sweden", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 18 },
  LI: { name: "Liechtenstein", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 35 },
  PL: { name: "Poland", homeBps: 350, nearBps: 450, otherBps: 525, fixedCents: 24 },
  NO: { name: "Norway", homeBps: 440, otherBps: 525, fixedCents: 21 },
  CH: { name: "Switzerland", homeBps: 490, otherBps: 525, fixedCents: 35 },
  GB: { name: "the United Kingdom", homeBps: 350, nearBps: 450, otherBps: 515, fixedCents: 26 },
  CA: { name: "Canada", homeBps: 490, otherBps: 570, fixedCents: 21 },
};

/**
 * Stripe's stated part of a payment made in a host's name IN HER OWN MONEY, by the host's country
 * (plans/182-a-hosts-own-currency.md, rule 6): Stripe's price in that country with nothing for an exchange,
 * because none takes place, and its fixed amount in the cents of that money. From Stripe's Australian price
 * list, read on 27 December 2026 (1.65% and 30 Australian cents with an Australian card, 3.5% and 30 cents with
 * any other), and seen to the cent in its test mode that day. A country is listed here when a host there may
 * price in its money; every other host prices in US dollars only.
 */
const OWN_MONEY: Record<string, { currency: PriceCurrency; homeBps: number; otherBps: number; nearBps?: number; fixedCents: number }> = {
  AU: { currency: "aud", homeBps: 165, otherBps: 350, fixedCents: 30 },
  // Every other host country but Japan (plans/189-every-host-countrys-own-currency.md): Stripe's price there from
  // its page "stripe.com/en-<country>/payments/pricing", read on 28 December 2026, and seen to the smallest unit in
  // its test mode that day, with a card from the country, from Germany, from the UK and from the United States.
  // Which cards are "from home" and which are "near" is `cardFrom` below. (A "premium" card costs Stripe's 2.8% in
  // Europe and the UK, not 1.5%; nobody can tell before the charge, so the standard price is written here and
  // Connect carries the rest: the plan, "Open points for the founder". The yen is counted whole and waits for its
  // own part.)
  ...Object.fromEntries(
    ["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"].map((code) => [
      code,
      { currency: "eur" as const, homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 25 },
    ]),
  ),
  CZ: { currency: "czk", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 650 },
  DK: { currency: "dkk", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 180 },
  RO: { currency: "ron", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 100 },
  SE: { currency: "sek", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 180 },
  LI: { currency: "chf", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 30 },
  PL: { currency: "pln", homeBps: 150, nearBps: 250, otherBps: 325, fixedCents: 100 },
  NO: { currency: "nok", homeBps: 240, otherBps: 325, fixedCents: 200 },
  CH: { currency: "chf", homeBps: 290, otherBps: 325, fixedCents: 30 },
  GB: { currency: "gbp", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 20 },
  GI: { currency: "gbp", homeBps: 150, nearBps: 250, otherBps: 315, fixedCents: 20 },
  CA: { currency: "cad", homeBps: 290, otherBps: 370, fixedCents: 30 },
  HK: { currency: "hkd", homeBps: 340, otherBps: 390, fixedCents: 235 },
  NZ: { currency: "nzd", homeBps: 265, otherBps: 350, fixedCents: 30 },
  SG: { currency: "sgd", homeBps: 340, otherBps: 390, fixedCents: 50 },
};

/** The money, other than US dollars, that a host in this country may price in: her country's own. Null where there is none yet. */
export function ownCurrencyOf(hostCountry: string | null | undefined): PriceCurrency | null {
  return (hostCountry && Object.hasOwn(OWN_MONEY, hostCountry) ? OWN_MONEY[hostCountry].currency : null) ?? null;
}

/** The moneys a host in this country may price in (plans/182, decision 3): US dollars, and her country's own where there is one. */
export function priceCurrenciesOf(hostCountry: string | null | undefined): PriceCurrency[] {
  const own = ownCurrencyOf(hostCountry);
  return own ? ["usd", own] : ["usd"];
}

/**
 * Whether a payment in this money can be made for a host in this country: US dollars everywhere, another money
 * only where it is the country's own. Asked before the fee of such a payment is looked up, which refuses the pair
 * (Tom's call was in Australian dollars and he has moved to London since: plans/182, part 11 settles that).
 */
export function canBePaidIn(hostCountry: string | null | undefined, currency: string): boolean {
  return currency === "usd" || ownCurrencyOf(hostCountry) === currency;
}

/**
 * Stripe's part for a payment in a host's name, by her country and the money of the payment: the list above for
 * her own money, the list with the exchange in it for US dollars. Null for a country of Connect's way in US
 * dollars. A pair that has no fee list (Australian dollars for a host in London) is refused: a payment is never
 * written with another pair's fee.
 */
function ratesOf(hostCountry: string, currency: PriceCurrency): { homeBps: number; otherBps: number; nearBps?: number; fixedCents: number } | null {
  if (currency === "usd") return Object.hasOwn(HOST_WAY, hostCountry) ? HOST_WAY[hostCountry] : null;
  const own = ownCurrencyOf(hostCountry);
  if (own === null || own !== currency) throw new Error(`There is no fee list for a payment in "${String(currency)}" for a host in "${hostCountry}".`);
  return OWN_MONEY[hostCountry];
}

/**
 * The smallest amount Stripe pays to a bank in a host-way country, in the smallest unit of that country's money
 * (Stripe's page "Minimum payout amounts per country", docs.stripe.com/payouts, read again on 28 December 2026 for
 * plans/189): 1 euro in every country of the euro, 1 pound in the United Kingdom and Gibraltar, 5 francs in
 * Switzerland and Liechtenstein, 30 Czech koruna, 20 Danish, Norwegian or Swedish kronor, 5 zloty,
 * 5 lei, 1 Singapore dollar, and one unit (a cent, a yen) in Australia, Canada, Hong Kong, Japan and New Zealand.
 */
const SMALLEST_PAYOUT: Record<string, number> = {
  ...Object.fromEntries(["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"].map((code) => [code, 100])),
  GB: 100,
  GI: 100,
  SG: 100,
  CH: 500,
  LI: 500,
  PL: 500,
  RO: 500,
  DK: 2_000,
  NO: 2_000,
  SE: 2_000,
  CZ: 3_000,
};

/** The same by the money a bank is paid in, for a step that knows the payout's money and not its country. */
const SMALLEST_PAYOUT_IN: Record<string, number> = { eur: 100, gbp: 100, sgd: 100, chf: 500, pln: 500, ron: 500, dkk: 2_000, nok: 2_000, sek: 2_000, czk: 3_000 };
export function smallestPayoutIn(currency: string): number {
  return SMALLEST_PAYOUT_IN[currency.toLowerCase()] ?? 1;
}

/** The smallest amount Stripe pays to a bank for a host in this country, in the smallest unit of the host's money. */
export function smallestPayoutOf(hostCountry: string): number {
  return SMALLEST_PAYOUT[hostCountry] ?? 1;
}

/**
 * Stripe does not let money wait in a host's own Stripe account for more than 90 days. So once a share has waited
 * there this many days, the app has what is ready paid to the host's bank by itself, less the usual collection
 * charge (uncollected.ts). The number is ours: it leaves room before Stripe's 90.
 */
export const OWN_ACCOUNT_SEND_AFTER_DAYS = 75;

/** Whether money a customer paid at this moment has waited in the host's own Stripe account long enough for that. */
export function waitedLongEnough(paidAt: Date | null, now: Date): boolean {
  return paidAt !== null && now.getTime() - paidAt.getTime() >= OWN_ACCOUNT_SEND_AFTER_DAYS * 24 * 3_600_000;
}

/** The countries whose hosts are paid the host's way, as two capital letters. */
export const HOST_WAY_COUNTRIES: readonly string[] = Object.keys(HOST_WAY);

/** The European Economic Area: the 27 countries of the European Union, and Iceland, Liechtenstein and Norway. */
const EEA = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO"]);

/**
 * Where a card is from, as Stripe's price list of the host's country sees it (plans/189; its pages of 28 December
 * 2026, and its test mode that day):
 *
 * - For a host in the European Economic Area every card of the Area is a card "from home" (Stripe's "European
 *   Economic Area cards": Marie in Belgium pays the same for a German card as for a Belgian one), and a UK card is
 *   "near" (2.5%). Norway has no price of its own for a UK card: there it is a card from elsewhere.
 * - For a host in the United Kingdom or Gibraltar only a card of her own country is "from home", and a card of the
 *   Area is "near" (2.5%).
 * - Everywhere else (Switzerland, Canada, Australia, …) only a card of her own country is "from home", and no card
 *   is "near": a German card costs a Swiss host what any card from abroad costs (seen in the trial).
 *
 * "near" only matters where the payment was written with a price for it (`feeNearCardBps`).
 */
export function cardFrom(hostCountry: string, cardCountry: string): "home" | "near" | "elsewhere" {
  if (cardCountry === hostCountry) return "home";
  if (EEA.has(hostCountry)) return EEA.has(cardCountry) ? "home" : cardCountry === "GB" ? "near" : "elsewhere";
  if (hostCountry === "GB" || hostCountry === "GI") return EEA.has(cardCountry) ? "near" : "elsewhere";
  return "elsewhere";
}

/** Whose cards are "from home" for a host in this country, in English words for a sentence: the country, or the whole Area. */
export function homeCardsName(hostCountry: string): string {
  return EEA.has(hostCountry) ? "the European Economic Area" : (HOST_WAY[hostCountry]?.name ?? hostCountry);
}

/** Whether every card of the European Economic Area is a card "from home" for a host in this country. */
export function homeIsTheArea(hostCountry: string): boolean {
  return EEA.has(hostCountry);
}

/** Whose cards are "near" for a host in this country, in English words for a sentence. */
export function nearCardsName(hostCountry: string): string {
  return EEA.has(hostCountry) ? "the United Kingdom" : "the European Economic Area";
}

/**
 * What the card payment of a tip costs for a host in this country (plans/78-six-more-host-countries/04-tips.md):
 * Stripe's part with a card from another country, since that is what most customers of these hosts pay with, and
 * nothing of Connect's own. With a card from the host's own country Stripe's part is smaller, and Connect keeps the
 * difference; for today's hosts it is the other way round (a card from abroad costs more, and Connect carries it).
 * Null for a host who is paid Connect's way: a tip's usual terms.
 */
export function hostWayTipTerms(hostCountry: string): FeeTerms | null {
  const rates = Object.hasOwn(HOST_WAY, hostCountry) ? HOST_WAY[hostCountry] : null;
  return rates ? { percentBps: rates.otherBps, fixedCents: rates.fixedCents, foreignCardBps: 0 } : null;
}

/**
 * What the card payment of a tip costs, to the cent, by the card that pays it (plans/182, decision 12 and rule 6):
 * Stripe's price for a card from home, how much more a card from elsewhere costs, and nothing of Connect's own,
 * which keeps nothing of a tip. For a host who is paid in her own name it is Stripe's price in her country, in the
 * money of the tip; for every other host Stripe's price in the United States (2.9% and 30 cents, and 1.5% more
 * with a card from abroad). In the shape a payment is written with, so that the fee is worked out by
 * `feeTermsOnCard` like every other.
 */
export function exactTipTermsFor(hostCountry: string, currency: PriceCurrency = "usd"): PaymentTerms {
  const rates = ratesOf(hostCountry, currency);
  if (!rates) return { sellerCountry: null, feePercentBps: US_CARD.homeBps, feeFixedCents: US_CARD.fixedCents, feeForeignCardBps: US_CARD.otherBps - US_CARD.homeBps, feeNearCardBps: null };
  return {
    sellerCountry: hostCountry,
    feePercentBps: rates.homeBps,
    feeFixedCents: rates.fixedCents,
    feeForeignCardBps: rates.otherBps - rates.homeBps,
    feeNearCardBps: rates.nearBps === undefined ? null : rates.nearBps - rates.homeBps,
  };
}

/**
 * Stripe's price for a card payment by Connect itself, in the United States: 2.9% and 30 cents, 4.4% with a card
 * from abroad. Written out, not worked out from the fee of a call: a change of Connect's own part must not move
 * what the app takes for Stripe's price. (A test holds the two together as they are today.)
 */
const US_CARD = { homeBps: 290, otherBps: 440, fixedCents: 30 };

/**
 * Which way a host in this country is paid. Since 28 December 2026 (plans/189) the host's way for every country
 * outside the United States: only a charge in her own name can be in her own money. Connect's way for the United
 * States (and for a country the app has no fee list for).
 */
export function payWayOf(country: string): PayWay {
  return Object.hasOwn(HOST_WAY, country) ? "host" : "connect";
}

/** The fee terms a payment is written with, and the way it is made: the columns of the same names on a payment. */
export type PaymentTerms = {
  /** The host's country when the payment is made in the host's name; null for Connect's way. */
  sellerCountry: string | null;
  feePercentBps: number;
  feeFixedCents: number;
  feeForeignCardBps: number;
  /** In place of `feeForeignCardBps` for a card from the European Economic Area (Gibraltar); null where there is no such rate. */
  feeNearCardBps: number | null;
};

/**
 * What a new card payment for a host in this country is written with, in the money of the payment (US dollars
 * when it is not said). For Connect's way it is what every payment has always had. For the host's way: Connect's
 * 2% plus Stripe's part with a card from the host's own country, and how much more a card from elsewhere costs;
 * in her own money that is Stripe's price without the exchange (plans/182, rule 6), with the fixed amount in the
 * cents of that money.
 */
export function paymentTermsFor(hostCountry: string, currency: PriceCurrency = "usd"): PaymentTerms {
  const rates = ratesOf(hostCountry, currency);
  if (!rates) return { sellerCountry: null, feePercentBps: DEFAULT_FEE_TERMS.percentBps, feeFixedCents: DEFAULT_FEE_TERMS.fixedCents, feeForeignCardBps: DEFAULT_FEE_TERMS.foreignCardBps, feeNearCardBps: null };
  return {
    sellerCountry: hostCountry,
    feePercentBps: rates.homeBps + CONNECT_PART_BPS,
    feeFixedCents: rates.fixedCents,
    feeForeignCardBps: rates.otherBps - rates.homeBps,
    feeNearCardBps: rates.nearBps === undefined ? null : rates.nearBps - rates.homeBps,
  };
}

/**
 * What is written on a payment about its way (plan 83, part 3, piece 3a): the host's country, and the Stripe
 * account of hers the payment is made into, for a payment made in the host's name; nothing for Connect's way.
 * A payment keeps the account it was made for, also after the host has moved to another country.
 */
export type MadeFor = { sellerCountry: string | null; sellerAccountId: string | null };

/**
 * Whether a payment written this way is paid in the place where the host is today: then what is known about her
 * linked account (`payoutsReady`) is also what is known about this payment's account.
 */
export function madeForHerPlaceNow(payment: MadeFor, place: { country: string | null; accountId: string | null }): boolean {
  if (payment.sellerCountry === null) return place.country === null || payWayOf(place.country) === "connect";
  return payment.sellerCountry === place.country && (payment.sellerAccountId === null || payment.sellerAccountId === place.accountId);
}

/**
 * The account a payment in the host's name is made into: the one written on it. A payment from before the account
 * was written down has none; it is the linked account, as long as that is still in the payment's country.
 * Null when there is none (and for a payment made Connect's way).
 */
export function accountOf(payment: MadeFor, place: { country: string | null; accountId: string | null }): string | null {
  if (payment.sellerCountry === null) return null;
  return payment.sellerAccountId ?? (place.country === payment.sellerCountry ? place.accountId : null);
}

/** The country whose cards carry no extra percentage on this payment: the host's own for the host's way, the United States for Connect's. */
export function homeCardCountry(terms: Pick<PaymentTerms, "sellerCountry">): string {
  return terms.sellerCountry ?? "US";
}

/** That country in words, for a sentence: "the United States", "Australia". */
export function homeCardCountryName(terms: Pick<PaymentTerms, "sellerCountry">): string {
  return terms.sellerCountry === null ? "the United States" : (HOST_WAY[terms.sellerCountry]?.name ?? terms.sellerCountry);
}

/**
 * The terms the fee of a payment is worked out with, for the card that paid it: what
 * `splitCharge` is given. A card whose country is not known yet counts as a card from home, as it
 * always has. For Gibraltar a card from the European Economic Area has the smaller extra
 * percentage that was written on the payment, and `nearCard` says so.
 *
 * One exception (plans/182, part 6): a payment in the host's name in her own money. There Stripe's price for a card
 * from home is far below its price for any other (1.65% against 3.5% in Australia), and Connect pays Stripe out of
 * the fee it is given. So a card whose country Stripe does not tell counts as a card from elsewhere: counted as
 * from home, a card that is not would leave Connect 6 cents of A$40.00 instead of 80.
 */
export function feeTermsOnCard(payment: PaymentTerms & { cardCountry: string | null; /** The money of the payment. Asked of everyone: left out, a card of unknown country would silently get the cheaper rate. */ currency: string }): { terms: FeeTerms; foreignCard: boolean; nearCard: boolean } {
  const ownMoney = payment.sellerCountry !== null && payment.currency !== "usd";
  const from = payment.cardCountry === null ? (ownMoney ? "elsewhere" : "home") : payment.sellerCountry === null ? (payment.cardCountry === "US" ? "home" : "elsewhere") : cardFrom(payment.sellerCountry, payment.cardCountry);
  const foreignCard = from !== "home";
  // (A "near" card on a payment written without a price for it is a card from elsewhere.)
  const nearCard = from === "near" && payment.feeNearCardBps !== null;
  return { terms: { percentBps: payment.feePercentBps, fixedCents: payment.feeFixedCents, foreignCardBps: nearCard ? payment.feeNearCardBps! : payment.feeForeignCardBps }, foreignCard, nearCard };
}

/**
 * The fee of a taking in the host's name: the whole fee by the payment's own terms and the card that paid (Stripe's
 * part and Connect's together). Stripe gives it to Connect and the rest to the host.
 */
export function hostWayFeeCents(payment: PaymentTerms & { cardCountry: string | null; currency: string }, amountCents: number): number {
  const onCard = feeTermsOnCard(payment);
  return splitCharge(amountCents, onCard.terms, onCard.foreignCard).feeCents;
}

/**
 * What the sentences about the fee say for a host in this country (fee-parts.ts). Nothing for the
 * 33 countries of Connect's way: their sentences are the ones written there.
 */
export function feeWordsViewFor(hostCountry: string, currency: PriceCurrency = "usd"): FeeWordsView | undefined {
  if (!ratesOf(hostCountry, currency)) return undefined;
  const written = paymentTermsFor(hostCountry, currency);
  return {
    terms: { percentBps: written.feePercentBps, fixedCents: written.feeFixedCents, foreignCardBps: written.feeForeignCardBps },
    // Whose cards are "from home": her country's, or for a host in the European Economic Area the whole Area's (`cardFrom`).
    home: homeCardsName(hostCountry),
    homeCode: hostCountry,
    homeIsArea: EEA.has(hostCountry),
    nearCardBps: written.feeNearCardBps,
    // In her own money nothing is exchanged, so the sentence about the exchange is not said, and every amount is in that money.
    exchangeIncluded: currency === "usd",
    currency,
  };
}

/**
 * For the sign-up form (plans/78, part 6; the founder's point of 4 December 2026): what someone who picks a country
 * whose hosts are paid in their own name reads before she applies. One short line, what she gets of a 15-minute call
 * at the example price with a card from home; and behind the fold `label` the rest, a line each: that the card is
 * charged in her own name, her fee, the cards that cost more, what a collection costs, her name on the customer's
 * card statement, and her earnings waiting in her own Stripe account. By country, as two capital letters.
 *
 * Until 29 December 2026 all of this stood under the country as one paragraph, with the example worked out for each
 * kind of card; the founder: "way to long". The worked example stays under the price field of a host's profile.
 *
 * Whole sentences of the area "fee-terms" (plans/171, piece 3h). `terms`: that area as handed out for the reader.
 * Her country's name stands inside a sentence, so it follows that sentence's language. `currency`: the money the
 * amounts are written in, US dollars when it is not said.
 */
function countryFeeNote(terms: FeeSentences, code: string, currency: PriceCurrency | undefined, label: string, language: Language): CountryNote {
  const inside = sentenceLanguage(terms.six.intro, FEE_TERMS.six.intro, language);
  const view = feeWordsViewFor(code, currency);
  return {
    line: feeShortSaid(terms, currency ? examplePriceOf(currency) : EXAMPLE_PRICE_PER_15_CENTS, view, language),
    label,
    more: [
      say(terms.six.intro, { country: inside === ENGLISH ? HOST_WAY[code].name : countryNameSaid(code, HOST_WAY[code].name, inside) }, language),
      ...feeRuleLinesSaid(terms, view, language),
      terms.six.statement,
      say(terms.six.wait, { days: OWN_ACCOUNT_SEND_AFTER_DAYS }, language),
    ],
  };
}

/** The note of every country whose hosts are paid in their own name, for a price in US dollars. `label`: the fold's name, "Fees and how I am paid" (the area "payouts"). */
export function signUpFeeNotesSaid(terms: FeeSentences, language: Language = ENGLISH, label: string = GETTING_PAID_WORDS.feesFold): Record<string, CountryNote> {
  return Object.fromEntries(HOST_WAY_COUNTRIES.map((code) => [code, countryFeeNote(terms, code, undefined, label, language)]));
}

/** The same in English, to the letter as before: for the tests and the check scripts. */
export const signUpFeeNotes = (): Record<string, CountryNote> => signUpFeeNotesSaid(FEE_TERMS, ENGLISH);

/**
 * The same note for someone whose price is in her country's own money (plans/182, part 4; plans/189), by country:
 * her fee in that money, with no exchange in it, and what a collection costs her, which is not the 25 cents of a US
 * dollar host (the founder, 27 December 2026: she is told ahead of time). Only countries with a money of their own
 * on the fee list are in it.
 */
export function signUpOwnMoneyNotesSaid(terms: FeeSentences, language: Language = ENGLISH, label: string = GETTING_PAID_WORDS.feesFold): Record<string, CountryNote> {
  return Object.fromEntries(
    HOST_WAY_COUNTRIES.flatMap((code) => {
      const own = ownCurrencyOf(code);
      return own ? [[code, countryFeeNote(terms, code, own, label, language)]] : [];
    }),
  );
}
