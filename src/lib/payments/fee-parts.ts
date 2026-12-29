/**
 * The fee, shown as its two parts (plans/78-six-more-host-countries/01-the-fee-in-two-parts.md):
 * Stripe's part, which is what the card payment costs, and Connect's part, which is 2%.
 *
 * Nothing here decides an amount. The whole fee and the host's share are still worked out by
 * `splitCharge` in pricing.ts, exactly as before. This file only says how much of that fee is
 * whose, and fills the sentences, so that every page and the phone apps say the same. The sentences
 * themselves stand in the area "fee-terms" (./fee-terms.ts; plans/171, piece 3h).
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { DEFAULT_FEE_TERMS, priceLimitsOf, splitCharge, type FeeTerms, type PriceCurrency } from "./pricing";
import { APP_NAME } from "@/lib/home/app-name";
import type { FeeLine } from "@/lib/home/fee-line";
import { countryNameSaid } from "@/lib/home/country-names";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { percentIn } from "@/lib/home/percent";
import { say, type BlanksOf } from "@/lib/home/say";
import { FEE_TERMS, type FeeSentences } from "./fee-terms";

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

/**
 * What the sentences about the fee need to know about a host's country: the terms the code
 * charges by there, whose cards are "from home" (the country's name as an English sentence says it, and its two
 * letters, for a sentence in another language), the smaller extra percentage for a card from
 * the European Economic Area where there is one (Gibraltar), and whether Stripe's part includes
 * turning dollars into the host's own money. `feeWordsViewFor` in pay-way.ts gives it for a
 * country; without one the sentences are those of the 33 countries of plan 27.
 */
export type FeeWordsView = {
  terms: FeeTerms;
  home: string;
  homeCode: string;
  nearCardBps: number | null;
  /**
   * Her home is the whole European Economic Area, not one country (plans/189: a host in the Area, for whom every
   * card of the Area costs the same): `home` is then "the European Economic Area", and the dearer "near" card, where
   * there is one, is a UK card. The Area has no name in the other languages here yet, so its sentences are said in
   * English until they are translated with it.
   */
  homeIsArea?: boolean;
  exchangeIncluded: boolean;
  /** The money the host's price is in (plans/182): every amount of the sentences is written in it, and their cents are its cents. US dollars when it is not said. */
  currency?: PriceCurrency;
};

const CONNECT_WAY_VIEW: FeeWordsView = { terms: DEFAULT_FEE_TERMS, home: "the United States", homeCode: "US", nearCardBps: null, exchangeIncluded: false };

/** The cards that cost more than a card from home, each with where it is from and how much more: none, one or (Gibraltar) two. */
function dearerCards(view: FeeWordsView): Array<{ from: "outside" | "near" | "elsewhere"; bps: number }> {
  if (view.terms.foreignCardBps <= 0) return [];
  if (view.nearCardBps === null) return [{ from: "outside", bps: view.terms.foreignCardBps }];
  return [
    { from: "near", bps: view.nearCardBps },
    { from: "elsewhere", bps: view.terms.foreignCardBps },
  ];
}

/**
 * One sentence of the fee wording, filled for a reader (plans/171, piece 3h). `said` is the sentence as it was
 * handed out for her, `english` the same entry of the English object. What stands INSIDE the sentence (a
 * percentage's number, a country's name) is written in the sentence's own language: English while the sentence
 * still waits for its translation, so that it is never half one language and half another.
 */
function filled<T extends string>(said: T, english: T, language: Language, values: (inside: Language) => BlanksOf<T>): string {
  return say(said, values(sentenceLanguage(said, english, language)), language);
}

/** The country whose cards are "from home", as a sentence in this language names it: "the United States", "Australien". */
const homeIn = (view: FeeWordsView, inside: Language): string => (inside === ENGLISH || view.homeIsArea ? view.home : countryNameSaid(view.homeCode, view.home, inside));

/** The sentences a view is said with: the reader's, or the English ones where her home is the whole Area (see `homeIsArea`). */
const sentencesFor = (terms: FeeSentences, view: FeeWordsView): FeeSentences => (view.homeIsArea ? FEE_TERMS : terms);
/** And the language their numbers are written in: English with the English sentences. */
const languageFor = (language: Language, view: FeeWordsView): Language => (view.homeIsArea ? ENGLISH : language);

