/**
 * A host's earnings, in words: the sentences of the website's earnings box on the Hosting page, of
 * the paragraph of rules above it, and of what "Collect earnings" answers, that the phone app says
 * too (plans/45-phone-apps/16-a-hosts-earnings.md). One file, so that the two cannot drift apart.
 *
 * Only what the apps may say is here. The website's own pieces for money that the apps never name
 * (they show it as "other earnings", an amount and nothing more) stay written in the website's
 * page, and the app's door cannot read them from here. The test of this file reads this very file
 * for those names and must find none, so nothing of that kind is written here, in a note either.
 */
import { feeRuleWords, type FeeWordsView } from "./fee-parts";
import { APP_NAME } from "@/lib/home/app-name";

/** The paragraph of rules up to the fee: when a share is ready, and how often a host can collect. */
const RULES_HEAD =
  "Collect once every 24 hours. The money for a call is ready 24 hours after it ends, or later if the customer has not paid yet or asks for a refund. ";

/**
 * The same for a host who is paid in the host's own name (plans/78, piece 2d): the money is in that host's own
 * Stripe account from the moment the call is paid, and Stripe makes it available there some days later.
 */
const RULES_HEAD_OWN_ACCOUNT =
  "Collect once every 24 hours. The money for a call is ready 24 hours after it ends, or later if the customer has not paid yet or asks for a refund, and not before Stripe has made it available in your Stripe account. That takes Stripe some days; the day is shown beside each payment that waits for it. The money for a member's month is ready one day after the month ends at the earliest; its fee is taken once, on the month's payment. ";

export const EARNINGS_WORDS = {
  title: "Your earnings",
  /** The words the rules are folded under, on the Hosting page and in the apps (the founder, 21 December 2026: less to read). */
  feesFold: "Fees and how you are paid",
  /** The fold under the price field: the same fee, worked out for her price. Named differently, so the page does not have two folds of one name. */
  feeExampleFold: "How the fee is worked out",
  // Above the box on the website's Hosting page, for a host whose payout account is ready.
  rules: RULES_HEAD + feeRuleWords(),
  rulesAbroad:
    "Your earnings are counted in US dollars. When you collect, Stripe turns them into your own money at its exchange rate of that moment, and pays your bank. What that exchange costs is in Stripe's rate.",
  // In place of the paragraph for abroad, for a host who is paid in the host's own name (plans/78, piece 2d).
  rulesOwnAccount:
    "The customer pays in US dollars. When a call is paid, Stripe turns your share into your own money at its exchange rate of that moment and keeps it in your own Stripe account until you collect. So each amount here is in US dollars and, in brackets, in your own money as it stands in your Stripe account. Stripe does not keep money there for more than 90 days: once earnings have waited there for 75 days, we have what is ready paid to your bank ourselves, less the usual collection charge.",
  // What "Ready to collect" is made of, beside the count of calls.
  expiredPiece: "expired member time",
  // For a host who is paid in the host's own name: a member's whole month is one earning (plans/78, piece 5c).
  monthPiece: "member months",
  // Why she cannot collect right now. One of these at most is said.
  tooLittle: "That is not more than the 25-cent collection charge, so there is nothing to collect yet.",
  payoutNotReady: "Your payout account at Stripe is not ready yet (see above). Once it is, you can collect this.",
  /** Followed by the moment and a full stop. */
  collectAgain: "You can collect again from",
  collectButton: "Collect earnings",
  // The lines under "Not ready yet".
  /** Followed by the moment the call starts. */
  callOn: "Call on",
  addedTime: " (added time)",
  expiredTime: "Expired member time",
  monthTime: "A member's month",
  /** Followed by the moment the month ends. */
  monthTo: ", month to",
  // Why a line is not ready, beside its amount.
  /** Followed by the moment. */
  readyOn: "ready on",
  refundOnItsWay: "a refund is on its way",
  request: "waiting for your answer to a refund request",
  answerApplying: "your answer to a refund request is being applied",
  beingSent: "being checked with Stripe",
  disputeOpen: "the customer's bank is disputing this charge",
  disputeLost: "the customer's bank decided for the customer on this charge",
  notYet: "not ready yet",
  // A payment made in the host's name whose money Stripe has not made available yet (plans/78, piece 2d).
  /** Followed by the moment. */
  atStripeFrom: "Stripe makes this money available on",
  atStripe: "waiting for Stripe to make this money available",
  /** Followed by the moment and a colon. */
  lastHead: "Your last collection, on",
  // Under the box.
  afterHome: "Stripe then pays your bank. A first payout typically takes 7 to 14 days.",
  afterAbroad:
    "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank on its own schedule; your Stripe dashboard shows what arrived and when it is paid.",
  // For a host who is paid in the host's own name (plans/78, piece 2d): the money is in her own Stripe account already.
  afterOwnAccount:
    "Stripe pays your bank from your own Stripe account, in your own money. A payment usually arrives within a few working days; your first one can take longer.",
  // What a press answers on the website.
  accepted: 'Your collection was accepted. What was sent is shown under "Getting paid".',
  /** Added to a refusal: a press that was refused was refused before anything was accepted. */
  nothingSent: " Nothing was sent and no charge was taken.",
  notConfirmed: 'We could not confirm what happened. Look under "Getting paid": if a collection is shown there, it was made and you do not need to press again.',

  // Said by the phone app only.
  /** Everything the app does not name, in the caption of what is ready and as one line of what is not. */
  otherPiece: "other earnings",
  otherLine: "Other earnings",
  payoutNotReadyApp: "Your payout account at Stripe is not ready yet. Once it is, you can collect this.",
  /** For a press that cannot be taken at this moment, whatever the reason inside: it never says what the reason is about. */
  notNow: "Collecting is not possible right now. Please try again in a few minutes.",
  acceptedApp: "Your collection was accepted. What was sent is shown below.",
  /** An older collection on the screen proves nothing about this press, so the sentence points at the moment of the last one. */
  notConfirmedApp: 'We could not confirm what happened. Look at the time of "Your last collection" below: if it is from just now, your collection was made and you do not need to press again.',
  no: "Not now",
  toPayouts: "Getting paid: your payout account",
  statement: "Your yearly statement is on the website.",
} as const;

