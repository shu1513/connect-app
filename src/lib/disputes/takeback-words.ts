/**
 * What people are told about a share that is taken back after a lost dispute
 * (plans/47-bank-disputes.md, decision 10 and part 3). Plain functions, so every sentence is tested.
 *
 * The rule for these: never more than is known. The app ASKS Stripe to take the amount back out of
 * the transfer that carried it. Whether Stripe does, and where Stripe then gets the money from (the
 * host's Stripe balance, later earnings, in some countries their bank account), is Stripe's.
 *
 * Two readers, two halves (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5g):
 *
 * - The HOST is told in HER language: `hostTakebackWords` picks and fills whole sentences of the areas
 *   "takeback-email" and "takeback-email-terms" (./takeback-email-words.ts), and of the areas a screen already
 *   says the same sentence in. ./takeback-said.ts hands it the receiver's words. In English every message is to
 *   the letter what it was before there were languages (a test holds that against ./testing/old-takeback-words.ts).
 * - The FOUNDER is told in English, for good: the functions under "What the founder is told" are written here as
 *   they always were.
 */
import type { Told } from "./words";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_WORDS } from "@/lib/home/call-words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { moneyNameOf, moneyText } from "@/lib/home/money";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say, type Values } from "@/lib/home/say";
import { DISPUTE_EMAIL } from "./email-words";
import { OWED_TERMS, OWED_WORDS, type OwedTerms, type OwedWords } from "./owed-words";
import { DISPUTE_WORDS } from "./page-words";
import { aboutSaid, pairOf, saidParts, textOf, together, type Pair, type Thing, type WhatNames } from "./said-parts";
import { TAKEBACK_EMAIL, TAKEBACK_EMAIL_TERMS, type TakebackEmail, type TakebackEmailTerms } from "./takeback-email-words";
import { DISPUTE_WEB_WORDS } from "./web-words";

/** What both readers' facts share: the amounts, written out, and the names. */
type Amounts = {
  /** What is taken back, written out in the money of its payment: "$12.38", "A$37.50". */
  amount: string;
  /**
   * The same amount in the host's own money, written out ("€11.20"), for a payment made in her own name whose money
   * is another one than hers; none otherwise. A payment in her own money (plans/182, part 10) has none: `amount` is
   * already in it, and is said once. The host's words write the two together in her language (`withOwn`); the
   * founder's notices get the two glued in English in `amount` itself, and none here.
   */
  own?: string | null;
  /** What had been sent to the host for it. */
  sent: string;
  /**
   * For a lost dispute on a share that had refunds after it was sent: what those refunds had already taken off her
   * share, and what was left of it for this take-back to start from. Absent when there was no such refund.
   */
  afterRefunds?: { took: string; left: string } | null;
  /**
   * Part of what was first owed has already been taken by a reversal a person at Connect made at Stripe: what was
   * first owed, and that part. `amount` is then what is still owed. Absent when nothing was.
   */
  byHand?: { assessed: string; taken: string } | null;
  /** The bank disputed only a part of the charge: that part, and what was left of the charge. Null when it was all of it. */
  part: { disputed: string; of: string } | null;
  /** Less than that part is asked for, and why: no more is owed than the bank took back ("bank"), or no more can be taken out of the transfer ("transfer"). */
  capped: "bank" | "transfer" | null;
  hostName: string;
  customerName: string;
  supportEmail: string;
  /**
   * Only for a take-back that comes from a refund Connect gave after the host had collected (plans/46-part-3-money-owed.md):
   * what was given back to the customer, her share of the payment before and after it, the reason the founder gave
   * as it was typed (null: none was typed, and the host reads the sentence that stands for it), and whether less
   * than the difference is asked for because no more is left of what was sent.
   */
  refund?: { refunded: string; shareBefore: string; shareAfter: string; reason: string | null; cutShort: boolean };
};

/** The numbers a take-back's amount was worked out from, as its row keeps them (./takeback.ts, `Basis`): those a notice names. */
type BasisSaid = { sentCents?: number; transferCents?: number; disputedCents?: number; chargeLeftCents?: number; sameDisputeCents?: number };

/**
 * The amounts of one take-back, written out for both readers, from the row and what it was worked out from. Every
 * one of them is in the take-back's own money, which is its payment's (plans/182-a-hosts-own-currency.md, part 10):
 * a take-back of a call paid in Australian dollars reads "A$37.50" in each place, and one in US dollars reads as it
 * always did. Plain, with no database, so that the money of every amount is tested.
 *
 * `refund`: the refund it comes from, or null for one that comes from a lost dispute.
 */
export function amountsWritten(input: {
  debt: { amountCents: number; byHandCents?: number; currency: string };
  basis: BasisSaid;
  refund: { amountCents: number; shareBeforeCents: number | null; shareAfterCents: number | null; reason: string | null; hostOwesCents: number } | null;
}): Pick<Amounts, "amount" | "sent" | "afterRefunds" | "part" | "capped" | "byHand" | "refund"> {
  const { debt, basis, refund } = input;
  const money = (cents: number): string => moneyText(cents, debt.currency);
  // What the sum starts from, and what was really sent: two numbers where refunds after the sending came first.
  const sent = basis.sentCents ?? debt.amountCents;
  const reallySent = basis.transferCents ?? sent;
  const whole = !basis.chargeLeftCents || !basis.disputedCents || basis.disputedCents >= basis.chargeLeftCents;
  const part = whole ? sent : Math.floor((sent * basis.disputedCents!) / basis.chargeLeftCents!);
  // What was first owed: what is still owed, and what a reversal made by hand has already paid of it. The sums and
  // the reasons for a smaller amount are about that first amount, never about what is left of it.
  const byHand = debt.byHandCents ?? 0;
  const assessed = debt.amountCents + byHand;
  return {
    amount: money(debt.amountCents),
    sent: money(reallySent),
    afterRefunds: reallySent > sent ? { took: money(reallySent - sent), left: money(sent) } : null,
    part: whole ? null : { disputed: money(basis.disputedCents!), of: money(basis.chargeLeftCents!) },
    // Less than that part, and why: no more is owed than the bank took back, or no more is left of the transfer.
    capped: assessed >= part ? null : assessed >= Math.max(0, (basis.disputedCents ?? 0) - (basis.sameDisputeCents ?? 0)) ? "bank" : "transfer",
    byHand: byHand > 0 ? { assessed: money(assessed), taken: money(byHand) } : null,
    ...(refund
      ? {
          refund: {
            refunded: money(refund.amountCents),
            shareBefore: money(refund.shareBeforeCents ?? 0),
            shareAfter: money(refund.shareAfterCents ?? 0),
            // As it was typed. None typed: her words have a sentence for that ("… decided it in the host's place.").
            reason: refund.reason?.trim() || null,
            cutShort: assessed < refund.hostOwesCents,
          },
        }
      : {}),
  };
}