/**
 * Whether the fixed amounts of this view are written out ("€0.25") and not counted in cents: every money but US and
 * Australian dollars, whose sentences stay as they were (plans/189).
 */
const amountsWritten = (view: FeeWordsView): boolean => view.currency !== undefined && view.currency !== "usd" && view.currency !== "aud";

/** A part of a whole as a percentage's number, to one place after the point: "93.6". Empty when there is no whole. */
const partIn = (partCents: number, wholeCents: number, inside: Language): string => (wholeCents > 0 ? percentIn(Math.round((partCents * 1000) / wholeCents) * 10, inside) : "");

/**
 * What a collection of earnings costs, as one sentence: "In addition, a 25¢ payout fee is taken each time you
 * collect to cover Stripe's charges to send money to your bank.", and in a money where Stripe's charge grows with
 * the amount (Australian dollars, plans/182, decision 9) "In addition, a payout fee of 0.25% plus 25¢ is taken each
 * time you collect to cover Stripe's charges to send money to your bank." Said to a host before she earns
 * anything (the founder, 27 December 2026): among her fee lines, and under her country on the sign-up form.
 */
export function feeCollectionSaid(terms: FeeSentences, view: FeeWordsView = CONNECT_WAY_VIEW, language: Language = ENGLISH): string {
  const limits = priceLimitsOf(view.currency);
  if (amountsWritten(view))
    return filled(terms.rule.collectionAmount, FEE_TERMS.rule.collectionAmount, language, (inside) => ({ percent: percentIn(limits.payoutFeeBps, inside), amount: moneyText(limits.payoutFeeCents, view.currency) }));
  if (limits.payoutFeeBps === 0) return filled(terms.rule.collection, FEE_TERMS.rule.collection, language, () => ({ cents: limits.payoutFeeCents }));
  return filled(terms.rule.collectionWithPercent, FEE_TERMS.rule.collectionWithPercent, language, (inside) => ({ percent: percentIn(limits.payoutFeeBps, inside), cents: limits.payoutFeeCents }));
}

/**
 * The fee in words, for the lines behind "Fees and how I am paid" (the website and the phone apps): one whole
 * sentence each. The numbers are read from the terms the code charges by, so a sentence cannot drift from them.
 * `terms`: the area "fee-terms" as handed out for the reader.
 */
export function feeRuleLinesSaid(reader: FeeSentences, view: FeeWordsView = CONNECT_WAY_VIEW, readerLanguage: Language = ENGLISH): string[] {
  const terms = sentencesFor(reader, view);
  const language = languageFor(readerLanguage, view);
  const charged = view.terms;
  const dearer = dearerCards(view);
  const one = <Key extends keyof FeeSentences["rule"]>(key: Key, values: (inside: Language) => BlanksOf<FeeSentences["rule"][Key]>) => filled(terms.rule[key], FEE_TERMS.rule[key], language, values);
  // Kept short on purpose (the founder, 6 December 2026): the whole fee first, then its two parts in one sentence.
  // The founder, 21 December 2026: say what each fee is for, in his words of the "Become a host" page.
  const whole = (inside: Language) => ({ app: APP_NAME, percent: percentIn(charged.percentBps, inside), hosting: percentIn(CONNECT_PART_BPS, inside), stripe: percentIn(charged.percentBps - CONNECT_PART_BPS, inside), cents: charged.fixedCents });
  return [
    charged.fixedCents > 0 && amountsWritten(view)
      ? one("fixedAmount", (inside) => ({ ...whole(inside), amount: moneyText(charged.fixedCents, view.currency) }))
      : charged.fixedCents > 0
        ? one(dearer.length === 0 ? "fixedAnyCard" : "fixed", whole)
        : one(dearer.length === 0 ? "plainAnyCard" : "plain", whole),
    ...(view.exchangeIncluded ? [terms.rule.exchange] : []),
    ...(dearer.length === 1 ? [one("cardOutside", (inside) => ({ home: homeIn(view, inside), more: percentIn(dearer[0].bps, inside) }))] : []),
    ...(dearer.length === 2
      ? [one(view.homeIsArea ? "cardsUkAndElsewhere" : "cardsNearAndElsewhere", (inside) => ({ home: homeIn(view, inside), near: percentIn(dearer[0].bps, inside), far: percentIn(dearer[1].bps, inside) }))]
      : []),
    feeCollectionSaid(reader, view, readerLanguage),
  ];
}

