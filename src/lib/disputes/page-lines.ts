/**
 * A bank dispute's own page, said for one reader (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4h): the functions that pick and fill the sentences of ./page-words.ts, for the website's page and for
 * the apps' door alike, so that the two cannot decide differently which sentence belongs to which state.
 *
 * Plain functions over the words they are handed, so every sentence is tested, in English and in a made-up
 * language. ./page-said.ts hands them the reader's words.
 *
 * Only the host's side is here. What the founder reads stays written in the website's page; the few lines the
 * two share (the title, the four facts, the opening sentence) the founder's view reads in English.
 *
 * A sentence that names a moment hands it over as a moment, with the language to write it in (./said-parts.ts).
 */
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_WORDS } from "@/lib/home/call-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { DISPUTE_TITLES, type DisputeTitles } from "@/lib/home/dispute-titles";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { partsOf, say } from "@/lib/home/say";
import { DISPUTE_TERMS, DISPUTE_WORDS, type DisputeTerms, type DisputeWords } from "./page-words";
import type { Plan } from "./rules";
import { aboutSaid, oneSaid, pairOf, saidParts, textOf, together, type OwedPart, type Pair, type Thing, type WhatNames } from "./said-parts";
import { isAppeal, reasonSaid, standingOf } from "./status";

/** The words of one reader. */
export type DisputeTold = {
  language: Language;
  words: DisputeWords;
  terms: DisputeTerms;
  titles: DisputeTitles;
  /** "the customer", where a name cannot be said (the area "call"). */
  theCustomer: string;
  /** Only on the website: what a payment is called that the phone apps never name, in the reader's words and in English. */
  web?: NonNullable<WhatNames["web"]>;
};

/** English, for a check that hands no reader, and for what the founder reads. */
export const DISPUTE_TOLD_ENGLISH: DisputeTold = { language: ENGLISH, words: DISPUTE_WORDS, terms: DISPUTE_TERMS, titles: DISPUTE_TITLES, theCustomer: CALL_WORDS.theCustomer };

/** The names a payment has, for a sentence that names one (also the sentences about a take-back, ./owed-lines.ts). */
export const whatNamesOf = (told: Pick<DisputeTold, "words" | "web">): WhatNames => ({ said: told.words.what, english: DISPUTE_WORDS.what, web: told.web });

/** A paragraph of what the dispute means for her money, filled in. In the one of kind "free" a marked word leads to her earnings ("<earnings>…</earnings>"). */
export type MeansLine = { kind: "network" | "open" | "free" | "lost"; sentence: string };

/** A paragraph cut at the word that leads to her earnings, for a screen that draws that word itself. Null where the paragraph has no such word. */
export function cutAtEarnings(sentence: string): { before: string; earnings: string; after: string } | null {
  const parts = partsOf(sentence);
  const place = parts.findIndex((part) => typeof part !== "string" && part.mark === "earnings");
  if (place === -1) return null;
  const plain = (some: typeof parts) => some.map((part) => (typeof part === "string" ? part : part.text)).join("");
  return { before: plain(parts.slice(0, place)), earnings: (parts[place] as { text: string }).text, after: plain(parts.slice(place + 1)) };
}

