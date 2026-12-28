/**
 * What a host and a customer are written about a bank dispute, said for ONE receiver
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5f): the functions that pick and fill the
 * sentences of ./email-words.ts. What they give is the message on the person's Messages page and the words of the
 * email that carries it (`tell`, src/lib/messages/messages.ts).
 *
 * The language is the RECEIVER's, never the language of whoever caused the message: the always-on helper writes
 * these when Stripe has news, and it has no reader at all. ./email-said.ts hands the receiver's words;
 * ./record.ts asks for them with the receiver's language (src/lib/receiver-language.ts).
 *
 * Every sentence follows its own translation: one that still waits is English, whole. A sentence and what stands
 * inside it (the payment's name, the bank's reason, the name of a page, a moment) are written in ONE language:
 * the receiver's only when each of them is translated, else English for all of them. A moment is written for the
 * time zone saved on the receiver's account.
 *
 * In English every message is to the letter what ./words.ts glued together before there were languages; a test
 * holds that for every state (./email-lines.test.ts, against ./testing/old-email-words.ts).
 *
 * Only what the host and the customer are written is here. What the founder is written stays English, in
 * ./words.ts.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid } from "@/lib/home/day-names";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say, type Values } from "@/lib/home/say";
import { momentInSentence, momentWritten } from "@/lib/moment-written";
import { DISPUTE_EMAIL, DISPUTE_EMAIL_TERMS, type DisputeEmailTerms, type DisputeEmailWords } from "./email-words";
import { DISPUTE_TERMS, DISPUTE_WORDS, type DisputeWords } from "./page-words";
import type { Plan } from "./rules";
import { nameOf, saidParts, textOf, together, type Pair, type Thing, type WhatNames } from "./said-parts";
import { reasonEntry, type Outcome, type Stage, type Standing } from "./status";
import { DISPUTE_WEB_WORDS } from "./web-words";
import type { Told } from "./words";

/** The words of one receiver. */
export type DisputeEmailTold = {
  language: Language;
  /** The area "dispute-email". */
  words: DisputeEmailWords;
  /** The area "dispute-email-terms". */
  terms: DisputeEmailTerms;
  /** What the payment is called as its host calls it: the areas "dispute" and "dispute-web", in the receiver's words and in English. */
  hostWhat: WhatNames;
  /** The bank's reasons (the area "dispute"). */
  reasons: DisputeWords["reasons"];
  /** "This is a dispute about the card network's own rules. …" (the area "dispute-terms"). */
  network: string;
  /** The same for a payment that is not in US dollars (plans/182, part 14): the reason is the money, not the size. */
  networkOtherMoney: string;
  /** "My earnings", as her Hosting page heads it (the area "hosting"). */
  earnings: string;
  /** "Hosting", as the top bar names the page (the area "frame"). */
  hosting: string;
};

/** English: what every message was before there were languages, and what a test compares with. */
export const DISPUTE_EMAIL_ENGLISH: DisputeEmailTold = {
  language: ENGLISH,
  words: DISPUTE_EMAIL,
  terms: DISPUTE_EMAIL_TERMS,
  hostWhat: { said: DISPUTE_WORDS.what, english: DISPUTE_WORDS.what, web: { said: DISPUTE_WEB_WORDS.what, english: DISPUTE_WEB_WORDS.what } },
  reasons: DISPUTE_WORDS.reasons,
  network: DISPUTE_TERMS.means.network,
  networkOtherMoney: DISPUTE_TERMS.means.networkOtherMoney,
  earnings: HOSTING_FRAME_WORDS.app.earnings,
  hosting: FRAME_WORDS.hosting,
};

/** What a message is written from: the dispute as it stands, for one receiver. Nothing in it is words yet. */
export type EmailFacts = {
  stage: Stage;
  /** Where it stood when this was written. A dispute can be first seen when the bank is already deciding. */
  standing: Standing;
  /** The bank takes no answer to this dispute at all. */
  noAnswer: boolean;
  /** What the app does about this stage (see planFor in rules.ts). */
  plan: Plan;
  /** The dispute is in another money than US dollars: one about the card network's rules is then left alone for that reason (plans/182, part 14). Not said: US dollars. */
  otherMoney?: boolean;
  /** The bank's figure is in another money than the payment (takeback-rules.ts, `bankInOtherMoney`): after a loss a person settles it, and the host is promised no message and no 14 days. Not said: the same money. */
  bankOtherMoney?: boolean;
  /** Until when the host can choose. Null when nobody is asked. */
  askUntil: Date | null;
  /** What the dispute is about, as the code knows it (./record.ts). */
  thing: Thing;
  /** The disputed amount, written out: "$13.33". */
  amount: string;
  /** The bank's reason, as Stripe's own word for it. */
  reason: string;
  /** At the end: this dispute keeps its customer from new payments also from now on (lost after the app's own proof). */
  stopStays: boolean;
  /** The disputed payment is a membership's month: the dispute also ends that membership. */
  membership: boolean;
  hostName: string;
  customerName: string;
  supportEmail: string;
  /** Whose message it is: a moment is written for the time zone saved on their account. */
  receiver: { timeZone: string | null };
};