/**
 * The fee worked out for one price, for the line under the price field: what a host gets of a
 * 15-minute call, the two parts with their rates and the total percentage, with a card from
 * home and with each kind of card that costs more. It stands on the sign-up form too, so nobody
 * applies without having read the rates. Whole sentences, one after the other.
 */
export function feeExampleSaid(reader: FeeSentences, pricePer15Cents: number, options: { example?: boolean; view?: FeeWordsView } = {}, readerLanguage: Language = ENGLISH): string {
  const view = options.view ?? CONNECT_WAY_VIEW;
  const terms = sentencesFor(reader, view);
  const language = languageFor(readerLanguage, view);
  const charged = view.terms;
  const home = splitCharge(pricePer15Cents, charged, false);
  const parts = feeParts({ paidCents: pricePer15Cents, feeCents: home.feeCents, percentBps: charged.percentBps });
  const one = <Key extends keyof FeeSentences["example"]>(key: Key, values: (inside: Language) => BlanksOf<FeeSentences["example"][Key]>) => filled(terms.example[key], FEE_TERMS.example[key], language, values);
  const money = (cents: number) => moneyText(cents, view.currency);
  const first = (inside: Language) => ({ price: money(pricePer15Cents), home: homeIn(view, inside), share: money(home.hostShareCents), percent: partIn(home.hostShareCents, pricePer15Cents, inside) });
  const twoParts = (inside: Language) => ({
    app: APP_NAME,
    hostingFee: money(parts.connectCents),
    hosting: percentIn(CONNECT_PART_BPS, inside),
    stripeFee: money(parts.stripeCents),
    stripe: percentIn(charged.percentBps - CONNECT_PART_BPS, inside),
    cents: charged.fixedCents,
    total: partIn(home.feeCents, pricePer15Cents, inside),
  });
  const others = dearerCards(view).map((card) => {
    const split = splitCharge(pricePer15Cents, { ...charged, foreignCardBps: card.bps }, true);
    const stripeCents = feeParts({ paidCents: pricePer15Cents, feeCents: split.feeCents, percentBps: charged.percentBps }).stripeCents;
    return one(card.from === "outside" ? "cardOutside" : card.from === "near" ? (view.homeIsArea ? "cardNearUk" : "cardNear") : "cardElsewhere", (inside) => ({
      home: homeIn(view, inside),
      stripeFee: money(stripeCents),
      more: percentIn(card.bps, inside),
      total: partIn(split.feeCents, pricePer15Cents, inside),
      share: money(split.hostShareCents),
    }));
  });
  // A host who is paid in her own name reads which card the first figure is for: with the exchange in it (plans/78),
  // and in her own money too (plans/182), where a card from elsewhere is the usual one for many of her customers.
  const namesHomeCard = view.exchangeIncluded || (view.currency ?? "usd") !== "usd";
  return [
    options.example ? one(namesHomeCard ? "forExampleHomeCard" : "forExample", first) : one(namesHomeCard ? "ofHomeCard" : "of", first),
    charged.fixedCents > 0 && amountsWritten(view)
      ? one("partsFixedAmount", (inside) => ({ ...twoParts(inside), amount: money(charged.fixedCents) }))
      : charged.fixedCents > 0
        ? one("partsFixed", twoParts)
        : one("partsPlain", twoParts),
    ...others,
  ].join(" ");
}

/**
 * The ONE line under the price field (the sign-up form, and where a host changes her country), for a country whose
 * hosts are paid in their own name: "If a 15-minute call costs €20.00, you get €19.05: Creator Blvd's fee for
 * hosting is 2% (€0.40) and Stripe's payment processing fee is 1.5% plus €0.25 (€0.55). A card from another country
 * can cost up to 1.65% more." It follows the field while she types, so what comes from here is the sentence with
 * its four amounts left blank and the numbers that fill them (home/fee-line.ts). What she gets is worked out for a
 * card from home; the last sentence stands only where some card costs more, and names the most any of them adds.
 * No kind of card is named (see `country` in fee-terms.ts for the founder's words).
 */