export function disputeLines(told: DisputeTold) {
  const { language, words: W, terms: T } = told;
  const E = DISPUTE_WORDS;
  const app = { app: APP_NAME };
  const pair = (pick: (words: DisputeWords) => string): Pair => pairOf(W, E, pick);
  const termsPair = (pick: (words: DisputeTerms) => string): Pair => pairOf(T, DISPUTE_TERMS, pick);
  const theCustomer: Pair = [told.theCustomer, CALL_WORDS.theCustomer];

  /** Where the dispute stands: which sentence, as her words and the English ones have it. */
  function standsPair(dispute: { stage: string; status: string; noAnswer: boolean }): Pair {
    const question = dispute.stage === "question";
    switch (standingOf(dispute.status)) {
      case "waiting":
        if (dispute.noAnswer) return pair((words) => words.stands.noAnswer);
        return pair((words) => (question ? words.stands.waitingQuestion : words.stands.waiting));
      case "with_bank":
        return pair((words) => (isAppeal(dispute.status) ? words.stands.appeal : words.stands.deciding));
      case "won":
        return pair((words) => words.stands.won);
      case "lost":
        return pair((words) => words.stands.lost);
      case "closed":
        return pair((words) => (question ? words.stands.closedQuestion : words.stands.closed));
    }
  }

  return {
    language,
    /** The four labels of the facts, and the fixed sentences of the box of take-backs. */
    labels: { amount: W.amount as string, reason: W.reason as string, opened: W.opened as string, where: W.where as string },
    /** The language the day beside "Opened" is written in: its label's, so English while the label waits for its translation. */
    openedWritten: sentenceLanguage(W.opened, E.opened, language),
    takeBacksHead: say(W.takeBacksHead, app, language),
    takeBacksWords: W.takeBacksWords as string,
    takeBacksWordsAtOnce: W.takeBacksWordsAtOnce as string,
    // What a press of one of the two buttons answers.
    savedFight: say(W.savedFight, app, language),
    savedGiveBack: say(W.savedGiveBack, app, language),
    /** Said by the phone app only: the heading of the short list on the earnings screen. */
    listTitle: W.listTitle as string,

    /** The page's title: a bank's mere question reads differently from a dispute. */
    title: (question: boolean): string => (question ? W.questionTitle : told.titles.dispute),

    /**
     * The opening sentence: whose bank, and what the payment was for. `customer`: the name, or null where it
     * cannot be said. `what`: the payment as the code knows it; the founder's reading hands in its own words.
     */
    opening: (question: boolean, customer: string | null, what: Thing | null | { written: string }): OwedPart[] =>
      aboutSaid({ frame: pair((words) => (question ? words.openingQuestion : words.openingDispute)), customer, theCustomer, what, names: whatNamesOf(told), language }),

    /** The bank's reason, as it stands beside its label. */
    reason: (reason: string): string => reasonSaid(reason, W.reasons, language),

    /** Where the dispute stands, in one sentence. */
    where: (dispute: { stage: string; status: string; noAnswer: boolean }): string => standsPair(dispute)[0],

    // The choice (the area "dispute-terms").
    chooseHead: say(T.chooseHead, app, language),
    /** Under it: until when she may choose, and what happens if she does not. */
    chooseBy: (askUntil: Date): OwedPart[] => oneSaid(termsPair((terms) => terms.chooseBy), app, language, askUntil),
    fight: T.fight as string,
    fightWords: say(T.fightWords, app, language),
    giveBack: T.giveBack as string,
    /**
     * What "Give the money back" does. `amount`: the disputed amount, written out. `bankOtherMoney` (plans/182,
     * part 14): the bank's figure is in another money than the payment, so a person settles it and the sentence
     * promises no message and no 14 days.
     */
    giveBackWords: (amount: string, bankOtherMoney = false): string => say(bankOtherMoney ? T.giveBackWordsBankOtherMoney : T.giveBackWords, { ...app, amount }, language),

    /** What was chosen, for a dispute with a choice: her own, or the one that stands when she made none in time. Null where the page says nothing about a choice. */
    chosen(dispute: { stage: string; choice: string | null; chosenAs: string | null }): string | null {
      if (dispute.stage !== "chargeback" || !dispute.choice) return null;
      if (dispute.chosenAs !== "host") return say(W.choseNone, app, language);
      return dispute.choice === "fight" ? W.choseFight : W.choseGiveBack;
    },

    /** What became of the answer to the bank. Null while nothing has been sent or decided. */
    answer(dispute: { answer: string; answeredAt: Date | null }): OwedPart[] | null {
      const at = dispute.answeredAt;
      switch (dispute.answer) {
        case "proof":
          return oneSaid(pair((words) => (at ? words.answer.proofOn : words.answer.proof)), app, language, at);
        case "given_in":
          return oneSaid(pair((words) => (at ? words.answer.givenInOn : words.answer.givenIn)), app, language, at);
        case "sending":
          return [say(W.answer.sending, app, language)];
        case "not_ours":
          return [say(W.answer.notOurs, app, language)];
        case "unknown":
          return [say(W.answer.unknown, app, language)];
        default:
          return null;
      }
    },

    /**
     * What the dispute means for her money, paragraph by paragraph, in the page's order. `plan`: what the app does
     * about a dispute that waits (`planFor` in rules.ts). `amount`: the disputed amount, written out.
     *
     * Two sentences are said as they are true for another money (plans/182, part 14). A dispute about the card
     * network's rules that is not in US dollars (`currency`: the dispute's own) is left alone for that reason, never
     * for its size. And a lost dispute whose figure from the bank is in another money than the payment
     * (`bankOtherMoney`) is settled by a person: nothing is said of a message or of 14 days.
     */
    means(dispute: { status: string; noAnswer: boolean; currency: string }, plan: Plan, amount: string, bankOtherMoney = false): MeansLine[] {
      const standing = standingOf(dispute.status);
      const lines: MeansLine[] = [];
      if (standing === "waiting" && plan === "leave" && !dispute.noAnswer) lines.push({ kind: "network", sentence: say(dispute.currency.toLowerCase() === "usd" ? T.means.network : T.means.networkOtherMoney, app, language) });
      if (standing === "waiting" || standing === "with_bank") lines.push({ kind: "open", sentence: T.means.open });
      if (standing === "won" || standing === "closed") lines.push({ kind: "free", sentence: T.means.free });
      if (standing === "lost") lines.push({ kind: "lost", sentence: say(bankOtherMoney ? T.means.lostBankOtherMoney : T.means.lost, { ...app, amount }, language) });
      return lines;
    },

    /** The line with the support address, its mark still in it ("<mail>…</mail>"): the website makes the address a link. */
    writeTo: (supportEmail: string): string => say(W.writeTo, { supportEmail }, language),

    /** Said by the phone app only: one entry of the short list, the amount and where it stands. One line, one language. */
    listLine(amount: string, dispute: { stage: string; status: string; noAnswer: boolean }): string {
      const frame = pair((words) => words.listLine);
      const stands = standsPair(dispute);
      const { written, at } = together([frame, stands], language);
      // (Nothing in this line is a moment.)
      return textOf(saidParts(frame[at], { amount }, language, written, null, { where: [stands[at]] }), () => "");
    },

    /** Said by the phone app only: the one line on the home screen while a dispute waits for her choice. */
    home: (askUntil: Date): OwedPart[] => oneSaid(pair((words) => words.home), {}, language, askUntil),
  };
}
export type DisputeLines = ReturnType<typeof disputeLines>;