/** The facts as the FOUNDER's words take them: everything written out already, in English. */
export type DebtFacts = Amounts & {
  /** What the disputed payment was, worded for the founder. */
  what: string;
  /**
   * From when it is taken, written for this reader. Null while that day is not known yet: it is 14 days after the
   * notice email was really sent, and the notice itself is written before that moment (plans/46-part-3, decision 6).
   */
  dueOn: string | null;
};

/**
 * The facts as the HOST's words take them. What the payment is called and the day are handed over as the code
 * knows them, never as words: each is written out in the language of the sentence it stands in.
 */
export type HostDebtFacts = Amounts & {
  /** The disputed payment, as the code knows it (./record.ts). */
  what: Thing;
  /** From when it is taken. Null while that day is not known yet (see `DebtFacts`). */
  dueOn: Date | null;
};

// ---------------------------------------------------------------------------
// What the host is told, in her language
// ---------------------------------------------------------------------------

/** The words of the host who receives the message. */
export type TakebackTold = {
  language: Language;
  /** The area "takeback-email". */
  words: TakebackEmail;
  /** The area "takeback-email-terms". */
  terms: TakebackEmailTerms;
  /** The sentences a screen says too, read from where they stand: the areas "owed" and "owed-terms" (./owed-words.ts). */
  owed: OwedWords;
  owedTerms: OwedTerms;
  /** What a payment is called (the areas "dispute" and "dispute-web"): an email names a tip and a contribution, as the website does. */
  what: WhatNames;
  /** "Earnings", the heading on her Hosting page (the area "hosting"). */
  earnings: string;
  /** "Hosting", the page's name in the top bar (the area "frame"). */
  hosting: string;
  /** "If you think this is wrong, write to us at …", which a dispute's message to a host says too (the area "dispute-email"). */
  writeIfWrong: string;
  /** Writes a moment out for the time zone saved on her account, in the language named with it: the language of the sentence it stands in. */
  when: (moment: Date, written: Language) => string;
};

/** English, for a test: the words a host who reads English is handed. */
export const takebackToldEnglish = (when: TakebackTold["when"]): TakebackTold => ({
  language: ENGLISH,
  words: TAKEBACK_EMAIL,
  terms: TAKEBACK_EMAIL_TERMS,
  owed: OWED_WORDS,
  owedTerms: OWED_TERMS,
  what: { said: DISPUTE_WORDS.what, english: DISPUTE_WORDS.what, web: { said: DISPUTE_WEB_WORDS.what, english: DISPUTE_WEB_WORDS.what } },
  earnings: HOSTING_FRAME_WORDS.app.earnings,
  hosting: FRAME_WORDS.hosting,
  writeIfWrong: DISPUTE_EMAIL.host.writeIfWrong,
  when,
});

/**
 * Every message to a host about a take-back, for one receiver: which sentence belongs to which case is decided
 * here. A paragraph is one whole sentence of the words, or a run of whole sentences with a space between them;
 * nothing of a sentence is put together here. A sentence and what stands inside it (the payment's name, a
 * button's name, a day) are written in ONE language: hers once each of them is translated, else English.
 */
