/**
 * What the pages of a contribution and of a tip say, picked and filled from the reader's words
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k). The sentences are in
 * ./contribution-words.ts, ./contribution-terms-words.ts and ./tip-page-words.ts (areas only the website reads);
 * src/app/contributions/** and src/app/tips/** draw them.
 *
 * Plain: no database, no page. A test compares every reading with the pages as they wrote them before the
 * sentences moved (./contribution-words.test.ts).
 */
import { ACCOUNT_WEB_WORDS } from "@/lib/account/account-web-words";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { HOME_WORDS } from "@/lib/home/home-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import type { Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { gapIn } from "@/lib/home/row-gap";
import { partsOf, say, type Values } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { MEMBERSHIP_WEB_WORDS, MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";
import { CONTRIBUTION_TERMS, type ContributionTerms } from "./contribution-terms-words";
import { CONTRIBUTION_WORDS, type ContributionWords } from "./contribution-words";
import { TIP_PAGE_WORDS, type TipPageWords } from "./tip-page-words";
import { TIP_WORDS } from "./tip-words";
import type { PaymentState } from "./views";

const money = moneyText;

/**
 * The words of a contribution's pages and of a tip's in one reader's language: the three areas of their own, and
 * the sentences that stand once, in another area (`shared`; ./contribution-said.ts says which area each is from).
 */
export type ContributionSaid = {
  own: ContributionWords;
  terms: ContributionTerms;
  tipPage: TipPageWords;
  shared: {
    /** "← My account". */
    backToAccount: string;
    /** "Waiting for my card." */
    waitingCard: string;
    oneMoment: string;
    checking: string;
    checkAgain: string;
    /** "The payment could not be confirmed yet. Please reload the page in a moment." */
    notConfirmed: string;
    cancel: string;
    /** A host whose name cannot be read, inside a sentence: "the host"; and on a tip's page before the card step: "your host". */
    theHost: string;
    yourHost: string;
    /** The card step, as a membership's says it: the button to it, the button of a later month, and the line beside the two. */
    toCardStep: string;
    payNow: string;
    nextStepCard: string;
    /** The card form's four sentences, as a membership's card form says them. */
    bankNotApproved: string;
    cardNotUsed: string;
    bankWants: string;
    toBank: string;
    /** Of a tip's line: a payment that needs a look, that was taken, of which something went back or is on its way back; and the row of two sentences. */
    problem: string;
    taken: string;
    paidBack: string;
    onItsWay: string;
    row: string;
  };
  language: Language;
};

/** The same in English: for logs, for checks, and for whoever is handed no reader. */
export const ENGLISH_CONTRIBUTION: ContributionSaid = {
  own: CONTRIBUTION_WORDS,
  terms: CONTRIBUTION_TERMS,
  tipPage: TIP_PAGE_WORDS,
  shared: {
    backToAccount: CARDS_WORDS.backToAccount,
    waitingCard: ACCOUNT_WEB_WORDS.waitingCard,
    oneMoment: APP_WORDS.oneMoment,
    checking: HOME_WORDS.checking,
    checkAgain: CALL_WORDS.payCheckAgain,
    notConfirmed: CALL_WORDS.owedNotConfirmedWeb,
    cancel: NOTIFY_WORDS.cancel,
    theHost: CALL_WORDS.theHost,
    yourHost: MEMBERSHIP_WORDS.yourHost,
    toCardStep: MEMBERSHIP_WORDS.cardContinue,
    payNow: MEMBERSHIP_WORDS.payNowButton,
    nextStepCard: MEMBERSHIP_WORDS.payNowSmall,
    bankNotApproved: MEMBERSHIP_WEB_WORDS.bankDidNotApprove,
    cardNotUsed: MEMBERSHIP_WEB_WORDS.cardNotUsed,
    bankWants: MEMBERSHIP_WEB_WORDS.bankWantsApproval,
    toBank: MEMBERSHIP_WEB_WORDS.toMyBank,
    problem: TIP_WORDS.problem,
    taken: TIP_WORDS.taken,
    paidBack: TIP_WORDS.paidBack,
    onItsWay: TIP_WORDS.onItsWay,
    row: TIP_WORDS.row,
  },
  language: "en",
};

/**
 * One part of a sentence with a link in it: plain words, words to stress, or words that lead somewhere (`to` is
 * the mark's name: the page knows where "project", "call" and "page" lead).
 */
export type LinkedPart = string | { bold: string } | { to: string; text: string };

/**
 * A sentence with marks, cut at its marks FIRST and filled after, part by part: a host's name that holds
 * "<call>" stays the letters it is (as `sentenceParts` does for a moment, src/lib/home/sentence-parts.ts).
 */
export function linkedParts(sentence: string, values: Values, language: string): LinkedPart[] {
  const filled = (text: string) => say(text as string, values, language);
  return partsOf(sentence).flatMap((part): LinkedPart[] => {
    if (typeof part === "string") return part === "" ? [] : [filled(part)];
    if (part.text === "") return [];
    return part.mark === "b" ? [{ bold: filled(part.text) }] : [{ to: part.mark, text: filled(part.text) }];
  });
}

/**
 * The amount in strong letters over the summary before paying: "$25.00, once", "$10.00 every month". A tip is paid once.
 *
 * `currency`, here and below: the money of the amounts. A tip is in the money of its call (plans/182, part 8):
 * "A$25.00, once". Left out, US dollars, as every contribution to a project is.
 */
export function strongAmount(input: { kind: "once" | "monthly"; amountCents: number; currency?: string }, said: ContributionSaid = ENGLISH_CONTRIBUTION): string {
  return say(input.kind === "monthly" ? said.terms.monthly : said.terms.once, { amount: money(input.amountCents, input.currency) }, said.language);
}

/**
 * Why the amount in the address cannot be used, and the words that lead back to where one is chosen: the
 * project's page for a contribution, the call's page for a tip. `problem` is a sentence of its own, already in
 * the reader's language.
 */
export function amountRow(problem: string, where: "project" | "call", said: ContributionSaid = ENGLISH_CONTRIBUTION): LinkedPart[] {
  return linkedParts(where === "call" ? said.tipPage.chooseOnCall : said.own.chooseOnProject, { problem }, said.language);
}

/**
 * The heading of the page of a contribution, or of a tip.
 *
 * A host or a project without a name is handed in as a function, here and below (`NameIn`,
 * src/lib/home/person-words.ts): "the host" and "the project" are then said in the language of the sentence they
 * go into, English while that sentence still waits for its translation.
 */
export function headingWords(input: { tip: boolean; hostName: NameIn; projectName: NameIn }, said: ContributionSaid = ENGLISH_CONTRIBUTION): string {
  const { own, tipPage, language } = said;
  return input.tip
    ? say(tipPage.heading, { host: nameIn(input.hostName, tipPage.heading, TIP_PAGE_WORDS.heading, language) }, language)
    : say(own.heading, { project: nameIn(input.projectName, own.heading, CONTRIBUTION_WORDS.heading, language) }, language);
}

/**
 * The first lines under the heading: what is paid and to whom, and what it is. For a tip also how it is divided,
 * whatever became of it: what was taken, cancelled or paid back is said further down.
 * `tipCents`: what of a tip reaches the host.
 */
export function leadParts(input: { kind: string; amountCents: number; /** Null while it is not known: a tip whose fee follows the card, before its card step (plans/182, decision 12). */ tipCents: number | null; hostName: NameIn; /** The money of the amounts. Left out, US dollars. */ currency?: string }, said: ContributionSaid = ENGLISH_CONTRIBUTION): LinkedPart[] {
  const { terms, language } = said;
  const money = (cents: number) => moneyText(cents, input.currency ?? "usd");
  const amount = money(input.amountCents);
  const lead = input.kind === "tip" ? (input.tipCents === null ? "tipLeadNoCard" : "tipLead") : input.kind === "monthly" ? "leadMonthly" : "leadOnce";
  const host = nameIn(input.hostName, terms[lead], CONTRIBUTION_TERMS[lead], language);
  if (lead === "tipLead") return linkedParts(terms.tipLead, { amount, host, reaches: money(input.tipCents!), fee: money(input.amountCents - input.tipCents!) }, language);
  return linkedParts(terms[lead], { amount, host }, language);
}

/**
 * Why a contribution ended, in words for the person who made it, by the word the database keeps for it. It says
 * why, and nothing about money: whether anything was charged is said by each payment's own line, from what is
 * known about that payment.
 */
export function whyEnded(how: string | null, said: Pick<ContributionSaid, "own" | "language"> = ENGLISH_CONTRIBUTION): string {
  const { why } = said.own;
  switch (how) {
    case "paid":
      return why.paid;
    case "stopped":
      return why.stopped;
    case "cancelled":
      return why.cancelled;
    case "card_step":
      return why.cardStep;
    case "project_ended":
      return why.projectEnded;
    case "host_let_go":
      return why.hostLetGo;
    case "switch":
      return why.switchOff;
    case "account_paused":
      return why.accountPaused;
    case "saved_card":
      return say(why.savedCard, { app: APP_NAME }, said.language);
    case "given_up":
      return why.givenUp;
    case "never_again":
      return why.neverAgain;
    case "card_gone":
      return why.cardGone;
    case "dispute":
      return why.dispute;
    case "hold_lost":
      return why.holdLost;
    case "not_taken_in_time":
    case "no_hold_end":
      return why.notInTime;
    default:
      return why.other;
  }
}

/** The paragraph of a contribution or a tip that has ended: where it stands, why, and for a monthly one that no further month follows. */
export function endedLine(input: { kind: string; endedHow: string | null }, said: ContributionSaid = ENGLISH_CONTRIBUTION): string {
  const { own, tipPage } = said;
  const monthly = input.kind === "monthly";
  const tip = input.kind === "tip";
  const stands = monthly ? own.endedMonthly : input.endedHow === "paid" ? (tip ? tipPage.complete : own.complete) : tip ? tipPage.ended : own.ended;
  return [stands, whyEnded(input.endedHow, said), ...(monthly ? [own.noFurtherMonth] : [])].join(gapIn(said.shared.row));
}

/** The heading over the payment that waits for this person's card. */
export function waitingTitle(waiting: { number: number; needsAction: boolean; firstFailedAt: Date | null }, said: ContributionSaid = ENGLISH_CONTRIBUTION): string {
  const { own } = said;
  return waiting.number === 1 ? own.cardStep : waiting.needsAction ? own.bankConfirmMonth : waiting.firstFailedAt ? own.monthFailed : own.monthPayment;
}

/** Over the card form: that the amount is first only held, and for a monthly contribution that the card is kept. */
export function cardStepParts(input: { amountCents: number; monthly: boolean; currency?: string }, said: ContributionSaid = ENGLISH_CONTRIBUTION): SentencePart[] {
  const { terms, language } = said;
  const held = sentenceParts(terms.heldFirst, { amount: money(input.amountCents, input.currency) }, {}, language);
  return input.monthly ? [...held, gapIn(said.shared.row), terms.cardKept] : held;
}

/**
 * Until when the waiting payment can be paid, and what follows: a first payment's 30 minutes ("undone": of a
 * contribution, or of a tip), or a later month's 7 days ("stopped"). `until`: the moment, as ISO.
 */
export function payUntilParts(input: { after: "undone" | "stopped"; tip: boolean; until: string }, said: ContributionSaid = ENGLISH_CONTRIBUTION): SentencePart[] {
  const { terms, language } = said;
  return sentenceParts(input.after === "stopped" ? terms.payUntilStopped : input.tip ? terms.tipPayUntilUndone : terms.payUntilUndone, {}, { when: input.until }, language);
}

/** The first line of one payment in the list: its amount, and for a monthly contribution which month it is. */
export function paymentTitle(input: { amountCents: number; number: number; monthly: boolean; currency?: string }, said: ContributionSaid = ENGLISH_CONTRIBUTION): string {
  const amount = money(input.amountCents, input.currency);
  return input.monthly ? say(said.own.monthLine, { amount, number: input.number }, said.language) : amount;
}

/** What is known of one payment, for its line. Moments are ISO texts: the reader's browser writes them. */
export type PaymentLineFacts = {
  state: PaymentState;
  amountCents: number;
  takeAt: string | null;
  takenAt: string | null;
  takenCents: number | null;
  /** A hold was once in place. */
  everHeld: boolean;
  refundedCents: number;
  refundUnderWayCents: number;
  /** Its charge is disputed at the bank: nothing can be given back from it then. */
  disputed: boolean;
  /** Her name, or a function for a host without one (`NameIn`). */
  hostName: NameIn;
  /** The money of the payment. Left out, US dollars. */
  currency?: string;
};

/**
 * One payment's line: its paragraphs, each a sentence in parts, and under a taken payment of which nothing went
 * back the sentence about whose decision a refund is (`decision`, which the page draws paler).
 */
export function paymentLineWords(facts: PaymentLineFacts, said: ContributionSaid = ENGLISH_CONTRIBUTION): { paragraphs: SentencePart[][]; decision: string | null } {
  const { own, shared, language } = said;
  const parts = (sentence: string, values: Values = {}, moments: Record<string, string> = {}) => sentenceParts(sentence, values, moments, language);
  const { state } = facts;
  const money = (cents: number) => moneyText(cents, facts.currency);
  const paragraphs: SentencePart[][] = [];
  let decision: string | null = null;
  if (state === "held" && facts.takeAt) paragraphs.push(parts(own.held, {}, { when: facts.takeAt }));
  if (state === "to_pay") paragraphs.push(parts(shared.waitingCard));
  if (state === "failed") paragraphs.push(parts(own.failed));
  if (state === "confirm") paragraphs.push(parts(own.confirm));
  if (state === "cancelling") paragraphs.push(parts(own.cancelling));
  if (state === "cancelled") paragraphs.push(parts(facts.everHeld ? own.cancelledHeld : own.cancelled));
  if (state === "problem") paragraphs.push(parts(shared.problem, { app: APP_NAME }));
  if (state === "taken" && facts.takenAt) {
    paragraphs.push(parts(shared.taken, { amount: money(facts.takenCents ?? facts.amountCents) }, { when: facts.takenAt }));
    if (facts.refundedCents > 0) paragraphs.push(parts(shared.paidBack, { amount: money(facts.refundedCents) }));
    if (facts.refundUnderWayCents > 0) paragraphs.push(parts(shared.onItsWay, { amount: money(facts.refundUnderWayCents) }));
    if (facts.refundedCents === 0 && facts.refundUnderWayCents === 0 && !facts.disputed) decision = say(said.terms.decision, { host: nameIn(facts.hostName, said.terms.decision, CONTRIBUTION_TERMS.decision, language) }, language);
  }
  return { paragraphs, decision };
}

/** The card form's button: "Hold $25.00", and for a tip in another money "Hold A$25.00". */
export function holdButton(amountCents: number, said: ContributionSaid = ENGLISH_CONTRIBUTION, currency: string = "usd"): string {
  return say(said.own.hold, { amount: money(amountCents, currency) }, said.language);
}

/** What the card form says by itself, in the reader's language: handed to it by the page, because it runs in the browser. */
export type CardFormSaid = { bankNotApproved: string; cardNotUsed: string; notConfirmed: string; bankWants: string; toBank: string; oneMoment: string; /** Only read at the card step of a tip whose fee follows the card: the button before the fee is known, and what is said when Stripe cannot be asked. */ seeFee: string; feeNotKnown: string };
export function cardFormSaid(said: ContributionSaid = ENGLISH_CONTRIBUTION): CardFormSaid {
  const { shared } = said;
  return { bankNotApproved: shared.bankNotApproved, cardNotUsed: shared.cardNotUsed, notConfirmed: shared.notConfirmed, bankWants: shared.bankWants, toBank: shared.toBank, oneMoment: shared.oneMoment, seeFee: said.tipPage.seeFee, feeNotKnown: said.tipPage.feeNotKnown };
}

/** The same for the small button that asks once more what became of a payment. */
export type PaymentCheckSaid = { checking: string; checkAgain: string };
export function paymentCheckSaid(said: ContributionSaid = ENGLISH_CONTRIBUTION): PaymentCheckSaid {
  return { checking: said.shared.checking, checkAgain: said.shared.checkAgain };
}