/**
 * Why a press is refused before anything is accepted, in the four cases a host can wait out or do
 * something about. The collection itself refuses with these; the website shows them as they are,
 * and they are the only refusals of a collection that the app is sent as they are.
 */
export const COLLECT_REFUSALS = {
  payout: "The payout account at Stripe is not ready yet, so nothing can be collected.",
  tooSoon: "Earnings were already collected in the last 24 hours.",
  nothing: "Nothing is ready to collect right now.",
  tooLittle: "What is ready is not more than the 25-cent collection charge, so there is nothing to collect yet.",
  // Only for a host who is paid in the host's own name (plans/78, piece 2d): the money is in her own Stripe account.
  notAvailable: "Stripe has not made all of this money available yet. Please try again in a few hours.",
  belowBankMinimum: "What is ready is less than the smallest amount Stripe pays to a bank in your country, so there is nothing to collect yet.",
  notSettled: "A payment or a refund is still being written down. Please try again in a few minutes.",
  earlierUnfinished: "Your last collection is still being finished. Please try again later.",
} as const;

/** "Ready to collect: $29.36". */
export const readyWords = (amount: string): string => `Ready to collect: ${amount}`;

/** "1 call", "2 calls": calls, not payments, so a call that was made longer counts once. */
export const callsPiece = (calls: number): string => `${calls} ${calls === 1 ? "call" : "calls"}`;

/** What stands behind the amount that is ready: " (from 2 calls and expired member time)". Nothing when there are no pieces. */
export function fromWords(pieces: readonly string[]): string {
  if (pieces.length === 0) return "";
  return ` (from ${pieces.length > 1 ? `${pieces.slice(0, -1).join(", ")} and ${pieces.at(-1)}` : pieces[0]})`;
}

