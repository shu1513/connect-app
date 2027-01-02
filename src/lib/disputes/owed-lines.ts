/**
 * Money a host owes back, said for one reader (plans/171-the-app-in-your-language/04-everything-else.md, piece
 * 4h): the functions that pick and fill the sentences of ./owed-words.ts, for the website's earnings box, the
 * page of one take-back and a bank dispute's page, and for the apps' door alike, so that they cannot drift apart.
 *
 * Plain functions over the words they are handed, so every sentence is tested, in English and in a made-up
 * language. ./owed-said.ts hands them the reader's words.
 *
 * Which sentence belongs to which state is decided here. Every line is one whole sentence of the words, or a run
 * of whole sentences with a space between them; nothing of a sentence is put together here. A sentence that
 * names a moment hands it over as a moment, with the language to write it in (./said-parts.ts).
 *
 * Only the host's side is here. What the founder reads stays written in the website's pages.
 */
import type { HostDebt } from "@/db/schema";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say, type Values } from "@/lib/home/say";
import { OWED_TERMS, OWED_WORDS, type OwedTerms, type OwedWords } from "./owed-words";
import { DISPUTE_WORDS } from "./page-words";
import { aboutSaid, inARow, oneSaid, pairOf, saidParts, together, type OwedPart, type Pair, type Thing, type WhatNames } from "./said-parts";

/** Writes an amount out: "$12.38". */
type Money = (cents: number) => string;

/** The words of one reader. */
export type OwedTold = {
  language: Language;
  words: OwedWords;
  terms: OwedTerms;
  /** What a payment is called (the area "dispute"), with the website's own names where the website hands them in. */
  what: WhatNames;
  /** "the customer", where a name cannot be said (the area "call"). */
  theCustomer: string;
  /** In the phone app, in the place of what a person at the app typed: "The reason is in the email we sent you, and on the website." It stands once, in the area "host-profile". */
  typedElsewhere: string;
};

/** English, for a check that hands no reader, and for the one sentence the founder reads from here. */
export const OWED_TOLD_ENGLISH: OwedTold = { language: ENGLISH, words: OWED_WORDS, terms: OWED_TERMS, what: { said: DISPUTE_WORDS.what, english: DISPUTE_WORDS.what }, theCustomer: CALL_WORDS.theCustomer, typedElsewhere: HOST_PROFILE_WORDS.reasonElsewhere };