/** The name of the payment for one sentence: which name it is, what fills its blanks, and its moment. */
type Named = { pair: Pair; values: Values; moment: Date | null };

export function disputeEmails(told: DisputeEmailTold) {
  const { language, words: W, terms: T } = told;
  const E = DISPUTE_EMAIL;
  const ET = DISPUTE_EMAIL_TERMS;
  const app = APP_NAME;
  const pair = (pick: (words: DisputeEmailWords) => string): Pair => [pick(W), pick(E)];
  const termsPair = (pick: (terms: DisputeEmailTerms) => string): Pair => [pick(T), pick(ET)];

  /** The payment as its host calls it (the names her dispute's page reads too). */
  const hostNamed = (facts: EmailFacts): Named => {
    const named = nameOf(facts.thing, told.hostWhat);
    return { ...named, values: { ...named.values, customer: facts.customerName } };
  };

  /** The payment as its customer calls it. */
  const customerNamed = (facts: EmailFacts): Named => {
    const { thing } = facts;
    const from = (pick: (names: DisputeEmailWords["what"]) => string): Pair => [pick(W.what), pick(E.what)];
    const host = { host: facts.hostName };
    if (thing.kind === "call") return { pair: from((names) => (thing.added ? names.callAdded : names.call)), values: host, moment: thing.startsAt };
    if (thing.kind === "month") return { pair: from((names) => names.month), values: { ...host, number: thing.number }, moment: null };
    if (thing.tip) return thing.callStartsAt ? { pair: from((names) => names.tipOn), values: host, moment: thing.callStartsAt } : { pair: from((names) => names.tip), values: host, moment: null };
    return thing.project ? { pair: from((names) => names.contributionTo), values: { ...host, project: thing.project }, moment: null } : { pair: from((names) => names.contribution), values: host, moment: null };
  };

  /**
   * A sentence that names the payment at "<what></what>", as one text: one line, one language. The marks are cut
   * first and the blanks filled after, so a name that holds "<what>" stays the letters it is.
   */
  const about = (frame: Pair, values: Values, named: Named, facts: EmailFacts): string => {
    const { written, at } = together([frame, named.pair], language);
    // Words read from the English object are filled as English ones.
    const filledAs = at === 0 ? language : ENGLISH;
    const what = saidParts(named.pair[at], named.values, filledAs, written, named.moment);
    return textOf(saidParts(frame[at], values, filledAs, written, null, { what }), (moment, inLanguage) => momentWritten(facts.receiver, inLanguage, moment));
  };

  /** "The bank's reason: …": the reason in the language of the sentence it stands in. */
  const reasonLine = (facts: EmailFacts): string => {
    const frame = pair((words) => words.host.reason);
    const entry = reasonEntry(facts.reason);
    const { at } = together([frame, [told.reasons[entry], DISPUTE_WORDS.reasons[entry]]], language);
    const filledAs = at === 0 ? language : ENGLISH;
    const reasons = at === 0 ? told.reasons : DISPUTE_WORDS.reasons;
    // (Only the sentence for a reason this app has no words for has a blank: Stripe's own word.)
    return say(frame[at], { reason: say(reasons[entry] as string, { reason: facts.reason }, filledAs) }, filledAs);
  };

  /** For the host of a chargeback: what the app does next, and whether she has a say. */
  const hostNext = (facts: EmailFacts): string => {
    if (facts.standing !== "waiting") return T.host.alreadyDeciding;
    if (facts.noAnswer) return T.host.noAnswer;
    if (facts.plan === "leave") return say(facts.otherMoney ? told.networkOtherMoney : told.network, { app }, language);
    if (facts.askUntil) return say(T.host.choose, { app, when: momentInSentence(facts.receiver, facts.askUntil, T.host.choose, ET.host.choose, language) }, language);
    return say(T.host.noTime, { app }, language);
  };

  /** Where a host sees when the money can be collected: the two places' names follow the sentence they stand in. */
  const earningsLine = (): string =>
    say(
      T.host.earnings,
      {
        earnings: insideSaid({ said: told.earnings, english: HOSTING_FRAME_WORDS.app.earnings }, T.host.earnings, ET.host.earnings, language),
        hosting: insideSaid({ said: told.hosting, english: FRAME_WORDS.hosting }, T.host.earnings, ET.host.earnings, language),
      },
      language,
    );

  /** Whole sentences one after the other in one paragraph. */
  const row = (...sentences: string[]): string => sentences.join(" ");
  /** Paragraphs, with an empty line between. */
  const paragraphs = (...each: string[]): string => each.join("\n\n");

  return {
    language,

    /** A stage began: the bank asked its question, or opened a chargeback (also when a question became one). */
    began(role: "host" | "customer", facts: EmailFacts): Told {
      const question = facts.stage === "question";
      const { amount, supportEmail } = facts;
      if (role === "host") {
        const customer = facts.customerName;
        const named = hostNamed(facts);
        if (question) {
          return {
            subject: say(W.host.questionSubject, { customer }, language),
            text: paragraphs(
              about(pair((words) => words.host.questionOpening), { customer, amount }, named, facts),
              row(W.host.questionMeans, ...(facts.standing === "waiting" && facts.plan === "answer" ? [say(W.host.answering, { app }, language)] : []), T.host.questionHeld),
              W.host.noContact,
            ),
          };
        }
        return {
          subject: say(W.host.disputeSubject, { customer }, language),
          text: paragraphs(
            row(about(pair((words) => words.host.disputeOpening), { customer, amount }, named, facts), W.host.disputeMeans),
            reasonLine(facts),
            hostNext(facts),
            row(T.host.disputeHeld, T.host.bankDecides),
            W.host.noContact,
          ),
        };
      }
      const named = customerNamed(facts);
      const wentWrong = say(W.customer.wentWrong, { supportEmail }, language);
      if (question) {
        return {
          subject: say(W.customer.questionSubject, { app }, language),
          text: paragraphs(about(pair((words) => words.customer.questionOpening), { amount }, named, facts), W.customer.questionMeans, wentWrong),
        };
      }
      return {
        subject: say(W.customer.disputeSubject, { app }, language),
        text: paragraphs(
          about(pair((words) => words.customer.disputeOpening), { amount }, named, facts),
          W.customer.mistake,
          wentWrong,
          row(say(T.customer.cannotStart, { app }, language), facts.membership ? say(T.customer.membershipEnds, { host: facts.hostName }, language) : T.customer.bookedStays),
          T.customer.bankDecides,
        ),
      };
    },

    /**
     * To a host only: a chargeback that was already waiting before the app could ask (it was recorded while the app
     * did not yet answer banks), or one the app's plan for changed while it waited, can now be chosen about.
     */
    choice(facts: EmailFacts): Told {
      const customer = facts.customerName;
      return {
        subject: say(W.host.choiceSubject, { app, customer }, language),
        text: paragraphs(about(pair((words) => words.host.choiceOpening), { customer, amount: facts.amount }, hostNamed(facts), facts), hostNext(facts)),
      };
    },

    /** The bank has decided, or the dispute ended with no decision. */
    ended(role: "host" | "customer", facts: EmailFacts, outcome: Outcome): Told {
      const { amount, supportEmail } = facts;
      const customer = facts.customerName;
      const question = facts.stage === "question";
      const named = role === "host" ? hostNamed(facts) : customerNamed(facts);
      // Only a chargeback ever kept the customer from new payments, so only its ending says anything about them. It
      // speaks of this dispute alone: another one of theirs may still be open.
      const paysAgain = question ? null : say(T.customer.paysAgain, { app }, language);
      if (outcome === "closed") {
        // A question that stayed quiet, or a dispute that was stopped before the bank decided anything.
        const text =
          role === "host"
            ? row(about(termsPair((terms) => (question ? terms.host.closedQuestion : terms.host.closedDispute)), { customer, amount }, named, facts), T.host.closedFrees, earningsLine())
            : row(about(termsPair((terms) => (question ? terms.customer.closedQuestion : terms.customer.closedDispute)), { amount }, named, facts), paysAgain ?? T.customer.nothingChanges);
        return { subject: question ? W.closedQuestionSubject : W.closedDisputeSubject, text };
      }
      if (outcome === "won") {
        const text =
          role === "host"
            ? row(about(termsPair((terms) => terms.host.won), { customer, amount }, named, facts), T.host.wonFrees, earningsLine())
            : paragraphs(row(about(termsPair((terms) => terms.customer.won), { amount }, named, facts), ...(paysAgain ? [paysAgain] : [])), say(W.customer.writeIfWrong, { supportEmail }, language));
        return { subject: W.wonSubject, text };
      }
      if (role === "host") {
        return {
          subject: W.host.lostSubject,
          text: paragraphs(about(termsPair((terms) => terms.host.lost), { customer, amount, app }, named, facts), say(facts.bankOtherMoney ? T.host.lostShareBankOtherMoney : T.host.lostShare, { app }, language), say(W.host.writeIfWrong, { supportEmail }, language)),
        };
      }
      const yours = row(about(termsPair((terms) => terms.customer.lost), {}, named, facts), say(T.customer.yoursAgain, { amount }, language));
      return {
        subject: W.customer.lostSubject,
        // Paying stays off after a loss that followed the app's own proof; otherwise this dispute no longer stops them.
        text: facts.stopStays ? paragraphs(yours, say(T.customer.stopStays, { app, supportEmail }, language)) : row(yours, ...(paysAgain ? [paysAgain] : [])),
      };
    },
  };
}
export type DisputeEmails = ReturnType<typeof disputeEmails>;
