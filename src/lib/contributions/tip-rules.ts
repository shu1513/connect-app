/**
 * The plain rules of a tip after a call (plans/44). No database, no Stripe: every function here is
 * tested on its own.
 *
 * A tip is kept in the contribution's books (kind "tip"), so its money moves as a contribution
 * made once does. What is its own: who may be asked and when, the amounts, and the fee. The
 * customer pays the tip they pick; what the card payment costs comes out of it, and the host gets
 * the rest (plans/117-tip-fee-out-of-the-tip.md; until 11 December 2026 the fee was added on top).
 */
import { splitCharge, type FeeTerms } from "@/lib/payments/pricing";
import type { RateState } from "@/lib/ratings/rules";
import { ContributionError, readSum } from "./rules";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";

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
export function tipChoices(callCents: number): TipChoice[] {
  if (!Number.isInteger(callCents) || callCents < TIP.percentFromCents) return TIP.suggestedCents.map((cents) => ({ cents, percent: null }));
  const shares = TIP.percents.map((percent) => ({ cents: Math.floor((callCents * percent + 50) / 100), percent })).filter((choice) => choice.cents <= MAX_TIP_CENTS);
  return shares.length > 0 ? shares : [{ cents: MAX_TIP_CENTS, percent: null }];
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

/** A sum of money with its cents and with commas: "$1,250.00". */
export const withCommas = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

/**
 * What the box says before the card step of a tip of $100.00 or more (plans/118, decision 8), or null for a smaller
 * tip, which gets no box: "You are sending Hana a thank-you of $150.00." (The founder's words: "a gratitude of"
 * from 11 December 2026, "a thank-you of" since 23 December 2026, with the box that invites.)
 */
export const sureWords = (tipCents: number, hostName: string): string | null => (tipCents >= TIP.sureFromCents ? `You are sending ${hostName} a thank-you of ${withCommas(tipCents)}.` : null);

/**
 * Reads a tip typed in dollars and cents ("5", "7.50") and gives it back in cents, or refuses it in
 * words for the person. Its own reader: the smallest contribution stays $5, the smallest tip is $2, and the
 * largest tip is $500. The refusals say "amount", not "tip", as the box that invites does (23 December 2026).
 */
export function readTip(typed: string): number {
  const largest = MAX_TIP_CENTS;
  const tooLarge = `The largest amount is $${largest / 100}.`;
  const tip = readSum(typed, tooLarge);
  if (tip < TIP.minCents) throw new ContributionError("The smallest amount is $2.");
  if (tip > largest) throw new ContributionError(tooLarge);
  return tip;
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
export const NO_TIP = "A tip cannot be given for this call at the moment.";
export const TIPS_OFF = "Tips are not open at the moment.";
export const TIP_THERE = 'There is already a tip for this call. You find it on "Your account", under "Tips you gave".';

/** Why a tip is refused, in words for the customer. The page before paying and the start of a tip say the same. */
export function refusal(why: NonNullable<ReturnType<typeof whyNoTip>>): string {
  if (why === "tip_there") return TIP_THERE;
  if (why === "off") return TIPS_OFF;
  if (why === "paused") return "Your account is paused, so you cannot give a tip at the moment.";
  return NO_TIP;
}

/** The day of a call, in words, in the reader's own time zone: "November 18". */
export function callDay(person: { timeZone: string | null }, startsAt: Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: person.timeZone ?? "America/New_York", month: "long", day: "numeric" }).format(startsAt);
}

/**
 * The sentences a person sees before they pay a tip, and their version (decision 8). One place:
 * the page shows them from here and the start records the version, so the two can never differ.
 * Change a sentence, change the version. The sentences name the app, so a new name for the app is a new
 * version too ("2026-12-10": plans/109-the-apps-name-in-one-place.md). "2026-12-11": the fee comes out of the tip
 * (plans/117-tip-fee-out-of-the-tip.md).
 */
export const TIP_WORDING_VERSION = "2026-12-11";

/**
 * Whether a tip's terms are the usual ones. The other kind is a host in one of the six countries who is paid in her
 * own name (plans/78, part 4): there the fee is Stripe's price in her country for a card from another country,
 * whatever the card, and with a card from her own country Connect keeps the few cents Stripe charges less. So the
 * pages do not say "keeps nothing" of such a tip.
 */
export const usualTerms = (terms: FeeTerms | undefined): boolean => terms === undefined || terms === TIP_FEE_TERMS;

/** What the box and the summary say about the fee of a tip, after the amount. */
export const feeWords = (terms: FeeTerms | undefined): string =>
  usualTerms(terms) ? `${APP_NAME} keeps nothing of your tip.` : "The payment fee is Stripe's price in the host's country for a card from another country.";

const money = moneyText;
const cents = (amount: number) => (amount < 100 ? `${amount} cents` : money(amount));

export function tipSentences(input: { tipCents: number; hostName: string; callOn: string; terms?: FeeTerms }): string[] {
  // `tipCents` is the tip as the customer gives it: what they pay.
  const { tipCents, hostName, callOn, terms } = input;
  return [
    `You pay ${money(tipCents)}, once: a tip for your call with ${hostName} on ${callOn}.`,
    `A payment fee of ${cents(feeFor(tipCents, terms))} comes out of it, and ${hostName} receives ${money(reachesHost(tipCents, terms))}. ${feeWords(terms)}`,
    `The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.`,
    `A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.`,
    `A tip is a thank-you for a call that has taken place. It does not buy another call or any promised reward, and it is not a donation to a charity.`,
    `Once money has been taken, giving it back is ${hostName}'s decision.`,
  ];
}
