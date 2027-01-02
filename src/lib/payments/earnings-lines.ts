/**
 * "Earnings", said for one reader (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i): the
 * functions that pick and fill the sentences of ./earnings-box-words.ts, for the website's earnings box and for
 * the apps' door alike, so that the two cannot drift apart.
 *
 * Plain functions over the words they are handed, so every sentence is tested, in English and in a made-up
 * language. ./earnings-said.ts hands them the reader's words.
 *
 * Two lines are made of several sentences: what is ready with what it is made of ("Ready to collect: $29.36 (from
 * 2 calls and other earnings)"), and a line of what is not ready ("Call on …, $12.38: ready on …"). Each is
 * written in ONE language: the reader's only when every sentence it can be made of is translated, else English
 * for all of them, so that nobody reads half a line in each. A moment or a country inside a sentence follows that
 * sentence the same way.
 *
 * What the phone apps never name (the area "earnings-web") is handed in by the website only (`web`): no file of
 * the apps' door reads it, and this file imports only its type.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { countryNameSaid } from "@/lib/home/country-names";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LIST_WORDS, listSaid, type ListSentences } from "@/lib/home/list-words";
import { partsOf, say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { sentencesOf } from "@/lib/home/translated";
import { EARNINGS_BOX_WORDS, EARNINGS_TERMS, type EarningsBoxWords, type EarningsTerms } from "./earnings-box-words";
import type { EarningsWebWords } from "./earnings-web-words";
import { feeRuleLinesSaid, type FeeWordsView } from "./fee-parts";
import { FEE_TERMS, type FeeSentences } from "./fee-terms";
import { OWN_ACCOUNT_SEND_AFTER_DAYS } from "./pay-way";

/** A collection as it stands, in the amounts its sentences need of it. */
export type CollectionFacts = {
  sentCents: number;
  feeCents: number;
  checkingCents: number;
  checkingFeeCents: number;
  unanswered: number;
  refusedCents: number;
  /** Who started it. Only "helper" (the site itself, after 90 days without a sign of life from her) changes a sentence. */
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
  /**
   * For such a collection: its shares are counted in the money her bank was paid in (plans/182, part 9). Then no
   * amount is said a second time in another money.
   */
  oneMoney?: boolean;
};

/** The words of one reader, each object beside its English one. */
export type EarningsWords = {
  box: EarningsBoxWords;
  terms: EarningsTerms;
  /** The area "lists": the four sentences a list is joined with. */
  lists: ListSentences;
  listsEnglish: ListSentences;
  /** The area "fee-terms": the fee's own sentences, which close the rules (./fee-terms.ts). */
  fee: FeeSentences;
  /** Only on the website: the area "earnings-web", in the reader's language and in English. */
  web?: { said: EarningsWebWords; english: EarningsWebWords };
};

type Pair = readonly [said: string, english: string];

/** Every sentence of an object beside the same entry of the English object. */
function pairsOf(said: unknown, english: unknown): Pair[] {
  const theirs = new Map(sentencesOf(said).map((one) => [one.name, one.english]));
  return sentencesOf(english).map((one): Pair => [theirs.get(one.name) ?? one.english, one.english]);
}

/**
 * Sentences that make one line together: the language the line is written in, and whether her own words are
 * read for it. (All of them waiting: her own words are the English ones already, and stay, so that a marked test
 * server shows its marks.)
 */
function together(pairs: readonly Pair[], language: Language): { written: Language; hers: boolean } {
  const each = pairs.map(([said, english]) => sentenceLanguage(said, english, language));
  const written = each.every((one) => one === language) ? language : ENGLISH;
  return { written, hers: written === language || each.every((one) => one === ENGLISH) };
}

/**
 * A sentence with places for other sentences in it ("<what></what>, $12.38: <why></why>"), with each place
 * filled by the parts handed for it. A mark nobody handed parts for is shown as its plain words.
 */
export function withSlots<Part>(sentence: string, slots: Readonly<Record<string, readonly Part[]>>): Array<string | Part> {
  return partsOf(sentence).flatMap((part): Array<string | Part> => {
    if (typeof part === "string") return part === "" ? [] : [part];
    if (Object.hasOwn(slots, part.mark)) return [...slots[part.mark]];
    return part.text === "" ? [] : [part.text];
  });
}

