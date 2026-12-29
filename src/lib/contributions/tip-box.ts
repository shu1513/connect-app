/**
 * What the tip box after a call and the line of a tip on the call's results say, picked and filled from the
 * reader's words (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2p). The sentences are in
 * ./tip-words.ts (the area "tip", which only the website reads); src/app/calls/[id]/results/tip.tsx draws them.
 *
 * Plain: no database, no page. A test compares every reading with the page as it wrote them before the sentences
 * moved (./tip-words.test.ts).
 */
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH } from "@/lib/home/languages";
import { moneyNameIn } from "@/lib/home/money";
import { gapIn } from "@/lib/home/row-gap";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { worthIn } from "@/lib/payments/pricing";
import { MAX_TIP_CENTS, TIP, wholeMoney, type TipChoice, type TipSaid } from "./tip-rules";
import { TIP_WORDS } from "./tip-words";
import type { PaymentState } from "./views";

/**
 * The box that asks: its heading, the sentence under it, the label of the field for another amount, its button and the words beside it.
 *
 * `currency`: the money of the call, which is the money of its tip (plans/182, part 8); left out, US dollars.
 * `byCard`: the fee of the tip follows the card that pays it (decision 12 of that plan), so the fee and what the
 * host receives are shown at the card step, not on the next page.
 */
export function askWords(said: TipSaid, hostName: string, more: { currency?: string; byCard?: boolean } = {}): { title: string; youPay: string; other: string; goOn: string; nextPage: string } {
  const { tip, language } = said;
  const limits = { smallest: wholeMoney(worthIn(TIP.minCents, more.currency), more.currency), largest: wholeMoney(worthIn(MAX_TIP_CENTS, more.currency), more.currency) };
  // A money that is no dollar is named ("in euros", "in Swedish kronor": plans/189), in the language of the sentence it
  // stands in. US and Australian dollars keep the words they had (plans/182, part 8).
  const named = !more.currency || more.currency === "usd" || more.currency === "aud" ? null : sentenceLanguage(tip.otherIn, TIP_WORDS.otherIn, language);
  return {
    title: say(tip.askTitle, { host: hostName }, language),
    youPay: tip.youPay,
    // The smallest and the largest tip, in whole dollars: "$2", "$500".
    other: named ? say(tip.otherIn, { ...limits, money: moneyNameIn(more.currency!, named) }, named) : say(tip.other, limits, language),
    goOn: said.goOn,
    nextPage: say(more.byCard ? tip.nextPageByCard : tip.nextPage, { host: hostName }, language),
  };
}

/** Over the field a host gives a tip back with, where its money is no dollar: "Give back, in euros". The money is named in the language of the sentence it stands in. */
export function giveBackOwnWords(said: Pick<TipSaid, "tip" | "language">, currency: string): string {
  const spoken = sentenceLanguage(said.tip.giveBackOwn, TIP_WORDS.giveBackOwn, said.language);
  return say(said.tip.giveBackOwn, { money: moneyNameIn(currency, spoken) }, spoken);
}

/** One amount the box offers, as its label reads: "$10.00", or with its share of the call's price, "10% ($12.00)". In the money of the call: "A$10.00". */
export function choiceWords(said: TipSaid, choice: TipChoice, currency: string = "usd"): string {
  const amount = moneyText(choice.cents, currency);
  return choice.percent === null ? amount : say(said.tip.percentChoice, { percent: choice.percent, amount }, said.language);
}

/**
 * The host's sentences as the founder reads them on the same page, where they differ: "the host's" and "her" in
 * place of "yours" and "you". English only, like the founder's own pages (plans/171: "Admin" stays English), so
 * they are not part of the area and nobody translates them.
 */
export const TIP_FOUNDER_WORDS = {
  hostTitle: "A tip of {amount}",
  hostHeld: "It is held on the customer's card and taken on <when></when>. Until then they can cancel it. A payment fee of {fee} comes out of it, and {reaches} is the host's.",
  hostShare: "The host's share: {amount}.",
  sent: "{amount} was sent to her.",
  sentAfter: "{amount} was sent to her, after {charge} of the payout fee.",
  among: "It is among her earnings; the earliest day to collect it is <when></when>.",
  hostProblem: "Something about this payment needs a look by {app}. Nothing has been written for the host yet.",
} as const;

/** What is known of a tip, for its line. Moments are ISO texts: the reader's browser writes them. */
export type TipLineFacts = {
  role: "host" | "customer" | "admin";
  /** The other person of the call: the host for the customer, the customer for everyone else. */
  otherName: string;
  state: PaymentState;
  /** What the customer pays: the tip. */
  paidCents: number;
  /** What of it reaches the host, once the payment fee has come out. */
  tipCents: number;
  /** The money of the tip, which is the money of its call (plans/182, part 8). Left out, US dollars. */
  currency?: string;
  /** When held money is taken, and when it was. */
  takeAt: string | null;
  takenAt: string | null;
  /** What was taken, where that is recorded. */
  takenCents: number | null;
  /** A hold was once in place. */
  everHeld: boolean;
  problem: boolean;
  refundedCents: number;
  refundUnderWayCents: number;
  disputed: boolean;
  /** The host's share, once the money was taken: what it is now, and what became of it. */
  share: { cents: number; sent: boolean; transferCents: number; /** Collected by the host herself, in a country where the card is charged in her own name. */ ownAccount: boolean; payoutFeeCents: number; dueAt: string | null } | null;
};

/**
 * The line of a tip: its heading, its paragraphs (each a sentence in parts: a moment is drawn by the browser), and
 * for the customer the words of the link to the tip's own page. The founder reads the host's sentences, in English.
 */