/** Beside the button: what a press sends, each amount written out ("$29.36"). */
export function collectWords(facts: { ready: string; charge: string; sent: string; abroad: boolean }): string {
  // Short (the founder, 21 December 2026). What Stripe does next is said for a host abroad only, where the money changes.
  return `${facts.sent} to your Stripe account after the ${facts.charge} collection charge.${facts.abroad ? " Stripe then pays your bank in your own money, at its exchange rate of that moment." : ""}`;
}

/**
 * The same for a host who is paid in the host's own name (plans/78, piece 2d): her money is in her own Stripe
 * account, in her own money, and Stripe pays her bank from there. The charge is 25 US cents and is taken there in
 * her money, at the rate of one of the payments, so its amount in her money is "about" until it is taken.
 * Each amount is written out: "$56.16 (A$84.93)", "$0.25", "A$0.38", "A$84.55".
 */
export function collectWordsOwnAccount(facts: { ready: string; charge: string; chargeOwn: string; paidOwn: string }): string {
  return `${facts.ready}, less the ${facts.charge} collection charge (about ${facts.chargeOwn}): about ${facts.paidOwn} will be paid to your bank from your own Stripe account.`;
}

/**
 * For a host who changed her country and has earnings ready in more than one place (plan 83, part 3, piece 3b):
 * the one sentence beside the button. A collection takes one place. `ownAccountIn` is the country of her own Stripe
 * account this collection pays from ("Australia"), or null when it sends what Connect holds for her.
 */
export function onePlaceWords(ownAccountIn: string | null): string {
  return `Since you changed your country, your earnings are in more than one place. This collection takes only the earnings ${ownAccountIn ? `in your own Stripe account in ${ownAccountIn}` : `that ${APP_NAME} holds for you`}. You can collect the rest 24 hours later.`;
}

/** "Not ready yet: $31.16". */
export const waitingWords = (amount: string): string => `Not ready yet: ${amount}`;

/** A collection as it stands, in the amounts this file needs of it. */
export type CollectionFacts = {
  sentCents: number;
  feeCents: number;
  checkingCents: number;
  checkingFeeCents: number;
  unanswered: number;
  refusedCents: number;
  /** Who started it. Only "helper" (Connect, after 90 days without a sign of life from her) changes a sentence. */
  startedAs: string;
  /**
   * Only for a collection paid from the host's own Stripe account (plans/78, piece 2d), once Stripe has accepted
   * the payment to her bank: its amount in her own money, written out ("A$84.55").
   */
  paidOwn?: string | null;
  /**
   * For such a collection: what did not go to her bank because it filled what was missing in her own Stripe account
   * after money was taken back from it (plans/78, part 3a), written out ("A$28.01"). Null when nothing did.
   */
  keptOwn?: string | null;
  /** For such a collection: nothing went to her bank, because all of it filled what was missing. */
  nothingToBank?: boolean;
  /** For such a collection: her bank sent the payment back, and it is still to be paid again (plans/78, piece 3c). */
  cameBack?: boolean;
};

/**
 * What a host's last collection really did, after "Your last collection, on [time]:". Only what
 * is known: what Stripe confirmed is "sent", what has no clear answer is "being checked", and what
 * did not go "was not sent in this collection", without a reason the record may not hold.
 */
/** The first sentences about a collection whose payment the host's bank sent back (plans/78, piece 3c). */
const CAME_BACK_ON_PAGE = (amount: string): string =>
  `Your bank sent the ${amount} back: the payment could not be delivered, and the money is in your Stripe account again. Please check your bank details at Stripe. We try the payment again by ourselves, about once a day.`;

/** The message and email to a host whose bank sent a payment back (plans/78, piece 3c). `amount` is in the host's own money. */
export function cameBackWords(facts: { amount: string; deleted?: boolean; supportEmail?: string }): { subject: string; text: string } {
  return {
    subject: "A payment to your bank came back",
    text:
      `We had Stripe pay ${facts.amount} of your earnings to your bank. Your bank sent the payment back, so the money is in your Stripe account again. Nothing is lost.\n\n` +
      // (A host who deleted the account has no host page any more.)
      (facts.deleted
        ? `This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please write to us at ${facts.supportEmail}, and we will help you put your bank details right.\n\n` +
          `We try the payment again by ourselves, about once a day, until it goes through.`
        : `This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please check them: on your host page, under "Getting paid", open Stripe's form and look at your bank account.\n\n` +
          `You do not need to press "Collect earnings" again. We try the payment again by ourselves, about once a day, until it goes through.`),
  };
}