/** The sentence beside the button for a host with earnings in more than one place; the country is written in the sentence's own language. */
export function onePlaceSaid(terms: EarningsTerms, ownAccountIn: { code: string; name: string } | null, language: Language): string {
  if (!ownAccountIn) return say(terms.onePlaceHeld, { app: APP_NAME }, language);
  const written = sentenceLanguage(terms.onePlaceOwnAccount, EARNINGS_TERMS.onePlaceOwnAccount, language);
  return say(terms.onePlaceOwnAccount, { country: countryNameSaid(ownAccountIn.code, ownAccountIn.name, written) }, language);
}

export function earningsLines(words: EarningsWords, language: Language) {
  const { box, terms, web } = words;

  // What is ready, with what it is made of: one line, one language.
  const readyIn = together(
    [[box.readyFrom, EARNINGS_BOX_WORDS.readyFrom], ...pairsOf(box.from, EARNINGS_BOX_WORDS.from), ...pairsOf(words.lists, words.listsEnglish), ...(web ? pairsOf(web.said.from, web.english.from) : [])],
    language,
  );
  const readyBox = readyIn.hers ? box : EARNINGS_BOX_WORDS;
  const readyLists = readyIn.hers ? words.lists : words.listsEnglish;
  const readyWeb = web ? (readyIn.hers ? web.said : web.english) : null;

  // A line of what is not ready: its frame, the name of what the money is for, and the reason. One line, one language.
  const lineNames = (from: EarningsBoxWords) => ({ call: from.call, callAdded: from.callAdded, expired: from.expired, expiredTo: from.expiredTo, month: from.month, monthTo: from.monthTo, other: from.other });
  const webNames = (from: EarningsWebWords) => ({ tip: from.tip, tipOn: from.tipOn, contribution: from.contribution, contributionTaken: from.contributionTaken, contributionTo: from.contributionTo, contributionToTaken: from.contributionToTaken });
  const lineIn = together(
    [[box.line, EARNINGS_BOX_WORDS.line], ...pairsOf(lineNames(box), lineNames(EARNINGS_BOX_WORDS)), ...pairsOf(terms.reasons, EARNINGS_TERMS.reasons), ...(web ? pairsOf(webNames(web.said), webNames(web.english)) : [])],
    language,
  );
  const lineBox = lineIn.hers ? box : EARNINGS_BOX_WORDS;
  const lineTerms = lineIn.hers ? terms : EARNINGS_TERMS;
  const lineWeb = web ? (lineIn.hers ? web.said : web.english) : null;

  return {
    language,
    box,
    terms,

    /** What the ready amount is made of, each piece as it stands after "from". The last two only on the website. */
    from: {
      calls: (calls: number): string => say(readyBox.from.calls, { calls }, readyIn.written),
      expired: readyBox.from.expired as string,
      months: readyBox.from.months as string,
      other: readyBox.from.other as string,
      tips: (tips: number): string => (readyWeb ? say(readyWeb.from.tips, { tips }, readyIn.written) : ""),
      contributions: (contributions: number): string => (readyWeb ? say(readyWeb.from.contributions, { contributions }, readyIn.written) : ""),
    },
    /** "Ready to collect: $29.36 (from 2 calls and other earnings)", the first part stressed. `things`: pieces of `from`; none, and nothing follows the amount. */
    ready(amount: string, things: readonly string[]): SentencePart[] {
      if (things.length === 0) return sentenceParts(box.ready, { amount }, {}, language);
      return sentenceParts(readyBox.readyFrom, { amount, things: listSaid(readyLists, things, readyIn.written) }, {}, readyIn.written);
    },

    /** "Not ready yet: $31.16", stressed; with the number of payments, the website's "(from 3 payments; the reason is beside each)" follows. */
    waiting: (amount: string, payments?: number): SentencePart[] => (payments === undefined ? sentenceParts(box.waiting, { amount }, {}, language) : sentenceParts(box.waitingFrom, { amount, payments }, {}, language)),

    /** One line of what is not ready yet. */
    line: {
      /** The language a moment written into the line is written in. */
      written: lineIn.written,
      /** The line with its two places, "<what></what>, $12.38: <why></why>". */
      frame: (amount: string): string => say(lineBox.line, { amount }, lineIn.written),
      /** The line whole, for one that has no moment and no link in it: "Other earnings, $18.78: not ready yet". */
      plain: (what: string, amount: string, why: string): string => withSlots(say(lineBox.line, { amount }, lineIn.written), { what: [what], why: [why] }).join(""),
      names: lineNames(lineBox),
      /** Only on the website: the name of a tip's line and of a contribution's, each with its blanks still open. */
      webNames: lineWeb ? webNames(lineWeb) : null,
      reasons: { ...lineTerms.reasons, heldByApp: say(lineTerms.reasons.heldByApp, { app: APP_NAME }, lineIn.written) },
    },

    /** Beside the button: what a press sends, each amount written out ("$29.36"). */
    collect: (facts: { charge: string; sent: string; abroad: boolean }): string => say(facts.abroad ? terms.collectAbroad : terms.collect, { sent: facts.sent, charge: facts.charge }, language),
    /** The same for a host who is paid in the host's own name: "$56.16 (A$84.93)", "$0.25", "A$0.38", "A$84.55". */
    collectOwnAccount: (facts: { ready: string; charge: string; chargeOwn: string; paidOwn: string }): string => say(terms.collectOwnAccount, facts, language),
    /** The same for a host whose payments are in her own money: every amount exact, and written once ("A$76.78", "A$0.45", "A$76.33"). */
    collectOwnMoney: (facts: { ready: string; charge: string; paid: string; kept?: string | null }): string =>
      [say(terms.collectOwnMoney, { ready: facts.ready, charge: facts.charge, paid: facts.paid }, language), ...(facts.kept ? [say(terms.collectOwnMoneyKept, { kept: facts.kept }, language)] : [])].join(" "),
    /** Why nothing can be collected from so little: the 25 cents are named for US dollars only. */
    tooLittle: (currency: string): string => (currency === "usd" ? terms.tooLittle : terms.tooLittleForCharge),
    /** `ownAccountIn`: the country of her own Stripe account this collection pays from, or null when it sends what the site holds for her. */
    onePlace: (ownAccountIn: { code: string; name: string } | null): string => onePlaceSaid(terms, ownAccountIn, language),

    /**
     * What her last collection really did, after "My last collection, on [time]:". Whole sentences, one after the
     * other. `money` writes cents out ("$29.11").
     */
    last(last: CollectionFacts, money: (cents: number) => string): string {
      const L = terms.last;
      const one = (sentence: string, values: Record<string, string>) => say(sentence, values, language);
      const charge = last.feeCents > 0 ? money(last.feeCents) : null;
      const settled = last.checkingCents === 0 && last.checkingFeeCents === 0 && last.unanswered === 0;
      const said: string[] = [];
      if (last.paidOwn && (last.sentCents > 0 || last.feeCents > 0)) {
        // Paid from her own Stripe account: what her bank gets, in her own money, and the same in dollars.
        // With a part kept back for a take-back, the dollars are those of both parts together. They are said only
        // once every share of the collection has its answer: before that the dollars are not all counted yet.
        if (last.cameBack && !last.nothingToBank) {
          said.push(one(L.cameBack, { amount: last.paidOwn }));
          if (last.keptOwn) said.push(one(L.furtherKept, { kept: last.keptOwn }));
        } else if (last.keptOwn && last.nothingToBank) {
          said.push(charge ? one(L.nothingToBankAfterCharge, { kept: last.keptOwn, charge }) : one(L.nothingToBank, { kept: last.keptOwn }));
          if (settled && !last.oneMoney) said.push(one(L.thatIs, { amount: money(last.sentCents) }));
        } else if (last.keptOwn) {
          said.push(charge ? one(L.paidOwnPartAfterCharge, { paid: last.paidOwn, charge }) : one(L.paidOwnPart, { paid: last.paidOwn }));
          said.push(one(L.furtherKept, { kept: last.keptOwn }));
          if (settled && !last.oneMoney) said.push(one(L.together, { amount: money(last.sentCents) }));
        } else if (last.oneMoney) {
          // Her payments are in the money her bank was paid in: the amount is said once.
          said.push(charge ? one(L.paidOwnPartAfterCharge, { paid: last.paidOwn, charge }) : one(L.paidOwnPart, { paid: last.paidOwn }));
        } else {
          said.push(charge ? one(L.paidOwnAfterCharge, { paid: last.paidOwn, sent: money(last.sentCents), charge }) : one(L.paidOwn, { paid: last.paidOwn, sent: money(last.sentCents) }));
        }
      } else if (last.sentCents > 0 || last.feeCents > 0) {
        said.push(charge ? one(L.sentAfterCharge, { sent: money(last.sentCents), charge }) : one(L.sent, { sent: money(last.sentCents) }));
      } else {
        said.push(last.unanswered > 0 ? L.nothingConfirmed : L.nothingSent);
      }
      // A collection the site started needs no "do not press again": she did not press.
      if (last.checkingCents > 0) said.push(one(last.startedAs === "helper" ? L.checking : L.checkingNoPress, { amount: money(last.checkingCents) }));
      // A share that only carries the charge: nothing of it is "being checked" in cents, and the charge is not known yet.
      if (last.checkingCents === 0 && last.checkingFeeCents > 0) said.push(one(L.chargeChecking, { amount: money(last.checkingFeeCents) }));
      // What is hers to collect now is in the lists above it: a refund or a dispute can have changed a share since.
      if (last.refusedCents > 0) said.push(one(L.notSent, { amount: money(last.refusedCents) }));
      return said.join(" ");
    },
    /** Beside a collection the site started for her by itself: after 90 days without a sign of life (plans/79), or once money had waited in her own Stripe account (plans/78). */
    startedByApp: (ownAccount: boolean): string => (ownAccount ? say(terms.last.startedByAppOwnAccount, { app: APP_NAME, days: OWN_ACCOUNT_SEND_AFTER_DAYS }, language) : say(terms.last.startedByApp, { app: APP_NAME }, language)),

    /**
     * The rules as short lines, one sentence each: when her money is ready, then
     * the fee. A host with a view of her own (plans/78, piece 2a) is paid in her own name, and reads when her
     * money is ready that way. The fee's own sentences are those of her country, one a line, as the area
     * "fee-terms" has them for this reader (./fee-parts.ts).
     */
    rules(view?: FeeWordsView): string[] {
      const { rules } = terms;
      const head = view ? [rules.readyOwnAccount, rules.stripeDays, rules.memberMonth] : [rules.ready];
      return [...head, ...feeRuleLinesSaid(words.fee, view, language)];
    },
    /**
     * What follows the rules about her own money: nothing for a host in the United States, one paragraph for the
     * 33 countries of plan 27 abroad, another for a host who is paid in the host's own name.
     *
     * `shown` (plans/182, part 14): the money of each share on the screen. Each paragraph names one money: US
     * dollars, or, for a price in her own money, that money. A host who moved, or who changed the money of her
     * price, has shares in the other money for a while. Above those the paragraph would be untrue, and no sentence is
     * true for the two together, so none is said. With no share on the screen it is said as before.
     */
    rulesAbroad: (abroad: boolean, ownAccount: boolean, /** Her price is in her own money (plans/182): nothing is exchanged. */ ownMoney = false, shown: readonly string[] = []): string | null => {
      const paragraph = ownAccount ? (ownMoney ? terms.rulesOwnMoney : terms.rulesOwnAccount) : abroad ? terms.rulesAbroad : null;
      const saysDollars = !(ownAccount && ownMoney);
      return shown.every((money) => inDollars(money) === saysDollars) ? paragraph : null;
    },
    /**
     * Under the box, by the place a press takes: how her bank is paid. Nothing for a host in the United States
     * (the website says nothing there; in the apps the line stands with the rules).
     *
     * `shown` (plans/182, part 14): the money of each amount in the box. "The amounts here are in US dollars" is
     * said only while they all are; over an amount in another money nothing is said in its place.
     *
     * `first` (plans/209, part A): the first payment to her payout account is not 14 days old yet, so the sentence
     * names the 7 to 14 days of a very first payment (`firstPaymentStill`, ./collect.ts).
     */
    after: (abroad: boolean, ownAccount: boolean, shown: readonly string[] = [], first = true): string | null => {
      const two = ownAccount ? terms.afterOwnAccount : abroad && shown.every(inDollars) ? terms.afterAbroad : null;
      return two === null ? null : first ? two.first : two.later;
    },
    /** The same for a host in the United States, where the line stands with the rules. */
    afterHome: (first: boolean): string => (first ? terms.afterHome.first : terms.afterHome.later),

    /** What a refused press answers: the refusal's own sentence, and that nothing was sent. */
    refused: (refusal: string): string => say(terms.refused, { refusal }, language),
  };
}
export type EarningsSaid = ReturnType<typeof earningsLines>;

/** Whether a money is US dollars, however its code is written. */
const inDollars = (money: string): boolean => money.toLowerCase() === "usd";

/**
 * The moneys on a host's earnings screen, for the sentences that name one (plans/182, part 14): of each share she
 * has not collected yet and, where the box is meant, of her last collection, which is written there too. The
 * website and the apps' door both ask this, so they cannot decide differently.
 */
export const moneysShown = (earnings: readonly { payment: { currency: string } }[], last?: { currency: string } | null): string[] => [...earnings.map((one) => one.payment.currency), ...(last ? [last.currency] : [])];

/** English, read from the code alone: for a check that hands no language, and for the forms the check scripts ask for. */
export const EARNINGS_IN_ENGLISH: EarningsSaid = earningsLines({ box: EARNINGS_BOX_WORDS, terms: EARNINGS_TERMS, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee: FEE_TERMS }, ENGLISH);