export function tipLineWords(said: TipSaid, facts: TipLineFacts): { title: string; paragraphs: SentencePart[][]; link: string | null } {
  const { role, state, otherName, share } = facts;
  const language = role === "admin" ? ENGLISH : said.language;
  const words: Readonly<Record<keyof typeof TIP_WORDS, string>> = role === "admin" ? { ...TIP_WORDS, ...TIP_FOUNDER_WORDS } : said.tip;
  const parts = (sentence: string, values: Values = {}, moments: Record<string, string> = {}) => sentenceParts(sentence, values, moments, language);
  const gap = gapIn(words.row);
  const money = (cents: number) => moneyText(cents, facts.currency);
  /** Sentences that follow one another in one paragraph. */
  const inRow = (sentences: SentencePart[][]) => sentences.flatMap((sentence, place) => (place === 0 ? sentence : [gap, ...sentence]));
  const paid = money(facts.paidCents);
  const fee = money(facts.paidCents - facts.tipCents);
  const reaches = money(facts.tipCents);
  const paragraphs: SentencePart[][] = [];

  if (role === "customer") {
    const host = otherName;
    if (state === "to_pay") paragraphs.push(parts(words.waitsForCard));
    if (state === "failed" || state === "confirm") paragraphs.push(parts(words.notThrough));
    // The middle sentence is one of the terms the person agreed to: said once, by the terms' own area.
    if (state === "held" && facts.takeAt) paragraphs.push(inRow([parts(words.heldOnCard, { amount: paid }), parts(said.feeOut, { fee, host, reaches }), parts(words.takenOn, {}, { when: facts.takeAt })]));
    if (state === "cancelling") paragraphs.push(parts(words.cancelling));
    if (state === "cancelled") paragraphs.push(parts(facts.everHeld ? words.cancelledHeld : words.cancelled));
    if (state === "problem") paragraphs.push(parts(words.problem, { app: APP_NAME }));
    // What is said about a taken tip is read from what is recorded: the host's share, a problem, what went back. Nothing is claimed beyond that.
    if (state === "taken" && facts.takenAt) {
      const row = [parts(words.taken, { amount: money(facts.takenCents ?? facts.paidCents) }, { when: facts.takenAt })];
      if (facts.problem) row.push(parts(words.takenProblem, { app: APP_NAME }));
      else if (!share) row.push(parts(words.takenCancelled));
      else if (facts.refundedCents === 0 && facts.refundUnderWayCents === 0 && !facts.disputed) row.push(parts(words.feeAndReceives, { fee, host, reaches }));
      else row.push(parts(words.feeCameOut, { fee }));
      if (facts.refundedCents > 0) row.push(parts(words.paidBack, { amount: money(facts.refundedCents) }));
      if (facts.refundUnderWayCents > 0) row.push(parts(words.onItsWay, { amount: money(facts.refundUnderWayCents) }));
      paragraphs.push(inRow(row));
    }
    const link = state === "to_pay" || state === "failed" || state === "confirm" ? words.toCardStep : state === "held" ? words.seeOrCancel : words.see;
    return { title: say(words.mine, { host, amount: paid }, language), paragraphs, link };
  }

  if (state === "held" && facts.takeAt) paragraphs.push(parts(words.hostHeld, { fee, reaches }, { when: facts.takeAt }));
  if (state === "cancelling") paragraphs.push(parts(words.hostCancelling));
  if (state === "cancelled") paragraphs.push(parts(words.hostCancelled));
  if (state === "problem") paragraphs.push(parts(words.problem, { app: APP_NAME }));
  if (state === "taken" && facts.takenAt) {
    const row = [parts(words.hostTaken, {}, { when: facts.takenAt })];
    if (share) {
      row.push(parts(words.hostShare, { amount: money(share.cents) }));
      // What was really sent is said from the sending itself. Whether a share can be collected right now is the Hosting page's to say: here only its earliest day, and only for a share that is there and not disputed.
      if (share.sent) {
        const after = share.payoutFeeCents > 0;
        row.push(parts(share.ownAccount ? (after ? words.collectedAfter : words.collected) : after ? words.sentAfter : words.sent, { amount: money(share.transferCents), charge: money(share.payoutFeeCents) }));
      } else if (share.cents > 0 && !facts.disputed && share.dueAt) row.push(parts(words.among, {}, { when: share.dueAt }));
    } else row.push(parts(facts.problem ? words.hostProblem : words.hostTakenCancelled, { app: APP_NAME }));
    paragraphs.push(inRow(row));
  }
  if (facts.refundedCents > 0) paragraphs.push(parts(words.backToCustomer, { amount: money(facts.refundedCents) }));
  if (facts.refundUnderWayCents > 0) paragraphs.push(parts(words.onWayToCustomer, { amount: money(facts.refundUnderWayCents) }));
  if (facts.disputed) paragraphs.push(parts(words.disputed));
  return { title: say(words.hostTitle, { amount: paid, customer: otherName }, language), paragraphs, link: null };
}

/** What stands beside the host's two steps on a tip: letting a held one go, and giving back a taken one. */
export function hostStepWords(said: TipSaid, facts: { takenCents: number | null; paidCents: number; /** The money of the tip. Left out, US dollars. */ currency?: string }): { letGo: string; letGoNote: string; giveBack: string; refund: string; refundNote: string; collectedOnly: string } {
  const { tip, language } = said;
  return {
    letGo: tip.letGo,
    letGoNote: tip.letGoNote,
    giveBack: tip.giveBack,
    refund: tip.refund,
    refundNote: say(tip.refundNote, { amount: moneyText(facts.takenCents ?? facts.paidCents, facts.currency) }, language),
    collectedOnly: say(tip.collectedOnly, { app: APP_NAME }, language),
  };
}