export function hostTakebackWords(told: TakebackTold) {
  const { language, words: W, terms: T } = told;
  const app = { app: APP_NAME };
  const word = (pick: (words: TakebackEmail) => string): Pair => pairOf(W, TAKEBACK_EMAIL, pick);
  const term = (pick: (terms: TakebackEmailTerms) => string): Pair => pairOf(T, TAKEBACK_EMAIL_TERMS, pick);
  const owed = (pick: (words: OwedWords) => string): Pair => pairOf(told.owed, OWED_WORDS, pick);
  /** The names of things on her screens that a sentence names, as her words have them and in English. */
  const labels = {
    button: [told.owedTerms.objectButton, OWED_TERMS.objectButton],
    earnings: [told.earnings, HOSTING_FRAME_WORDS.app.earnings],
    hosting: [told.hosting, FRAME_WORDS.hosting],
  } satisfies Record<string, Pair>;
  /** Never read: a message is written with the customer's name as it is saved. (`aboutSaid` asks for it, for a screen that may not say the name.) */
  const theCustomer: Pair = [CALL_WORDS.theCustomer, CALL_WORDS.theCustomer];

  /** One entry filled in. `moment`: what stands at "<when></when>". `inside`: the screens' names that stand in its blanks. */
  const line = (pair: Pair, values: Values = {}, more: { moment?: Date | null; inside?: ReadonlyArray<keyof typeof labels> } = {}): string => {
    const inside = more.inside ?? [];
    const { written, at } = together([pair, ...inside.map((name) => labels[name])], language);
    const filled = { ...app, ...values, ...Object.fromEntries(inside.map((name) => [name, labels[name][at]])) };
    return textOf(saidParts(pair[at], filled, language, written, more.moment), told.when);
  };
  /** One entry that names the payment at "<what></what>", and the customer where it has that blank. */
  const about = (frame: Pair, facts: { what: Thing; customerName: string }, values: Values = {}): string =>
    textOf(aboutSaid({ frame, values: { ...app, ...values }, customer: facts.customerName, theCustomer, what: facts.what, names: told.what, language }), told.when);
  /** Whole sentences one after the other, as one paragraph. */
  const row = (...sentences: string[]): string => sentences.join(" ");
  /** Paragraphs, with an empty line between them. */
  const paragraphs = (...all: string[]): string => all.join("\n\n");

  /** What was first owed: the sums come to that. Where a person at Connect has already taken part of it at Stripe, that is said after the sum, with what is still owed. */
  const firstOwed = (facts: HostDebtFacts): string => facts.byHand?.assessed ?? facts.amount;
  const byHand = (facts: HostDebtFacts): string[] => (facts.byHand ? [line(term((terms) => terms.sum.byHand), { taken: facts.byHand.taken, amount: facts.amount })] : []);

  /** What happened, for the host: the dispute is lost, and she had already collected her share. The phone app's screen for such a take-back opens with the same sentence. */
  const lost = (facts: HostDebtFacts): string => about(owed((words) => words.lost), facts);

  /** How the amount after a lost dispute is worked out, and that the bank's fees are not hers. */
  const how = (facts: HostDebtFacts): string => {
    // What was really sent is always named as that. Where refunds had already taken part of it, that is said, and the
    // sum starts from what was left: the same money is never asked for twice.
    const after = facts.afterRefunds ?? null;
    const sum = facts.part
      ? after
        ? line(term((terms) => terms.sum.partOfLeft), { disputed: facts.part.disputed, of: facts.part.of, left: after.left, owed: firstOwed(facts) })
        : line(term((terms) => terms.sum.partOfSent), { disputed: facts.part.disputed, of: facts.part.of, sent: facts.sent, owed: firstOwed(facts) })
      : after
        ? line(term((terms) => terms.sum.allLeft), { owed: firstOwed(facts) })
        : line(term((terms) => terms.sum.whole), { sent: facts.sent, owed: firstOwed(facts) });
    return row(
      ...(after ? [line(term((terms) => terms.sum.afterRefunds), { sent: facts.sent, took: after.took, left: after.left })] : []),
      sum,
      ...(facts.capped === "bank" ? [line(term((terms) => terms.sum.cappedBank))] : facts.capped === "transfer" ? [line(term((terms) => terms.sum.cappedTransfer))] : []),
      ...byHand(facts),
      line(term((terms) => terms.sum.bankFees)),
    );
  };

  /** "Why Connect decided this refund: …", with the reason as it was typed. Where none was typed, the sentence that stands for it: one line, one language. */
  const whyRefunded = (reason: string | null): string => {
    const frame = owed((words) => words.whyRefunded);
    if (reason !== null) return line(frame, { reason });
    const none = word((words) => words.noReason);
    const { at } = together([frame, none], language);
    return say(frame[at] as string, { ...app, reason: say(none[at] as string, app, language) }, language);
  };
  /** What happened, for the host: Connect gave the customer money back for a payment she had already collected, and why. Two paragraphs. */
  const refundStory = (facts: HostDebtFacts): string => paragraphs(about(owed((words) => words.refunded), facts, { amount: facts.refund!.refunded }), whyRefunded(facts.refund!.reason));
  /** How the amount after a refund is worked out, with the numbers that were used. */
  const refundHow = (facts: HostDebtFacts): string =>
    row(
      line(owed((words) => words.shares), { before: facts.refund!.shareBefore, after: facts.refund!.shareAfter }),
      facts.refund!.cutShort ? line(term((terms) => terms.sum.differenceCut), { sent: facts.sent, owed: firstOwed(facts) }) : line(term((terms) => terms.sum.difference), { owed: firstOwed(facts) }),
      ...byHand(facts),
    );

  /** From when it is taken, and that nothing is taken until then. */
  const take = (facts: HostDebtFacts): string =>
    facts.dueOn
      ? line(term((terms) => terms.takeFrom), { amount: facts.amount }, { moment: facts.dueOn, inside: ["earnings", "hosting"] })
      : line(term((terms) => terms.takeAfterNotice), { amount: facts.amount }, { inside: ["earnings", "hosting"] });
  const emailStopsNothing = (facts: HostDebtFacts): string => line(term((terms) => terms.emailStopsNothing), { supportEmail: facts.supportEmail });
  const stillWrong = (facts: HostDebtFacts): string => line(term((terms) => terms.stillWrong), { supportEmail: facts.supportEmail });
  const nothingMoreForTakeBack = (facts: HostDebtFacts): string => line(term((terms) => terms.nothingMoreForTakeBack), { supportEmail: facts.supportEmail });
  const takenSubject = (facts: HostDebtFacts): string => line(word((words) => words.takenSubject), { amount: facts.amount });

  /** To the host, when the take-back is written down: which payment, why, how much and how it is worked out, and their 14 days. */
  const owedWords = (facts: HostDebtFacts): Told => ({
    subject: line(term((terms) => terms.owedSubject), { amount: facts.amount }),
    text: paragraphs(lost(facts), how(facts), take(facts), line(term((terms) => terms.objectOnDisputePage), {}, { inside: ["button", "earnings"] }), emailStopsNothing(facts)),
  });

  /** To the host, when the take-back after a refund is written down and the app will take it: what, why, how much, the 14 days, and how to object. */
  const refundOwedWords = (facts: HostDebtFacts): Told => ({
    subject: line(term((terms) => terms.refundOwedSubject), { amount: facts.amount }),
    text: paragraphs(refundStory(facts), refundHow(facts), take(facts), line(term((terms) => terms.objectOnOwnPage), {}, { inside: ["button", "earnings"] }), emailStopsNothing(facts)),
  });

  /** Settled outside the app: what was paid, and that it is over. The same sentences for a take-back after a refund and after a lost dispute. */
  const settledWords = (facts: HostDebtFacts, repaid: string, letGo: string | null): Told => ({
    subject: line(word((words) => words.settledSubject), { amount: facts.amount }),
    text: paragraphs(
      letGo ? about(term((terms) => terms.settledCarried), facts, { amount: facts.amount, repaid, carried: letGo }) : about(term((terms) => terms.settled), facts, { amount: facts.amount, repaid }),
      line(term((terms) => terms.settledNothingMore), { supportEmail: facts.supportEmail }),
    ),
  });

  /**
   * Her facts with the amount as she reads it: "$12.38 (about €11.20)" where it was taken in her own money and that
   * is another money than the payment's; the amount alone otherwise, also where the payment's money is hers
   * ("A$37.50", once: the step that writes hands no second amount then). Asked once, by the step that writes a
   * message, before her words fill it in.
   */
  const withOwn = (facts: HostDebtFacts): HostDebtFacts => (facts.own ? { ...facts, amount: line(term((terms) => terms.amountInOwn), { amount: facts.amount, own: facts.own }), own: null } : facts);

  return {
    language,
    withOwn,
    owedWords,

    /**
     * For a host who is paid in the host's own name (plans/78, part 3b): the dispute was lost before the host had
     * collected, so the host's part was still in the host's own Stripe account and was taken out of it at once.
     */
    takenAtOnceWords: (facts: HostDebtFacts): Told => ({
      subject: takenSubject(facts),
      text: paragraphs(about(word((words) => words.takenAtOnce), facts, { amount: facts.amount }), line(term((terms) => terms.notYetCollected)), line(term((terms) => terms.nothingMoreForThis), { supportEmail: facts.supportEmail })),
    }),

    /** To the host, when Stripe has done it. */
    takenWords: (facts: HostDebtFacts): Told => ({
      subject: takenSubject(facts),
      text: paragraphs(about(word((words) => words.taken), facts, { amount: facts.amount }), nothingMoreForTakeBack(facts)),
    }),

    /** To the host, when a take-back is called off: by the founder, or because the bank decided the other way after all. */
    cancelledWords: (facts: HostDebtFacts, why: "founder" | "won"): Told => ({
      subject: line(term((terms) => terms.notTakenSubject), { amount: facts.amount }),
      text: about(term((terms) => (why === "won" ? terms.calledOffWon : terms.calledOffByUs)), facts, { amount: facts.amount }),
    }),

    /**
     * A share was taken back (or the host paid it back herself, `how` "paid"), and then the bank decided the other way.
     * The app does not give it back by itself. `facts.amount` is what she really paid back, whichever way.
     */
    leftoverWords: (facts: HostDebtFacts, how: "taken" | "paid" = "taken"): Told => ({
      subject: line(word((words) => words.leftoverSubject), { amount: facts.amount }),
      text: paragraphs(
        about(word((words) => (how === "taken" ? words.leftoverTaken : words.leftoverPaid)), facts, { amount: facts.amount }),
        line(term((terms) => terms.givenBack), { amount: facts.amount, supportEmail: facts.supportEmail }),
      ),
    }),

    /** To the host, right after "I think this is wrong": it is with a person now, and nothing is taken meanwhile. */
    objectedWords: (facts: HostDebtFacts): Told => ({
      subject: line(term((terms) => terms.objectedSubject), { amount: facts.amount }),
      text: paragraphs(about(word((words) => words.objected), facts, { amount: facts.amount }), line(term((terms) => terms.untilAnswered))),
    }),

    /** To the host, when the founder has answered the objection and it is taken after all: the answer in full, as it was typed, and from when. */
    answeredWords: (facts: HostDebtFacts, answer: string): Told => ({
      subject: line(term((terms) => terms.answeredSubject), { amount: facts.amount }),
      text: paragraphs(about(word((words) => words.ourAnswer), facts, { amount: facts.amount }), answer, line(term((terms) => terms.takenAfterAll), { amount: facts.amount }, { inside: ["earnings"] }), stillWrong(facts)),
    }),

    /**
     * The notice once more, when the founder sends it again because the first did not arrive. For a take-back that only
     * has its notice it is the notice itself, with a line saying why it comes again. For one whose objection was already
     * answered it does not point to the button (there is none any more): it repeats the answer and says where to write.
     */
    noticeAgainWords(facts: HostDebtFacts, answer: string | null): Told {
      // (The first one may have arrived all the same: what is known is only that its arrival was never confirmed.)
      const why = line(word((words) => words.again));
      const first = facts.refund ? refundOwedWords(facts) : owedWords(facts);
      if (answer === null) return { subject: first.subject, text: paragraphs(why, first.text) };
      return {
        subject: first.subject,
        text: paragraphs(
          why,
          ...(facts.refund ? [refundStory(facts), refundHow(facts)] : [lost(facts), how(facts)]),
          line(word((words) => words.weAnswered)),
          answer,
          line(term((terms) => terms.takenAfterAgain), { amount: facts.amount }, { inside: ["earnings", "hosting"] }),
          stillWrong(facts),
        ),
      };
    },

    // A take-back that comes from a refund Connect gave after the host had collected
    // (plans/46-part-3-money-owed.md). The same rule: never more than is known.

    refundOwedWords,

    /**
     * To the host, when the take-back is written down and the app will NOT take it by itself: the Host Agreement was not
     * in force for that payment (plans/46-part-3-money-owed.md, decision 7). Nothing is promised about a date or a taking.
     */
    refundWaitingWords: (facts: HostDebtFacts): Told => ({
      subject: line(term((terms) => terms.refundWaitingSubject), { amount: facts.amount }),
      text: paragraphs(refundStory(facts), refundHow(facts), line(pairOf(told.owedTerms, OWED_TERMS, (terms) => terms.stands.waiting)), line([told.writeIfWrong, DISPUTE_EMAIL.host.writeIfWrong], { supportEmail: facts.supportEmail })),
    }),

    /** To the host, when Stripe has done it. */
    refundTakenWords: (facts: HostDebtFacts): Told => ({
      subject: takenSubject(facts),
      text: paragraphs(about(word((words) => words.refundTaken), facts, { amount: facts.amount }), nothingMoreForTakeBack(facts)),
    }),

    /** To the host, when the founder calls it off. */
    refundCancelledWords: (facts: HostDebtFacts): Told => ({
      subject: line(term((terms) => terms.nothingOwedSubject), { amount: facts.amount }),
      text: about(term((terms) => terms.refundCalledOff), facts, { amount: facts.amount }),
    }),

    /** To the host, when the founder records that it was settled outside the app. */
    refundSettledWords: settledWords,
    settledWords,

    /** To the host, when the founder records that a reversal made by hand paid (part of) the take-back. */
    handCountedWords: (facts: HostDebtFacts, counted: string, left: string | null): Told => ({
      subject: line(word((words) => words.countedSubject), { amount: counted }),
      text: paragraphs(
        about(word((words) => words.countedByHand), facts, { amount: counted }),
        left ? line(term((terms) => terms.countedStillOwed), { left, supportEmail: facts.supportEmail }) : line(term((terms) => terms.countedNothingMore), { supportEmail: facts.supportEmail }),
      ),
    }),

    /**
     * To the host, when the refund her take-back came from did not go through after all. `paidBack` is what she had
     * already paid for it (taken by the app, by hand, or paid outside), or null when nothing was.
     */
    refundFellAwayWords(facts: HostDebtFacts, paidBack: string | null): Told {
      const story = about(word((words) => words.refundFailed), facts);
      return paidBack === null
        ? { subject: line(term((terms) => terms.nothingOwedSubject), { amount: facts.amount }), text: paragraphs(story, line(term((terms) => terms.shareWholeAgain), { amount: facts.amount })) }
        : {
            subject: line(term((terms) => terms.owesYouBackSubject), { amount: paidBack }),
            text: paragraphs(story, line(term((terms) => terms.alreadyPaidBack), { amount: paidBack }), line(term((terms) => terms.givenBack), { amount: paidBack, supportEmail: facts.supportEmail })),
          };
    },

    /**
     * To the host: a reversal made by hand took money for a take-back that had already ended: paid (the host paid
     * twice), or called off (it was taken after Connect had said it would not be). Either way it is owed back to
     * her. The app does not give it back by itself.
     */
    handTwiceWords: (facts: HostDebtFacts, over: string, ended: "paid" | "called_off" = "paid"): Told => ({
      subject: line(term((terms) => terms.owesYouBackSubject), { amount: over }),
      text: paragraphs(
        about(term((terms) => (ended === "paid" ? terms.twiceSettled : terms.twiceCalledOff)), facts, { amount: over }),
        line(term((terms) => terms.givenBackAtOnce), { amount: over, supportEmail: facts.supportEmail }),
      ),
    }),

    /**
     * To the host, when a refund that had made her share smaller BEFORE she collected fails after all: the part of her
     * share that the refund had taken off was never sent to her. The app does not send it by itself.
     */
    shareRestoredWords: (input: { what: Thing; customerName: string; underpaid: string; supportEmail: string }): Told => ({
      subject: line(term((terms) => terms.owesYouSubject), { amount: input.underpaid }),
      text: paragraphs(about(word((words) => words.refundBeforeCollecting), input), line(term((terms) => terms.neverSent), { amount: input.underpaid, supportEmail: input.supportEmail })),
    }),

    /**
     * To the host, when an earlier refund of the same payment failed after all and a later refund's take-back comes out
     * lower for it: what was written before, and what is owed now (or that nothing is).
     */
    loweredWords(facts: HostDebtFacts, was: string, now: "lower" | "nothing" | "covered"): Told {
      const why = about(word((words) => words.lowered), facts, { was });
      if (now === "nothing") return { subject: line(term((terms) => terms.nothingOwedSubject), { amount: was }), text: paragraphs(why, line(term((terms) => terms.loweredNothing))) };
      // What a person at Connect already took at Stripe covers all that is owed now: nothing more is taken.
      if (now === "covered") return { subject: line(term((terms) => terms.nothingMoreSubject), { amount: was }), text: paragraphs(why, line(term((terms) => terms.loweredCovered))) };
      return {
        subject: line(term((terms) => terms.lessSubject), { owed: firstOwed(facts), was }),
        text: paragraphs(why, facts.byHand ? line(term((terms) => terms.loweredNowByHand), { owed: firstOwed(facts), taken: facts.byHand.taken }) : line(term((terms) => terms.loweredNow), { owed: firstOwed(facts) })),
      };
    },
  };
}
export type HostTakebackWords = ReturnType<typeof hostTakebackWords>;