export function lastCollectionWords(last: CollectionFacts, money: (cents: number) => string): string {
  const charge = last.feeCents > 0 ? `, after the ${money(last.feeCents)} collection charge` : "";
  const settled = last.checkingCents === 0 && last.checkingFeeCents === 0 && last.unanswered === 0;
  let words =
    last.paidOwn && (last.sentCents > 0 || last.feeCents > 0)
      ? // Paid from her own Stripe account: what her bank gets, in her own money, and the same in dollars.
        // With a part kept back for a take-back, the dollars are those of both parts together. They are said only
        // once every share of the collection has its answer: before that the dollars are not all counted yet.
        last.cameBack && !last.nothingToBank
        ? `${CAME_BACK_ON_PAGE(last.paidOwn)}${last.keptOwn ? ` A further ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account.` : ""}`
        : last.keptOwn && last.nothingToBank
        ? `Nothing went to your bank this time: ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account${charge}.${settled ? ` That is ${money(last.sentCents)}.` : ""}`
        : last.keptOwn
          ? `${last.paidOwn} paid to your bank from your own Stripe account${charge}. A further ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account.${settled ? ` Together that is ${money(last.sentCents)}.` : ""}`
          : `${last.paidOwn} paid to your bank from your own Stripe account (${money(last.sentCents)}${charge}).`
      : last.sentCents > 0 || last.feeCents > 0
      ? `${money(last.sentCents)} sent to your Stripe payout account${last.feeCents > 0 ? `, after the ${money(last.feeCents)} collection charge` : ""}.`
      : last.unanswered > 0
        ? "Nothing is confirmed as sent yet."
        : "Nothing was sent, and no collection charge was taken.";
  // A collection Connect started needs no "do not press again": she did not press.
  if (last.checkingCents > 0) words += ` ${money(last.checkingCents)} is being checked.${last.startedAs === "helper" ? "" : " You do not need to press again."}`;
  // A share that only carries the charge: nothing of it is "being checked" in cents, and the charge is not known yet.
  if (last.checkingCents === 0 && last.checkingFeeCents > 0) words += ` The collection charge of ${money(last.checkingFeeCents)} is still being checked.`;
  // What is hers to collect now is in the lists above it: a refund or a dispute can have changed a share since.
  if (last.refusedCents > 0) words += ` ${money(last.refusedCents)} was not sent in this collection.`;
  return words;
}

/**
 * The paragraph of rules for one host: the fee in it is that of her country (plans/78, piece 2a).
 * Without a view of her own (the 33 countries of plan 27) it is `EARNINGS_WORDS.rules`, to the letter.
 * A host with a view of her own is paid in her own name, and reads when her money is ready that way.
 */
export function earningsRules(view?: FeeWordsView): string {
  return view ? RULES_HEAD_OWN_ACCOUNT + feeRuleWords(view) : EARNINGS_WORDS.rules;
}

/**
 * The same rules as short lines, one sentence each (the founder, 21 December 2026: behind its
 * button the text was a wall). Nothing is left out: the lines put together are the paragraph.
 */
export function earningsRuleLines(view?: FeeWordsView): string[] {
  return earningsRules(view).split(/(?<=\.) (?=[A-Z])/);
}

/**
 * The second paragraph of rules, about the host's own money: none for a host in the United States,
 * one for the 33 countries of plan 27 abroad, and another for a host who is paid in the host's own
 * name (the one with a view of her own).
 */
export function earningsRulesAbroad(abroad: boolean, view?: FeeWordsView): string | null {
  return view ? EARNINGS_WORDS.rulesOwnAccount : abroad ? EARNINGS_WORDS.rulesAbroad : null;
}