export function feeCountryLineOf(terms: FeeSentences, view: FeeWordsView = CONNECT_WAY_VIEW, language: Language = ENGLISH): FeeLine {
  const charged = view.terms;
  const one = <Key extends keyof FeeSentences["country"]>(key: Key, values: (inside: Language) => BlanksOf<FeeSentences["country"][Key]>) => filled(terms.country[key], FEE_TERMS.country[key], language, values);
  // (The four amounts stay blank: each is handed its own name back.)
  const cuts = (inside: Language) => ({ price: "{price}", share: "{share}", hostingFee: "{hostingFee}", stripeFee: "{stripeFee}", app: APP_NAME, hosting: percentIn(CONNECT_PART_BPS, inside), stripe: percentIn(charged.percentBps - CONNECT_PART_BPS, inside) });
  const most = Math.max(0, ...dearerCards(view).map((card) => card.bps));
  const text = [
    charged.fixedCents > 0 && amountsWritten(view)
      ? one("lineAmount", (inside) => ({ ...cuts(inside), amount: moneyText(charged.fixedCents, view.currency) }))
      : charged.fixedCents > 0
        ? one("lineCents", (inside) => ({ ...cuts(inside), cents: charged.fixedCents }))
        : one("linePlain", cuts),
    ...(most > 0 ? [one("otherCards", (inside) => ({ more: percentIn(most, inside) }))] : []),
  ].join(" ");
  return { text, percentBps: charged.percentBps, fixedCents: charged.fixedCents, hostingBps: CONNECT_PART_BPS, currency: view.currency ?? "usd" };
}

/**
 * The one line under the price field of a host who has a profile (the founder, 21 December 2026: less to read): what
 * she gets of a 15-minute call, with a card from home. It names the card where another card would leave her less.
 * The whole example stands folded under it, and on the sign-up form in full.
 */
export function feeShortSaid(reader: FeeSentences, pricePer15Cents: number, view: FeeWordsView = CONNECT_WAY_VIEW, readerLanguage: Language = ENGLISH): string {
  const terms = sentencesFor(reader, view);
  const language = languageFor(readerLanguage, view);
  const home = splitCharge(pricePer15Cents, view.terms, false);
  const amounts = { price: moneyText(pricePer15Cents, view.currency), share: moneyText(home.hostShareCents, view.currency) };
  const namesCard = dearerCards(view).length > 0 || view.exchangeIncluded;
  return namesCard ? filled(terms.shortHomeCard, FEE_TERMS.shortHomeCard, language, (inside) => ({ ...amounts, home: homeIn(view, inside) })) : filled(terms.short, FEE_TERMS.short, language, () => amounts);
}

/**
 * The same three in English, as one text each: what they have always returned, to the letter. For the tests and the
 * check scripts. No screen reads them any more: the rules above a host's earnings read the lines in the reader's
 * language (./earnings-lines.ts).
 */
export const feeRuleWords = (view: FeeWordsView = CONNECT_WAY_VIEW): string => feeRuleLinesSaid(FEE_TERMS, view, ENGLISH).join(" ");
export const feeExampleWords = (pricePer15Cents: number, options: { example?: boolean; view?: FeeWordsView } = {}): string => feeExampleSaid(FEE_TERMS, pricePer15Cents, options, ENGLISH);
export const feeShortWords = (pricePer15Cents: number, view: FeeWordsView = CONNECT_WAY_VIEW): string => feeShortSaid(FEE_TERMS, pricePer15Cents, view, ENGLISH);

/** The price a new host's form starts with, which the example on the sign-up form is worked out for: $20. */
export const EXAMPLE_PRICE_PER_15_CENTS = 2000;

/**
 * The same in a money of a host's country (plans/189): about the same worth, in a round number of that money. 20 for
 * the euro, the pound, the franc and every dollar; 200 kronor or Hong Kong dollars; 100 zloty or lei; 500 Czech
 * koruna.
 */
const EXAMPLE_PRICES: Partial<Record<PriceCurrency, number>> = { czk: 50_000, dkk: 20_000, nok: 20_000, pln: 10_000, ron: 10_000, sek: 20_000, hkd: 20_000 };
export const examplePriceOf = (currency: PriceCurrency = "usd"): number => EXAMPLE_PRICES[currency] ?? EXAMPLE_PRICE_PER_15_CENTS;