// ---------------------------------------------------------------------------
// What the founder is told: English, as it always was
// ---------------------------------------------------------------------------

/** To the founder, when the take-back is written down: what the app will do, and that it can be called off until then. */
export function owedWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `A host owes ${facts.amount} back after a lost dispute: ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} is lost, and ${facts.hostName} had already collected their share (${facts.sent}).\n\n` +
      `The app has told the host that ${facts.amount} is owed${facts.part ? ` (the bank took back ${facts.part.disputed} of ${facts.part.of})` : ""}, and ${facts.dueOn ? `from ${facts.dueOn}` : "from 14 days after that notice arrived by email"} it asks Stripe to take that amount back out of the transfer.\n\n` +
      `Nothing is needed from you. The host can object with a button; you are then told, and nothing is taken until you have decided. If the host objects by email instead, press "Hold it: the host objected" on the dispute's page at once: an email alone stops nothing. You can also cancel the take-back on the dispute's page until the app starts it.`,
  };
}

export function takenAtOnceWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `Taken back at once after a lost dispute: ${facts.amount} from ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} was lost before ${facts.hostName} had collected the share. ${facts.hostName} is paid in the host's own name, so the share was in the host's own Stripe account: ` +
      `the app has taken ${facts.amount} back out of it at once, without the notice and the 14 days (those are for money that already went to a host's bank). ${facts.hostName} was told.\n\n` +
      `There is nothing for you to do.`,
  };
}