export function owedLines(told: OwedTold) {
  const { language, words: W, terms: T } = told;
  const app = { app: APP_NAME };
  const pair = (pick: (words: OwedWords) => string): Pair => pairOf(W, OWED_WORDS, pick);
  const termsPair = (pick: (terms: OwedTerms) => string): Pair => pairOf(T, OWED_TERMS, pick);
  const theCustomer: Pair = [told.theCustomer, CALL_WORDS.theCustomer];
  /** One sentence of the area "owed", in parts. */
  const one = (pick: (words: OwedWords) => string, values: Values = {}, moment?: Date | null): OwedPart[] => oneSaid(pair(pick), values, language, moment);
  /** One sentence of the area "owed-terms", in parts. */
  const term = (pick: (terms: OwedTerms) => string, values: Values = {}, moment?: Date | null): OwedPart[] => oneSaid(termsPair(pick), values, language, moment);
  /**
   * A line with what a person typed in its blank, as it was typed. Typed words that are gone (a refund's reason is
   * cleared when an account is cleaned up) leave the blank empty: the label is followed by nothing.
   */
  const withTyped = (frame: Pair, blank: string, typed: string | null): string => say(frame[0] as string, { ...app, [blank]: typed ?? "" }, language);
  /**
   * The same line in the phone app, which is never sent what was typed: the sentence that says where to read it
   * stands in the blank. One line, one language. Only the app's door asks for it: on the website itself the
   * sentence would be wrong.
   */
  const withTypedElsewhere = (frame: Pair, blank: string): string => {
    const elsewhere: Pair = [told.typedElsewhere, HOST_PROFILE_WORDS.reasonElsewhere];
    const { at } = together([frame, elsewhere], language);
    return say(frame[at] as string, { ...app, [blank]: elsewhere[at] }, language);
  };

  return {
    language,
    // The list in the earnings box.
    listTitle: W.listTitle as string,
    read: W.read as string,
    readDispute: W.readDispute as string,
    fellAwayHead: W.fellAwayHead as string,
    refused: W.refused as string,
    handHold: say(T.handHold, app, language),
    notDelivered: T.notDelivered as string,
    // Her way to object.
    objectLabel: say(T.objectLabel, app, language),
    objectButton: T.objectButton as string,
    /** What the press of "I think this is wrong" answers. */
    objectionTaken: say(T.objectionTaken, app, language),
    /** The two lines with the support address, the mark still in each ("<mail>…</mail>"): the website makes the address a link. */
    writeTo: (supportEmail: string): string => say(T.writeTo, { supportEmail }, language),
    writeToStill: (supportEmail: string): string => say(T.writeToStill, { supportEmail }, language),

    /** One entry of the list: the amount and where it stands. The link stands after it. */
    listEntry(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "overpaidCents" | "takenAt" | "dueAt" | "refundId" | "noticeProblemToldAt" | "leftoverToldAt"> & Partial<Pick<HostDebt, "toEarnCents" | "earnedCents">>, money: Money): OwedPart[] {
      // The part that comes out of her next payments (plans/210, part D) and has not been paid by them yet.
      const toCome = Math.max(0, (debt.toEarnCents ?? 0) - (debt.earnedCents ?? 0));
      // For one that is over: all that was paid of it (what the app took, what a person at the app took by hand, what her next payments paid), never the row's own remainder, which can be nothing.
      const paid = debt.amountCents + debt.byHandCents + (debt.earnedCents ?? 0);
      const amount = money(debt.status === "taken" ? paid : debt.amountCents);
      switch (debt.status) {
        case "taken": {
          // A day only for what the app itself took: a part a person at the app took by hand has its own day at Stripe.
          const day = debt.amountCents > 0 && debt.takenAt ? debt.takenAt : null;
          return inARow([
            // (Nothing has been paid yet where the share went whole to a refund she gave: then this line is left out.)
            ...(paid === 0 && toCome > 0
              ? []
              : [!day ? one((words) => words.list.taken, { amount }) : debt.byHandCents > 0 ? one((words) => words.list.takenLastOn, { amount, last: money(debt.amountCents) }, day) : one((words) => words.list.takenOn, { amount }, day)]),
            ...(toCome > 0 && !debt.leftoverToldAt ? [one((words) => words.list.taking, { amount: money(toCome) })] : []),
            ...(debt.leftoverToldAt ? [one((words) => words.list.notOwedAfterAll, app)] : []),
            ...(debt.overpaidCents > 0 ? [one((words) => words.list.anotherOnTop, { ...app, amount: money(debt.overpaidCents) })] : []),
          ]);
        }
        case "taking":
          // (With the part that comes out of her next payments once Stripe has answered: plans/210, part D.)
          return one((words) => words.list.taking, { amount: money(debt.amountCents + toCome) });
        case "settled":
          return one((words) => words.list.settled, { ...app, amount });
        case "waiting":
          return term((terms) => terms.list.waiting, { ...app, amount });
        case "objected":
          return term((terms) => terms.list.objected, { amount });
        default:
          return inARow([
            one((words) => (debt.refundId ? words.list.owedAfterRefund : words.list.owedAfterDispute), { ...app, amount }),
            debt.dueAt ? term((terms) => terms.list.takeFrom, app, debt.dueAt) : term((terms) => (debt.status === "answered" ? terms.list.takeAfterAnswer : terms.list.takeAfterNotice), app),
            ...(!debt.dueAt && debt.noticeProblemToldAt ? [term((terms) => terms.list.notReached)] : []),
            ...(debt.status === "told" ? [term((terms) => terms.list.canObject)] : []),
          ]);
      }
    },

    // The page of one take-back after a refund.

    /** The page's title. */
    title: (afterRefund: boolean): string => (afterRefund ? W.titleAfterRefund : W.titleAfterDispute),

    /** After "This refund did not go through after all.": what happened, and what becomes of money she had already paid back for it (written out, or null). */
    fellAway: (paidBack: string | null): string => (paidBack ? `${W.fellAway} ${say(W.fellAwayPaid, { ...app, amount: paidBack }, language)}` : W.fellAway),

    /** What was refunded, to whom and for which payment. `fellAway`: the refund failed at Stripe after all. `customer`: the name, or null where it cannot be said. */
    refunded: (facts: { fellAway: boolean; customer: string | null; refunded: string; what: Thing | null }): OwedPart[] =>
      aboutSaid({ frame: pair((words) => (facts.fellAway ? words.refundedFellAway : words.refunded)), values: { ...app, amount: facts.refunded }, customer: facts.customer, theCustomer, what: facts.what, names: told.what, language }),

    /** Why the refund was decided: with the reason as a person at the app typed it. A reason that is gone (null: cleared with an account) leaves the label alone. */
    whyRefunded: (reason: string | null): string => withTyped(pair((words) => words.whyRefunded), "reason", reason),
    /** The same line in the phone app: the sentence that says where the reason can be read stands in its place. */
    whyRefundedElsewhere: (): string => withTypedElsewhere(pair((words) => words.whyRefunded), "reason"),

    /** Her share before and after the refund, and what she owes, with one sentence for each state: what is owed now, what was paid, what was written before it fell away. */
    refundSum(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents"> & Partial<Pick<HostDebt, "toEarnCents">>, refund: { shareBeforeCents: number | null; shareAfterCents: number | null; hostOwesCents: number }, fellAway: boolean, money: Money): OwedPart[] {
      // (All that was owed: with the part that comes out of her next payments, plans/210, part D.)
      const all = debt.amountCents + debt.byHandCents + (debt.toEarnCents ?? 0);
      const amount = money(fellAway || debt.status === "taken" ? all : debt.amountCents + (debt.toEarnCents ?? 0));
      const cutShort = all < refund.hostOwesCents;
      return inARow([
        one((words) => words.shares, { before: money(refund.shareBeforeCents ?? 0), after: money(refund.shareAfterCents ?? 0) }),
        one(
          (words) =>
            fellAway ? words.hadBeenWritten : debt.status === "taken" || debt.status === "settled" ? words.owed : debt.status === "cancelled" ? words.hadBeenWritten : debt.byHandCents > 0 ? words.oweStill : words.oweNow,
          { amount },
        ),
        ...(cutShort ? [one((words) => words.cutShort)] : []),
      ]);
    },

    /** A part of it that a person at the app took by hand at Stripe. The same sentence for the host and for the founder, who reads it in English. */
    byHand: (debt: Pick<HostDebt, "status" | "byHandCents">, fellAway: boolean, money: Money): string =>
      say(fellAway || debt.status === "taken" ? W.byHandOfThat : W.byHandMore, { ...app, amount: money(debt.byHandCents) }, language),

    /** Money that was taken on top of what she owed: it is hers. */
    overpaid: (amount: string): string => say(W.overpaid, { ...app, amount }, language),

    /** Where it stands. Nothing for one that is over and whose refund fell away: the box above it says all there is. */
    standing(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "dueAt" | "takenAt" | "noticeProblemToldAt" | "repaidCents" | "costBookedCents"> & Partial<Pick<HostDebt, "toEarnCents" | "earnedCents">>, fellAway: boolean, money: Money): OwedPart[] {
      // The part that comes out of her next payments (plans/210, part D) and has not been paid by them yet.
      const toCome = Math.max(0, (debt.toEarnCents ?? 0) - (debt.earnedCents ?? 0));
      switch (debt.status) {
        case "waiting":
          return term((terms) => terms.stands.waiting, app);
        case "told":
        case "answered":
          if (debt.dueAt) return term((terms) => terms.stands.takeFrom, app, debt.dueAt);
          if (debt.noticeProblemToldAt) return term((terms) => terms.stands.notConfirmed);
          return term((terms) => (debt.status === "answered" ? terms.stands.takeAfterAnswer : terms.stands.takeAfterNotice), app);
        case "objected":
          return term((terms) => terms.stands.objected);
        case "taking":
          return one((words) => words.stands.taking);
        case "taken":
          if (fellAway) return [];
          // (Not "paid in full" while her next payments still have a part of it to pay.)
          if (toCome > 0) return one((words) => words.list.taking, { amount: money(toCome) });
          // A day only for what the app itself took: what a person at the app took by hand has its own day at Stripe.
          if (debt.takenAt && debt.amountCents > 0) return debt.byHandCents > 0 ? one((words) => words.stands.takenLastOn, { last: money(debt.amountCents) }, debt.takenAt) : one((words) => words.stands.takenOn, {}, debt.takenAt);
          return one((words) => words.stands.paidInFull);
        case "cancelled":
          return fellAway ? [] : one((words) => words.stands.cancelled);
        case "settled": {
          // What the app carries is what the books hold for it now: nothing, once the cause has fallen away.
          const repaid = money(debt.repaidCents ?? 0);
          if (fellAway) return one((words) => words.stands.settledFellAway, { repaid });
          return debt.costBookedCents > 0 ? one((words) => words.stands.settledCarried, { ...app, repaid, carried: money(debt.costBookedCents) }) : one((words) => words.stands.settled, { repaid });
        }
        default:
          return [];
      }
    },

    /** Her own objection, as she typed it, after its label. */
    whatIWrote: (objection: string): string => say(W.whatIWrote, { objection }, language),
    /** The answer to her objection, as a person at the app typed it. */
    ourAnswer: (answer: string): string => withTyped(pair((words) => words.ourAnswer), "answer", answer),
    /** The same line in the phone app: the sentence that says where the answer can be read stands in its place. */
    ourAnswerElsewhere: (): string => withTypedElsewhere(pair((words) => words.ourAnswer), "answer"),

    // The take-back paragraphs of a bank dispute's page.

    /**
     * One take-back after a lost dispute: what was first owed, what a person at the app has already taken of it by
     * hand, and where it stands. One line, one language.
     */
    disputeEntry(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "dueAt" | "takenAt" | "repaidCents" | "costBookedCents" | "leftoverToldAt"> & Partial<Pick<HostDebt, "toEarnCents" | "earnedCents">>, money: Money): OwedPart[] {
      // What was first owed (with the part that comes out of her next payments: plans/210, part D). Where a reversal made by hand has paid part of it, what is left is said after it.
      const amount = money(debt.amountCents + debt.byHandCents + (debt.toEarnCents ?? 0));
      const toCome = Math.max(0, (debt.toEarnCents ?? 0) - (debt.earnedCents ?? 0));
      const open = ["told", "objected", "answered"].includes(debt.status);
      const first = debt.byHandCents > 0 ? pair((words) => (open ? words.first.byHandStillOwed : words.first.byHand)) : null;
      const firstValues = { ...app, amount, byHand: money(debt.byHandCents), left: money(debt.amountCents) };
      const repaid = money(debt.repaidCents ?? 0);
      let frame: Pair;
      let values: Values = app;
      let moment: Date | null = null;
      switch (debt.status) {
        case "told":
        case "answered":
          frame = debt.dueAt ? termsPair((terms) => terms.entry.takeFrom) : termsPair((terms) => (debt.status === "answered" ? terms.entry.takeAfterAnswer : terms.entry.takeAfterNotice));
          moment = debt.dueAt;
          break;
        case "objected":
          frame = termsPair((terms) => terms.entry.objected);
          break;
        case "taking":
          frame = pair((words) => words.entry.taking);
          break;
        case "taken":
          // (Not "taken back" while her next payments still have a part of it to pay.)
          if (toCome > 0 && !debt.leftoverToldAt) frame = pair((words) => words.entry.taking);
          // A day only for what the app itself took: what a person at the app took by hand has its own day at Stripe.
          else if (debt.takenAt && debt.amountCents > 0) {
            frame = pair((words) => (debt.byHandCents > 0 ? words.entry.takenLastOn : words.entry.takenOn));
            values = { last: money(debt.amountCents) };
            moment = debt.takenAt;
          } else frame = pair((words) => words.entry.taken);
          break;
        case "cancelled":
          frame = pair((words) => words.entry.cancelled);
          break;
        case "settled":
          // What the app carries is what the books hold for it now: nothing, once the bank has decided the other way.
          frame = pair((words) => (debt.leftoverToldAt ? words.entry.settledLeftover : debt.costBookedCents > 0 ? words.entry.settledCarried : words.entry.settled));
          values = { ...app, repaid, carried: money(debt.costBookedCents) };
          break;
        default:
          return first ? oneSaid(first, firstValues, language) : [{ bold: amount }];
      }
      const { written, at } = together(first ? [frame, first] : [frame], language);
      const firstParts: OwedPart[] = first ? saidParts(first[at], firstValues, language, written) : [{ bold: amount }];
      return saidParts(frame[at], values, language, written, moment, { first: firstParts });
    },

    /** Money that was taken on top of a dispute's take-back: it is hers. */
    disputeOverpaid: (amount: string): string => say(W.disputeOverpaid, { ...app, amount }, language),

    /** The bank decided the other way after she had paid: what she really paid back, whichever way, comes back to her. */
    leftover: (paidBack: string): string => say(W.leftover, { ...app, amount: paidBack }, language),

    // Said by the phone app only.

    /** Above a dispute's take-back while the dispute is lost: the opening of the notice she was sent. */
    lost: (customer: string | null, what: Thing | null): OwedPart[] => aboutSaid({ frame: pair((words) => words.lost), values: app, customer, theCustomer, what, names: told.what, language }),
    /** Above it once the bank has changed its decision: the loss is told as what it was. */
    lostAtFirst: (customer: string | null, what: Thing | null): OwedPart[] => aboutSaid({ frame: pair((words) => words.lostAtFirst), values: app, customer, theCustomer, what, names: told.what, language }),
  };
}
export type OwedLines = ReturnType<typeof owedLines>;
