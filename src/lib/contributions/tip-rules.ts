/**
 * The plain rules of a tip after a call (plans/44). No database, no Stripe: every function here is
 * tested on its own.
 *
 * A tip is kept in the contribution's books (kind "tip"), so its money moves as a contribution
 * made once does. What is its own: who may be asked and when, the amounts, and the fee. The
 * customer pays the tip they pick; what the card payment costs comes out of it, and the host gets
 * the rest (plans/117-tip-fee-out-of-the-tip.md; until 11 December 2026 the fee was added on top).
 *
 * The sentences these functions say are written in three words objects beside this file (plans/171, piece 2p):
 * ./tip-words.ts (the box and the line of a tip), ./tip-terms-words.ts (what a person agrees to before the card
 * step) and ./tip-refusals.ts (what a tip is refused with). A function that says one takes the reader's words
 * (`said`); without them it says English. The tip's own pages hand theirs in too (part 4 of that plan, piece 4k).
 */
import { hostWayFeeCents } from "@/lib/payments/pay-way";
import { splitCharge, worthIn, type FeeTerms } from "@/lib/payments/pricing";
import type { RateState } from "@/lib/ratings/rules";
import { ContributionError, readSum } from "./rules";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { plainDaySaid, sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { TIP_REFUSALS } from "./tip-refusals";
import { TIP_TERMS_WORDS } from "./tip-terms-words";
import { TIP_WORDS } from "./tip-words";

/**
 * The words of the tip box and of a tip's line in one reader's language (the area "tip"). Two sentences stand
 * once, elsewhere: `goOn`, the box's button "Continue", which the sign-in pages already say (the area "sign-in");
 * and `feeOut`, the sentence about the payment fee in the line of a held tip, which is one of the terms the
 * person agreed to (the area "tip-terms").
 */
export type TipSaid = { tip: typeof TIP_WORDS; feeOut: (typeof TIP_TERMS_WORDS)["feeOut"]; goOn: string; language: Language };

/** The same in English: for logs, for checks, and for whoever is handed no reader. */
export const ENGLISH_TIP: TipSaid = { tip: TIP_WORDS, feeOut: TIP_TERMS_WORDS.feeOut, goOn: SIGN_IN_WORDS.goOn, language: "en" };

/** What a person agrees to before the card step of a tip, in one reader's language (the area "tip-terms"). */
export type TipTermsSaid = { terms: typeof TIP_TERMS_WORDS; language: Language };

export const ENGLISH_TIP_TERMS: TipTermsSaid = { terms: TIP_TERMS_WORDS, language: "en" };

export const TIP = {
  /** The smallest tip: $2.00. */
  minCents: 200,
  /**
   * What the box offers beside "another amount" (plans/118-tip-amounts-by-percent.md, the founder): these three
   * shares of what the call cost, in percent...
   */
  percents: [10, 20, 30],
  /** ...from a call of $50.00 on, where 10% is $5.00 or more... */
  percentFromCents: 5000,
  /** ...and these three plain amounts after a call that cost less, or that the card did not pay for. */
  suggestedCents: [500, 1000, 2000],
  /**
   * The largest tip, $500.00, after any call (the founder, 11 December 2026): a net for a mistyped amount, as Uber
   * and Lyft have one. Far under the ceiling of every card payment on Connect ($100,000).
   */
  maxCents: 50_000,
  /** From this, $100.00, a box asks "You are sending Hana a thank-you of $150.00." before the card step (the founder). */
  sureFromCents: 10_000,
  /** After a rating of this many stars or fewer the customer is no longer asked (decision 2). */
  lowStars: 3,
} as const;

/**
 * The fee terms a tip's payment is written with: what the card payment costs (2.9% plus 30 cents),
 * and nothing of Connect's own. Nothing extra for a card from outside the United States: that is
 * only known once the card was typed, the host still gets what the page said, and Connect carries it.
 */
export const TIP_FEE_TERMS: FeeTerms = { percentBps: 290, fixedCents: 30, foreignCardBps: 0 };

/**
 * What reaches the host of a tip: what the customer pays, less the payment fee of the tip's terms
 * (plans/117-tip-fee-out-of-the-tip.md). The very sum the money is split with when it is taken (charge.ts writes
 * the payment with these terms), so what a page shows here is, to the cent, what is written for the host.
 * ($2 leaves $1.64, $5 leaves $4.55, $10 leaves $9.41.)
 *
 * `terms` are the tip's own for a host in one of the six countries where the card is charged in the host's name
 * (pay-way.ts, `hostWayTipTerms`): the card payment costs more there, so $5 for a host in Australia leaves $4.52.
 */
export function reachesHost(paidCents: number, terms: FeeTerms = TIP_FEE_TERMS): number {
  if (!Number.isInteger(paidCents) || paidCents < 1) throw new Error("A tip is a whole number of cents, one or more.");
  return splitCharge(paidCents, terms, false).hostShareCents;
}

/** The payment fee that comes out of a tip. */
export const feeFor = (paidCents: number, terms: FeeTerms = TIP_FEE_TERMS): number => paidCents - reachesHost(paidCents, terms);

/** The largest tip, as the customer pays it: $500.00 (plans/118, decision 7). */
export const MAX_TIP_CENTS = TIP.maxCents;

/** One amount the box offers: with its percent of the call's price, or plain. */
export type TipChoice = { cents: number; percent: number | null };

/**
 * The amounts the tip box offers after a call that cost `callCents` (plans/118). 10%, 20% and 30% of the price,
 * half a cent upward; the plain three when the call cost less than $50.00. The limit is asked of the price itself,
 * before any rounding, so $49.99 gets the plain amounts.
 *
 * A share that would be more than the largest tip is left out, so a very dear call offers fewer than three: after
 * a $2,500.00 call 10% ($250.00) and 20% ($500.00). After a call so dear that even 10% is too much, the largest
 * tip stands alone.
 */
export function tipChoices(callCents: number, currency: string = "usd"): TipChoice[] {
  // (In the money of the call: the same amounts as many times as that money's unit is worth less than a dollar, plans/189.)
  const largest = worthIn(MAX_TIP_CENTS, currency);
  if (!Number.isInteger(callCents) || callCents < worthIn(TIP.percentFromCents, currency)) return TIP.suggestedCents.map((cents) => ({ cents: worthIn(cents, currency), percent: null }));
  const shares = TIP.percents.map((percent) => ({ cents: Math.floor((callCents * percent + 50) / 100), percent })).filter((choice) => choice.cents <= largest);
  return shares.length > 0 ? shares : [{ cents: largest, percent: null }];
}

/**
 * What the customer's card paid for a call, for the tip box (plans/118, decision 3): of every card payment of the
 * call (the call itself and each added time), what was taken, or, while it is still only held, what the record says
 * will be taken (the number the results page shows for it). Time out of a member's month counts as nothing, and so
 * does a payment that was never held or was closed without a charge.
 *
 * Right after a call the record is not final yet, and the tip box is already there (plans/126-tip-at-once.md): then
 * it goes by what the charge will most likely come to (`likelyCents`), worked out by the same sum.
 */
export function cardPaidCents(receipts: Array<{ payment: { kind: string; status: string; chargedCents: number | null }; waiting: { cents: number | null } | null; likelyCents?: number | null }>): number {
  let cents = 0;
  for (const { payment, waiting, likelyCents } of receipts) {
    if (payment.kind !== "card") continue;
    cents += payment.status === "charged" ? (payment.chargedCents ?? 0) : (waiting?.cents ?? likelyCents ?? 0);
  }
  return cents;
}

/** A sum of money with its cents and with commas: "$1,250.00", and in another money "A$1,250.00". */
export const withCommas = (cents: number, currency: string = "usd") => moneyText(cents, currency);

/** A limit in whole units, as money is written: "$2", "$500", and in another money "A$2". */
export const wholeMoney = (cents: number, currency: string = "usd") => moneyText(cents, currency).replace(/\.00$/, "");

/**
 * What the box says before the card step of a tip of $100.00 or more (plans/118, decision 8), or null for a smaller
 * tip, which gets no box: "You are sending Hana a thank-you of $150.00." (The founder's words: "a gratitude of"
 * from 11 December 2026, "a thank-you of" since 23 December 2026, with the box that invites.)
 *
 * `hostName`: her name, or, for a host who cannot be named, a function that gives "your host" in the language it
 * is asked for (`NameIn`, src/lib/home/person-words.ts): it is said in this sentence's own language.
 */
export const sureWords = (tipCents: number, hostName: NameIn, said: Pick<TipSaid, "tip" | "language"> = ENGLISH_TIP, currency: string = "usd"): string | null =>
  tipCents >= worthIn(TIP.sureFromCents, currency) ? say(said.tip.sure, { host: nameIn(hostName, said.tip.sure, TIP_WORDS.sure, said.language), amount: withCommas(tipCents, currency) }, said.language) : null;

/**
 * Reads a tip typed in dollars and cents ("5", "7.50") and gives it back in cents, or refuses it in
 * words for the person. Its own reader: the smallest contribution stays $5, the smallest tip is $2, and the
 * largest tip is $500. The refusals say "amount", not "tip", as the box that invites does (23 December 2026).
 *
 * The same numbers in the money of the tip, which is the money of its call (plans/182, part 8): A$2 and A$500.
 */
export function readTip(typed: string, currency: string = "usd"): number {
  // Each refusal knows its sentence (./tip-refusals.ts), so that a page can say it in the reader's language.
  // (In a money whose unit is worth far less than a dollar the two limits are as many times as much: 20 and 5,000 kronor. plans/189.)
  const [smallest, largest] = [worthIn(TIP.minCents, currency), worthIn(MAX_TIP_CENTS, currency)];
  const tooLarge = () => new ContributionError(TIP_REFUSALS.largest, { amount: wholeMoney(largest, currency) });
  const tip = readSum(typed, tooLarge);
  if (tip < smallest) throw new ContributionError(TIP_REFUSALS.smallest, { amount: wholeMoney(smallest, currency) });
  if (tip > largest) throw tooLarge();
  return tip;
}

/**
 * Whether what reaches the host of a tip is written down for good. Always, for a tip with one rate. For a tip whose
 * fee follows the card (plans/182, decision 12; `feeFollowsCard` in charge.ts says which): once a hold was ACCEPTED,
 * which is when the card's fee is written. A hold that was refused (it came too late, say) writes nothing, so a
 * page must not show the amount from before the card was known.
 */
export function tipShareKnown(payment: { holdExpiresAt: Date | null }, followsCard: boolean): boolean {
  return !followsCard || payment.holdExpiresAt !== null;
}

/**
 * What reaches the host of a tip, or null while that is not known. For a tip whose fee follows the card it is read
 * from the tip's payment ALONE (its amount, its terms and the card's country, by the rule the money is split with
 * when it is taken), never from the tip's own line beside it: a page reads the two one after the other, and a hold
 * that is accepted in between would pair the amount from before the card with the hold. For every other tip it is
 * what was written when the tip started.
 */
export function tipReachesHost(tip: { tipCents: number | null; amountCents: number }, payment: Parameters<typeof hostWayFeeCents>[0] & { amountCents: number; holdExpiresAt: Date | null }): number | null {
  const followsCard = payment.feeForeignCardBps > 0 || (payment.feeNearCardBps ?? 0) > 0;
  if (!followsCard) return tip.tipCents ?? tip.amountCents;
  if (!tipShareKnown(payment, true)) return null;
  return payment.amountCents - hostWayFeeCents(payment, payment.amountCents);
}

/** Everything that decides whether the customer of a call may give a tip for it right now (decision 1). */
export type TipFacts = {
  /** Who is asking, as the call sees them. */
  role: "host" | "customer" | "admin" | null;
  /**
   * Where the call stands for rating: a call that can be rated ("open") is a call that can be tipped. So the tip box
   * comes with the stars, right after the call, as after an Uber ride (the founder, 14 December 2026;
   * plans/126-tip-at-once.md), also after a call ended with "End call now".
   */
  rating: RateState;
  /** Either has reported the other, whatever about and whatever became of the report. */
  reported: boolean;
  /** Either has blocked the other. */
  blocked: boolean;
  /** The customer has asked for a refund of this call, whatever the answer was. */
  refundAsked: boolean;
  /** The stars the customer gave for this call, or null. */
  stars: number | null;
  /** A tip for this call that is not certainly gone: being paid, held, taken, or still being cancelled. */
  tipThere: boolean;
  /**
   * The host's account is open and not paused, and her host page is approved. For a host in one of the six
   * countries where the card is charged in the host's name: her payout account is ready too, since the tip goes
   * straight into it.
   */
  hostCanReceive: boolean;
  /** The customer's own account is open and not paused. */
  customerActive: boolean;
  /** The founder's switch. */
  tipsOn: boolean;
  /** Connect's own Stripe key is set. */
  stripeReady: boolean;
  /** The box about the host's project is shown on this page: then the tip box is not (decision 3). */
  projectBoxShown: boolean;
};

/** Why no tip can be given, in one word, or null when it can. The first reason that applies. */
export function whyNoTip(facts: TipFacts): "not_the_customer" | "call" | "trouble" | "stars" | "tip_there" | "host" | "paused" | "off" | "project" | null {
  if (facts.role !== "customer") return "not_the_customer";
  // The call took place, it is over, and its 7 days are not: the rating's own conditions.
  if (facts.rating !== "open") return "call";
  if (facts.reported || facts.blocked || facts.refundAsked) return "trouble";
  if (facts.stars !== null && facts.stars <= TIP.lowStars) return "stars";
  if (facts.tipThere) return "tip_there";
  if (!facts.tipsOn || !facts.stripeReady) return "off";
  if (!facts.hostCanReceive) return "host";
  if (!facts.customerActive) return "paused";
  if (facts.projectBoxShown) return "project";
  return null;
}

export const mayTip = (facts: TipFacts): boolean => whyNoTip(facts) === null;

/** Said for everything about the call and the two people that stands in the way: from here they all look the same. */
export const NO_TIP = TIP_REFUSALS.noTip;
export const TIPS_OFF = TIP_REFUSALS.tipsOff;
export const TIP_THERE = TIP_REFUSALS.tipThere;

/**
 * Why a tip is refused, in words for the customer. The page before paying and the start of a tip say the same.
 * Each is a sentence of ./tip-refusals.ts without a blank, so a `ContributionError` made from it knows its sentence.
 */
export function refusal(why: NonNullable<ReturnType<typeof whyNoTip>>): string {
  if (why === "tip_there") return TIP_THERE;
  if (why === "off") return TIPS_OFF;
  if (why === "paused") return TIP_REFUSALS.paused;
  return NO_TIP;
}

/**
 * The day of a call, in words, in the reader's own time zone: "November 18". It stands inside a sentence of the
 * terms, so `language` is that sentence's language (`sentenceLanguage`, src/lib/home/day-names.ts): English while
 * the sentence still waits for its translation, and English when none is handed in, as before.
 */
export function callDay(person: { timeZone: string | null }, startsAt: Date, language: Language = ENGLISH): string {
  return plainDaySaid(dayOf(startsAt, person.timeZone ?? "America/New_York"), "long", language);
}

/**
 * The sentences a person sees before they pay a tip, and their version (decision 8). One place:
 * the page shows them from here and the start records the version, so the two can never differ.
 * Change a sentence, change the version. The sentences name the app, so a new name for the app is a new
 * version too ("2026-12-10": plans/109-the-apps-name-in-one-place.md). "2026-12-11": the fee comes out of the tip
 * (plans/117-tip-fee-out-of-the-tip.md).
 *
 * The sentences themselves are written in ./tip-terms-words.ts (the area "tip-terms"; plans/171, piece 2p). They
 * moved there letter for letter, so the version did not change.
 */
export const TIP_WORDING_VERSION = "2026-12-11";

/**
 * The wording of a tip whose payment processing fee follows the card that pays it (plans/182, decision 12): the
 * sentences `feeByCard` and `takesNoFee` in place of the two about the fee, and `onCard` at the card step.
 */
export const TIP_WORDING_BY_CARD = "2026-12-27";

/** The version a person agrees to: by whether the fee of their tip follows the card. */
export const tipWordingVersion = (byCard: boolean): string => (byCard ? TIP_WORDING_BY_CARD : TIP_WORDING_VERSION);

/**
 * The line of the card step once the card is known (plans/182, decision 12): "Maya receives $9.41. Creator Blvd
 * takes no fee: the $0.59 is the payment processing fee." `feeCents` is the fee of the very card, as the money is
 * split when it is taken.
 */
export function onCardWords(input: { paidCents: number; feeCents: number; currency: string; hostName: NameIn }, said: TipTermsSaid = ENGLISH_TIP_TERMS): string {
  const { terms: words, language } = said;
  return say(words.onCard, { host: nameIn(input.hostName, words.onCard, TIP_TERMS_WORDS.onCard, language), reaches: moneyText(input.paidCents - input.feeCents, input.currency), app: APP_NAME, fee: moneyText(input.feeCents, input.currency) }, language);
}

/**
 * Whether a tip's terms are the usual ones. The other kind is a host in one of the six countries who is paid in her
 * own name (plans/78, part 4): there the fee is Stripe's price in her country for a card from another country,
 * whatever the card, and with a card from her own country Connect keeps the few cents Stripe charges less. So the
 * pages do not say "keeps nothing" of such a tip.
 */
export const usualTerms = (terms: FeeTerms | undefined): boolean => terms === undefined || terms === TIP_FEE_TERMS;

/** What the box and the summary say about the fee of a tip, after the amount. */
export const feeWords = (terms: FeeTerms | undefined, said: TipTermsSaid = ENGLISH_TIP_TERMS): string =>
  usualTerms(terms) ? say(said.terms.keepsNothing, { app: APP_NAME }, said.language) : said.terms.stripePrice;

/**
 * `said`: the reader's words, as the summary page hands them in. Without them English.
 *
 * What goes into a sentence follows that sentence: a fee in cents and the stand-in for a host who cannot be named
 * (`hostName` as a function, `NameIn`) are said in English while the sentence they stand in still waits for its
 * translation, so nobody reads "A payment fee of 45 Cent comes out of it".
 */
export function tipSentences(input: { tipCents: number; hostName: NameIn; callOn: string; terms?: FeeTerms; /** The fee follows the card (plans/182, decision 12): what the host receives is said at the card step. */ byCard?: boolean; /** The money of the tip. Left out, US dollars. */ currency?: string }, said: TipTermsSaid = ENGLISH_TIP_TERMS): string[] {
  // `tipCents` is the tip as the customer gives it: what they pay.
  const { tipCents, hostName, callOn, terms } = input;
  const { terms: words, language } = said;
  const money = (cents: number) => moneyText(cents, input.currency ?? "usd");
  // A fee under a dollar is written in cents: "45 cents". It stands inside the sentence about the fee.
  const feeIn = sentenceLanguage(words.feeOut, TIP_TERMS_WORDS.feeOut, language);
  const cents = (amount: number) => (amount >= 100 ? money(amount) : feeIn === language ? say(words.cents, { cents: amount }, language) : say(TIP_TERMS_WORDS.cents, { cents: amount }, ENGLISH));
  const host = (sentence: "pay" | "feeOut" | "feeByCard" | "givingBack") => nameIn(hostName, words[sentence], TIP_TERMS_WORDS[sentence], language);
  return [
    say(words.pay, { amount: money(tipCents), host: host("pay"), day: callOn }, language),
    // Two sentences of one paragraph: the fee and what the host receives, then what the fee is.
    input.byCard
      ? say(words.row, { before: say(words.feeByCard, { host: host("feeByCard") }, language), next: say(words.takesNoFee, { app: APP_NAME }, language) }, language)
      : say(words.row, { before: say(words.feeOut, { fee: cents(feeFor(tipCents, terms)), host: host("feeOut"), reaches: money(reachesHost(tipCents, terms)) }, language), next: feeWords(terms, said) }, language),
    words.held,
    words.bank,
    words.whatItIs,
    say(words.givingBack, { host: host("givingBack") }, language),
  ];
}