/** To the founder, when Stripe has refused for 30 days. It keeps being tried. */
export function refusedWords(facts: DebtFacts, lastRefusal: string | null): Told {
  return {
    subject: `A take-back has been refused for 30 days: ${facts.hostName}, ${facts.amount}`,
    text:
      `For 30 days Stripe has refused to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}, after a lost dispute).` +
      (lastRefusal ? ` What Stripe last said: ${lastRefusal}` : "") +
      `\n\nThe app keeps trying once a day. If the money is not to be taken, cancel the take-back on the dispute's page; otherwise this one may need you to settle it with the host.`,
  };
}

/**
 * To the founder: a share was taken back (or the host paid it back herself, `how` "paid"), and then the bank decided
 * the other way. The app does not give it back by itself. `facts.amount` is what she really paid back, whichever way.
 */
export function leftoverWordsForFounder(facts: DebtFacts, how: "taken" | "paid" = "taken"): Told {
  return {
    subject: `To settle by hand: ${facts.amount} ${how === "taken" ? "was taken back from" : "was paid back by"} ${facts.hostName}, and the dispute is now won`,
    text:
      `${how === "taken" ? `The app took ${facts.amount} back from ${facts.hostName}` : `${facts.hostName} paid ${facts.amount} back`} for ${facts.what} after the dispute was lost. The bank has now decided the other way.\n\n` +
      `The app does not give the amount back by itself. This one needs you: send ${facts.amount} to the host in Stripe. The host has been told that a person will do that.`,
  };
}

/** To the founder, at the same moment: the host's own words, and the two things the founder can do. */
export function objectedWordsForFounder(facts: DebtFacts, objection: string): Told {
  return {
    subject: `A host objects to a take-back: ${facts.hostName}, ${facts.amount}`,
    text:
      `${facts.hostName} says that taking ${facts.amount} back for ${facts.what} is wrong. Nothing is taken until you have decided.\n\n` +
      `What the host wrote:\n${objection}\n\n` +
      `On its page (linked below) you can call the take-back off, or answer the host in writing and have it taken after all.`,
  };
}

/**
 * To the founder: the notice (or the answer to an objection) is not confirmed as having reached the host, so the
 * take-back has no due day. It may have failed or bounced, or the sending service may simply never have said that it
 * was delivered; `why` says which. So it never says that the email did not arrive, only that its arrival is not shown.
 */
export function notDeliveredWords(facts: DebtFacts, which: "notice" | "answer", why: string): Told {
  return {
    subject: `A take-back is waiting: its ${which} is not confirmed as delivered to ${facts.hostName}`,
    text:
      `The ${which === "notice" ? "notice about" : "answer to the objection against"} taking ${facts.amount} back from ${facts.hostName} (for ${facts.what}) is not confirmed as delivered by email: ${why}\n\n` +
      `The days before it is taken count from that email arriving, so nothing is taken while this is so. The message is on the host's Messages page in the app. On its page (linked below) you can send it again (after the host has corrected their address, say), or call the take-back off.`,
  };
}

// A take-back that comes from a refund Connect gave after the host had collected (plans/46-part-3-money-owed.md).

