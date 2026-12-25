/**
 * A host's earnings, in English words: what is left here of the file that once held every sentence of the
 * earnings box (plans/45-phone-apps/16-a-hosts-earnings.md).
 *
 * The sentences themselves moved to ./earnings-box-words.ts, ./earnings-web-words.ts and ./collect-refusals.ts,
 * and are said in the reader's language through ./earnings-said.ts
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i). What stays:
 *
 * - the English forms the check scripts and the unit tests have always asked for (`collectWords`,
 *   `lastCollectionWords`, `earningsRuleLines` and the others): each is the moved sentence said in English, so
 *   it cannot drift from what a screen says;
 * - the rules as one paragraph and the three sentences that follow them, under the names the tests have
 *   always asked for; the Hosting page's part "Getting paid" and the apps' door read them in the reader's
 *   language like the rest (./earnings-said.ts). The names of the two folds about the fee are the area
 *   "payouts"'s (src/lib/home/getting-paid-words.ts);
 * - the message and email to a host whose bank sent a payment back, written in HER language from the areas
 *   "payout-email" and "payout-email-terms" (./payout-email-words.ts).
 *
 * As before, nothing here is about money that the apps never name: the test of this file reads this very file
 * for those names and must find none, so nothing of that kind is written here, in a note either.
 */
import { EARNINGS_TERMS } from "./earnings-box-words";
import { EARNINGS_IN_ENGLISH as ENGLISH_SAID, type CollectionFacts } from "./earnings-lines";
import type { FeeWordsView } from "./fee-parts";
import { PAYOUT_EMAIL_IN_ENGLISH, quotedIn, type PayoutEmailSaid } from "./payout-email-in";
import { PAYOUT_EMAIL_TERMS } from "./payout-email-words";
import type { Inside } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { SUPPORT_EMAIL } from "@/lib/terms";

export { COLLECT_REFUSALS } from "./collect-refusals";
export type { CollectionFacts } from "./earnings-lines";

export const EARNINGS_WORDS = {
  // Each is the area "earnings-terms"'s own sentence, and the fee's lines inside the rules are the area "fee-terms"'s.
  rules: ENGLISH_SAID.rules().join(" "),
  rulesAbroad: EARNINGS_TERMS.rulesAbroad,
  rulesOwnAccount: EARNINGS_TERMS.rulesOwnAccount,
  afterHome: EARNINGS_TERMS.afterHome,
} as const;

/** "Ready to collect: $29.36". */
export const readyWords = (amount: string): string => ENGLISH_SAID.ready(amount, []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");

/** "1 call", "2 calls": calls, not payments, so a call that was made longer counts once. */
export const callsPiece = (calls: number): string => ENGLISH_SAID.from.calls(calls);

/** What stands behind the amount that is ready: " (from 2 calls and expired member time)". Nothing when there are no pieces. */
export function fromWords(pieces: readonly string[]): string {
  // (The second part of the whole sentence: the first is the stressed amount.)
  return pieces.length === 0 ? "" : ENGLISH_SAID.ready("", pieces).filter((part): part is string => typeof part === "string").join("");
}

/** Beside the button: what a press sends, each amount written out ("$29.36"). */
export function collectWords(facts: { ready: string; charge: string; sent: string; abroad: boolean }): string {
  return ENGLISH_SAID.collect(facts);
}

/** The same for a host who is paid in the host's own name (plans/78, piece 2d): "$56.16 (A$84.93)", "$0.25", "A$0.38", "A$84.55". */
export function collectWordsOwnAccount(facts: { ready: string; charge: string; chargeOwn: string; paidOwn: string }): string {
  return ENGLISH_SAID.collectOwnAccount(facts);
}

/**
 * For a host who changed her country and has earnings ready in more than one place (plan 83, part 3, piece 3b):
 * the one sentence beside the button. `ownAccountIn` is the country of her own Stripe account this collection pays
 * from, as English names it ("Australia"), or null when it sends what the site holds for her.
 */
export function onePlaceWords(ownAccountIn: string | null): string {
  return ENGLISH_SAID.onePlace(ownAccountIn === null ? null : { code: "", name: ownAccountIn });
}

/** "Not ready yet: $31.16". */
export const waitingWords = (amount: string): string => ENGLISH_SAID.waiting(amount).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");

/**
 * The message and email to a host whose bank sent a payment back (plans/78, piece 3c). `amount` is in the host's own
 * money. Written for the host who receives it: `said` is her words (./payout-email-in.ts), English when left out
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h).
 */
export function cameBackWords(facts: { amount: string; deleted?: boolean; supportEmail?: string }, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, terms, language } = said;
  const quoted = (thing: Inside, sentence: string, english: string) => quotedIn(said, thing, sentence, english);
  return {
    subject: say(email.cameBackSubject, {}, language),
    text: [
      say(terms.ownCameBack, { amount: facts.amount }, language),
      // (A host who deleted the account has no host page any more.)
      ...(facts.deleted
        ? [say(terms.ownWriteToUs, { supportEmail: facts.supportEmail ?? SUPPORT_EMAIL }, language), say(terms.ownTriedAgain, {}, language)]
        : [
            say(terms.ownCheckDetails, { gettingPaid: quoted(said.names.gettingPaid, terms.ownCheckDetails, PAYOUT_EMAIL_TERMS.ownCheckDetails) }, language),
            say(terms.ownNoPress, { button: quoted(said.names.collect, terms.ownNoPress, PAYOUT_EMAIL_TERMS.ownNoPress) }, language),
          ]),
    ].join("\n\n"),
  };
}

/** What a host's last collection really did, after "My last collection, on [time]:". */
export function lastCollectionWords(last: CollectionFacts, money: (cents: number) => string): string {
  return ENGLISH_SAID.last(last, money);
}

/**
 * The paragraph of rules for one host: the fee in it is that of her country (plans/78, piece 2a).
 * Without a view of her own (the 33 countries of plan 27) it is `EARNINGS_WORDS.rules`, to the letter.
 * A host with a view of her own is paid in her own name, and reads when her money is ready that way.
 */
export function earningsRules(view?: FeeWordsView): string {
  return earningsRuleLines(view).join(" ");
}

/**
 * The same rules as short lines, one sentence each (the founder, 21 December 2026: behind its
 * button the text was a wall). Nothing is left out: the lines put together are the paragraph.
 */
export function earningsRuleLines(view?: FeeWordsView): string[] {
  return ENGLISH_SAID.rules(view);
}

/**
 * The second paragraph of rules, about the host's own money: none for a host in the United States,
 * one for the 33 countries of plan 27 abroad, and another for a host who is paid in the host's own
 * name (the one with a view of her own).
 */
export function earningsRulesAbroad(abroad: boolean, view?: FeeWordsView): string | null {
  return ENGLISH_SAID.rulesAbroad(abroad, view !== undefined);
}