/** To the founder, at the same moment. */
export function refundOwedWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `A host owes ${facts.amount} back after your refund: ${facts.hostName}`,
    text:
      `You refunded ${facts.refund!.refunded} for ${facts.what} after ${facts.hostName} had collected their share. The customer was paid from ${APP_NAME}'s money.\n\n` +
      `The app has told the host that ${facts.amount} is owed (their share was ${facts.refund!.shareBefore} and is ${facts.refund!.shareAfter}), and ${facts.dueOn ? `from ${facts.dueOn}` : "from 14 days after that notice arrived by email"} it asks Stripe to take that amount back out of the transfer.\n\n` +
      `Nothing is needed from you. The host can object with a button; you are then told, and nothing is taken until you have decided. If the host objects by email instead, press "Hold it: the host objected" on the take-back's page at once: an email alone stops nothing. You can also call the take-back off there, or record that it was settled outside the app.`,
  };
}

/** To the founder, at the same moment: this one is theirs to settle. */
export function refundWaitingWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `To settle with a host: ${facts.hostName} owes ${facts.amount} after your refund`,
    text:
      `You refunded ${facts.refund!.refunded} for ${facts.what} after ${facts.hostName} had collected their share. The customer was paid from ${APP_NAME}'s money, and the host owes ${facts.amount} (their share was ${facts.refund!.shareBefore} and is ${facts.refund!.shareAfter}).\n\n` +
      `The app does not take this one by itself: it takes money back only where the host had accepted a published Host Agreement before the customer's payment was held, and that cannot be shown for this payment. The host has been told that they owe it and that a person at ${APP_NAME} will write to them.\n\n` +
      `Settle it with the host, and then, on the take-back's page, record what they paid back ("Settled outside the app") or call it off.`,
  };
}

/** To the founder, when Stripe has refused for 30 days. It keeps being tried. */
export function refundRefusedWords(facts: DebtFacts, lastRefusal: string | null): Told {
  return {
    subject: `A take-back has been refused for 30 days: ${facts.hostName}, ${facts.amount}`,
    text:
      `For 30 days Stripe has refused to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}, after your refund).` +
      (lastRefusal ? ` What Stripe last said: ${lastRefusal}` : "") +
      `\n\nThe app keeps trying once a day. If the money is not to be taken, call the take-back off on its page, or settle it with the host and record that there.`,
  };
}

// ---------------------------------------------------------------------------
// A reversal somebody made by hand at Stripe
// ---------------------------------------------------------------------------

/**
 * To the founder: a transfer has a reversal the app did not make, and nobody has said what it was for. The app takes
 * nothing more from that transfer by itself until the founder has said, because the same money could be taken twice.
 */
export function handHeldWordsForFounder(facts: DebtFacts, byHand: string, ended = false): Told {
  return ended
    ? {
        subject: `A reversal was made by hand at Stripe on a transfer whose take-back had ended (${facts.hostName}, ${byHand})`,
        text:
          `${byHand} of the transfer to ${facts.hostName} for ${facts.what} was reversed by hand at Stripe, not by the app. The take-back for that payment had already ended (taken, settled or called off). If the reversal was meant for it, the host has paid twice.\n\n` +
          `On the take-back's page (linked below), say what the reversal was for. If it was for this take-back, the app tells the host that the money is owed back to them, and you send it.`,
      }
    : {
        subject: `A take-back is on hold: a reversal was made by hand at Stripe (${facts.hostName}, ${facts.amount})`,
        text:
          `${byHand} of the transfer to ${facts.hostName} for ${facts.what} was reversed by hand at Stripe, not by the app. The app cannot know what that was for, so it takes nothing more from this transfer by itself: the same money could be taken twice.\n\n` +
          `On the take-back's page (linked below), say for each such reversal whether it paid this take-back or had nothing to do with it. Once every part of it is accounted for, the app takes what is then still owed (${facts.amount} today), by its usual rules.\n\n` +
          `Another time, hold the take-back on its page BEFORE you reverse anything by hand at Stripe: the app and you can otherwise take the same money in the same minute.`,
      };
}

// ---------------------------------------------------------------------------
// A refund that Stripe first confirmed and that then failed after all
// ---------------------------------------------------------------------------

/**
 * To the founder, always, when a refund fails after Stripe had confirmed it: the customer did not get the money, the
 * app has undone its record of the refund, and what became of the host's take-back.
 */
/**
 * For the founder: a refund that Stripe had accepted ("pending") failed before it was ever confirmed. The app never
 * counted it as given, so nothing is undone; but the customer may have been told that it was on its way.
 */
/** For a host paid in her own name: the failed refund had taken this out of her own Stripe account, and it is still missing there. */
const fromOwnAccountWords = (hostName: string, amount: string) =>
  `\n\n${hostName} is paid in their own name. This refund had taken their part out of their own Stripe account, and Stripe did not put it back when the refund failed: the money is in ${APP_NAME}'s Stripe balance. ${amount} is missing in their account. The app does not send it by itself. This one needs you: send ${amount} to the host in Stripe. It is on the list "Owed by hand".`;

/**
 * To the founders, when a refund of a tip, a contribution or a member's time is over and never reached the card: Stripe
 * had taken it and then said it failed, or Stripe refuses it because an earlier refund of the same payment failed.
 * The app has stopped trying (docs/module-record.md, "A refund that can never be paid").
 */
export function refundStoppedWordsForFounder(input: { what: string; customerName: string; hostName: string; refunded: string; reason: string; how: "failed" | "refused"; of: "contribution" | "membership"; fromOwnAccount?: string | null }): Told {
  return {
    subject: `A refund could not be paid: ${input.customerName}, ${input.refunded}`,
    text:
      (input.how === "failed"
        ? `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was taken by Stripe and then failed. What Stripe says: ${input.reason}`
        : `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was refused by Stripe, because an earlier refund of the same payment had failed at the customer's bank. What Stripe says: ${input.reason}`) +
      `\n\n${input.customerName} did not get the money. After a refund has failed, Stripe says to pay the customer another way, so the app has stopped trying. ` +
      (input.of === "membership"
        ? `It still counts as owed to the member, and their page says that ${APP_NAME} will write to them. `
        : `The app never counted this refund as given: the payment and ${input.hostName}'s share are as they were. `) +
      `This one needs you: ask ${input.customerName} how they want the money, and pay it by hand. It is on the list "Owed by hand".` +
      // (plans/127-paid-by-hand.md: closing that line is what tells the membership that the member was paid.)
      (input.of === "membership" ? ` When it is paid, close the line there with "I paid it by hand": the membership then shows it as paid back, and the month can be finished.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}

/**
 * In place of "pay it by hand", in the founders' emails about a failed refund, when Stripe says it failed because the
 * customer disputed the payment at their bank (its reason `charge_for_pending_refund_disputed`; the caller says so
 * with `byDispute`). The dispute then decides who gets the money, and Stripe's guide says not to pay the customer
 * another way as well (docs/module-record.md, "A refund that can never be paid").
 */
const disputeDecidesWords = (customerName: string) =>
  `Stripe says this refund failed because ${customerName} disputed the payment at their bank. The dispute now decides who gets the money. Do not pay ${customerName} another way as well: they could get the money twice.`;

/**
 * For the founders: a refund a host gave out of her earnings, after she was paid for the call (plans/210), first went
 * through at Stripe and then failed. Unlike every other refund that fails late, the app undoes nothing: the refund
 * stands in the books, the guest is still owed it, and the host's earnings stay used for it.
 */
export function earningsRefundCameBackWordsForFounder(input: { what: string; customerName: string; hostName: string; refunded: string; fromEarnings: string | null; reason: string; byDispute?: boolean }): Told {
  return {
    subject: `A refund a host gave from earnings failed after Stripe had confirmed it: ${input.customerName}, ${input.refunded}`,
    text:
      `The refund of ${input.refunded} to ${input.customerName} for ${input.what} first went through at Stripe and then failed. What Stripe says: ${input.reason}\n\n` +
      `The customer did not get the money; it is back in ${APP_NAME}'s Stripe balance. ${input.hostName} gave this refund after being paid for the call` +
      (input.fromEarnings ? `, and ${input.fromEarnings} of their earnings were used for it` : "") +
      `. The app has undone nothing: the refund stands in its record, the customer is still owed ${input.refunded}, and the host's earnings stay used for it. The customer had been told by email that the refund was on its way. ` +
      (input.byDispute ? disputeDecidesWords(input.customerName) : `This one needs you: ask the customer how they want the money and pay it by hand. After a refund has failed, Stripe says to pay the customer another way. It is on the list "Owed by hand".`) +
      (input.fromEarnings ? `\n\nIf it turns out that the customer is not owed the money after all, ${input.fromEarnings} has to go back to ${input.hostName} by hand: the app does not give it back by itself.` : ""),
  };
}

export function refundNeverArrivedWordsForFounder(input: { what: string; customerName: string; refunded: string; reason: string; hostName?: string; fromOwnAccount?: string | null; byDispute?: boolean }): Told {
  return {
    subject: `A refund did not go through: ${input.customerName}, ${input.refunded}`,
    text:
      `The refund of ${input.refunded} to ${input.customerName} for ${input.what} was accepted by Stripe and then failed before it was finished. What Stripe says: ${input.reason}\n\n` +
      `The customer did not get the money. The app never counted this refund as given, so nothing else changed: the payment, the host's share and ${APP_NAME}'s fee are as they were. ` +
      `The customer may have been told by email that the money was on its way back. ` +
      (input.byDispute ? disputeDecidesWords(input.customerName) : `If they should still get it, ask them how they want it and pay it by hand: after a refund has failed, Stripe says to pay the customer another way.`) +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName ?? "The host", input.fromOwnAccount) : ""),
  };
}

export function refundFellAwayWordsForFounder(input: {
  what: string;
  customerName: string;
  hostName: string;
  refunded: string;
  reason: string;
  debt: { amount: string; paidBack: string | null } | null;
  /** The host collected while this refund had made her share smaller: what was therefore never sent to her. */
  underpaid?: string | null;
  /** A later refund's take-back was worked out a little too high because of this one, and was already paid: what was paid too much. */
  excess?: string | null;
  /** A host paid in her own name: what this refund took out of her own Stripe account and Stripe did not put back. */
  fromOwnAccount?: string | null;
  /** Stripe says it failed because of a bank dispute: the founders are not told to pay by hand (`disputeDecidesWords`). */
  byDispute?: boolean;
}): Told {
  return {
    subject: `A refund failed after Stripe had confirmed it: ${input.customerName}, ${input.refunded}`,
    text:
      `The refund of ${input.refunded} to ${input.customerName} for ${input.what} first went through at Stripe and then failed. What Stripe says: ${input.reason}\n\n` +
      `The customer did not get the money; it is back in ${APP_NAME}'s Stripe balance. The app has undone its record of the refund: that payment counts as refunded by ${input.refunded} less, and the host's share and ${APP_NAME}'s fee are as they were before it. The customer had been told by email that the refund was on its way. ` +
      (input.byDispute ? disputeDecidesWords(input.customerName) : `If they should still get the money, ask them how they want it and pay it by hand: after a refund has failed, Stripe says to pay the customer another way.`) +
      (input.debt === null
        ? ""
        : input.debt.paidBack === null
          ? `\n\n${input.hostName} had been told that ${input.debt.amount} is owed back for this refund. That is called off, and nothing was taken. The host has been told.`
          : `\n\n${input.hostName} had already paid ${input.debt.paidBack} back for this refund. The app does not give it back by itself. This one needs you: send ${input.debt.paidBack} to the host in Stripe. The host has been told that a person will do that.`) +
      (input.underpaid ? `\n\n${input.hostName} collected this share while the refund had made it smaller, so ${input.underpaid} of their share was never sent to them. The app does not send it by itself. This one needs you: send ${input.underpaid} to the host in Stripe. The host has been told that a person will do that.` : "") +
      (input.excess ? `\n\nWith this refund gone, a later refund of the same payment takes ${input.excess} less off the host's share than was worked out, and that take-back was already paid: send ${input.excess} more to the host in Stripe.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}

/**
 * What the founder reads after entering an objection that came by email (takeback.ts, holdDebt), on the take-back's
 * page and on the dispute's page alike. `false`: nothing was entered.
 */
/**
 * The money the founder types an amount in, as the forms of a take-back's page name it: "dollars" for US dollars, as
 * they always said, and the money's own name otherwise ("Australian dollars"), so that 12.50 is never read as the
 * wrong money (plans/182, part 10).
 */
export const typedMoneyName = (currency: string): string => (currency.toLowerCase() === "usd" ? "dollars" : moneyNameOf(currency));

export function heldNotice(outcome: "held" | "recorded" | "in_time" | "late" | false): string {
  if (outcome === "held") return "Held. Nothing is taken until you have decided: answer the host, or call the take-back off.";
  if (outcome === "recorded") return 'Written down. Stripe is being asked for this money right now, and nothing is sent to Stripe again. If Stripe did not take it, the take-back is held for your decision. If Stripe did, and her email had arrived before, it goes onto the list "Owed by hand".';
  if (outcome === "in_time") return 'Written down. Her email arrived before the money was taken, so this is now on the list "Owed by hand" (on the page "Money hosts owe back"): look at it, and give the money back by hand if she is right.';
  if (outcome === "late") return "Written down. Her email arrived after the money was taken, so nothing changes.";
  return "An objection cannot be entered here any more: one is on record already, or the take-back was answered, called off or settled.";
}

/**
 * For the founder: an objection was entered while Stripe's answer to a taking was still out, and the answer is that
 * the money was taken, after her email had arrived (plans/45-phone-apps/19b-settling-money.md).
 */
export function objectionInTimeWordsForFounder(facts: DebtFacts): Told {
  return {
    subject: `To look at: ${facts.amount} was taken from ${facts.hostName} after an objection made in time`,
    text:
      `You entered an objection of ${facts.hostName} to the take-back of ${facts.amount} for ${facts.what} while Stripe's answer was still missing. Stripe has answered now: the money was taken, and by Stripe's own time that was after her email had arrived.\n\n` +
      `The app gives nothing back by itself. This one needs you: read her objection, and if she is right, send the money back to the host in Stripe. It stays on the list "Owed by hand", on the page "Money hosts owe back", until you close it there with a note.`,
  };
}

/**
 * To the founder: a reversal made by hand took money for a take-back that had already ended: paid (the host paid
 * twice), or called off (it was taken after Connect had said it would not be). Either way it is owed back to her.
 * The app does not give it back by itself.
 */
export function handTwiceWordsForFounder(facts: DebtFacts, over: string, ended: "paid" | "called_off" = "paid"): Told {
  return {
    subject: ended === "paid" ? `To settle by hand: ${facts.hostName} has paid ${over} twice` : `To settle by hand: ${over} was taken from ${facts.hostName} after the take-back was called off`,
    text:
      `You recorded that a reversal made by hand at Stripe was for a take-back from ${facts.hostName} (for ${facts.what}) that had already ${ended === "paid" ? "been paid" : "been called off"}. So ${over} was taken from the host ${ended === "paid" ? "on top of it" : "although nothing was owed for it any more"}.\n\n` +
      `The app does not give the amount back by itself. This one needs you: send ${over} to the host in Stripe. The host has been told that a person will do that.`,
  };
}

/**
 * To the founder: a take-back is larger than what the app's own record says is left to take out of its transfer
 * (what was sent, less what was taken back, less the parts of reversals made by hand that were accounted for, less
 * what the host paid back outside the app). The app takes nothing for it, and it is the founder's to settle.
 */
export function noRoomWordsForFounder(facts: DebtFacts, room: string): Told {
  return {
    subject: `A take-back is on hold: more is owed than can still be taken (${facts.hostName}, ${facts.amount})`,
    text:
      `The app was about to ask Stripe to take ${facts.amount} back from ${facts.hostName} (for ${facts.what}). By its own record only ${room} can still be taken out of that transfer: what was sent, less what was already taken back, less what you recorded of reversals made by hand, less what the host paid back outside the app.\n\n` +
      `So nothing is taken now. The app looks again on every pass and takes it by itself as soon as it fits (if what is owed becomes less, say), so do not also collect it another way without recording that: on the take-back's page (linked below), record how it was settled, or call it off.`,
  };
}

/**
 * To the founder: Stripe's total of refunds on a charge is not the app's, so the app works out no take-back for that
 * payment until the two agree. Mostly a refund was made at Stripe itself, outside the app.
 */
export function refundTotalsWordsForFounder(input: { what: string; hostName: string; atStripe: string; inApp: string }): Told {
  return {
    subject: `Refunds at Stripe and in the app do not agree: ${input.hostName}`,
    text:
      `For ${input.what}, Stripe shows ${input.atStripe} refunded on the charge, and the app has ${input.inApp}.\n\n` +
      `Mostly that means a refund was made at Stripe itself and not through the app (the app does not know such a refund). It can also be a refund that failed at Stripe after it had gone through, which the app undoes by itself within minutes; then this settles without you.\n\n` +
      `Until the two agree, the app works out no take-back from ${input.hostName} for this payment, neither after a refund nor after a lost bank dispute, and takes nothing for one. If a refund was made at Stripe outside the app, what the host owes for it has to be settled by hand.`,
  };
}

/**
 * To the founder: the bank's figure of a lost dispute is in another money than the charge (plans/182, part 10), so the
 * app works out nothing for it. `bank`: "€60.00"; `charged`: "A$100.00".
 */
export function disputeOtherMoneyWordsForFounder(input: { what: string; hostName: string; bank: string; charged: string }): Told {
  return {
    subject: `A lost dispute is in another currency than its charge: ${input.hostName}`,
    text:
      `For ${input.what}, the bank took back ${input.bank}, and the charge was ${input.charged}. The two are in different currencies.\n\n` +
      `The app cannot hold one against the other, so it works out no take-back from ${input.hostName} for this dispute and takes nothing, now or later. What the host owes for it has to be settled by hand, with Stripe's own figures for this dispute.`,
  };
}

/**
 * To the founder: a refund of a contribution or a tip failed at Stripe after it had been confirmed, and it had no
 * take-back (it was given before the host collected, or in the old way from Connect's own money).
 */
export function contributionRefundFailedWordsForFounder(input: { what: string; customerName: string; hostName: string; refunded: string; reason: string; connectsOwn: boolean; underpaid: string | null; fromOwnAccount?: string | null; byDispute?: boolean }): Told {
  return {
    subject: "A refund failed at Stripe after it was confirmed",
    text:
      `The refund of ${input.refunded} for ${input.what} did not go through after all. Stripe first confirmed it and then reported that it failed (${input.reason}): the customer's bank sent the money back. ${input.customerName} did not get the money.\n\n` +
      `The app has undone its record of it: the payment counts as refunded by that much less, and ${input.connectsOwn ? `${APP_NAME}'s cost for it is off the books` : `${input.hostName}'s share of the payment is whole again`}. ` +
      (input.byDispute
        ? `It is not sent again. ${disputeDecidesWords(input.customerName)}`
        : `It is not sent again: after a refund has failed, Stripe says to pay the customer another way. This one needs you: ask ${input.customerName} how they want the money, and pay it by hand. It is on the list "Owed by hand".`) +
      (input.underpaid ? `\n\n${input.hostName} collected their share while it was smaller: ${input.underpaid} more is theirs now. The app does not send it by itself. Send it to them in Stripe.` : "") +
      (input.fromOwnAccount ? fromOwnAccountWords(input.hostName, input.fromOwnAccount) : ""),
  };
}
