/**
 * The sentences of a refund after a call (plans/45-phone-apps/10b-refunds.md): the customer's way
 * to ask, where a request stands, the host's answer, the call's connection record, and the form
 * with which a host gives money back. One set for the website's results page and for the phone
 * app, which is sent them. Plain words and plain logic: nothing here reads anything.
 *
 * The sentences themselves stand in three areas (plans/171-the-app-in-your-language/04-everything-else.md, piece
 * 4f): "refund" and "refund-terms" (src/lib/home/refund-words.ts) and "refund-refusals"
 * (src/lib/refunds/refusal-words.ts). The functions here pick and fill them, each whole.
 *
 * A sentence that names an exact moment is given in parts: the website writes a moment in the
 * browser's time zone, the phone in its own.
 *
 * The host answers a request with the same three choices before and after the money is taken
 * ("Full refund", "Partial refund", "No refund": the founder, 24 December 2026), in one box. What
 * they do differs: before, they decide what is charged; after, what is given back of a payment.
 *
 * Not here: the founder's own lines (answering in a host's place, closing a request). Those are
 * on the website only.
 */
import type { Payment } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { formatDuration } from "@/lib/format";
import { aloneSaid, insideSaid, sentenceLanguage, type Inside } from "@/lib/home/day-names";
import type { Language } from "@/lib/home/languages";
import { moneyNameIn } from "@/lib/home/money";
import { say, type BlanksOf, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { formatMoney } from "@/lib/payments/access";
import { partialMostCents, partialTooMuch } from "@/lib/refunds/rules";
import { ENGLISH_REFUND, type RefundSaid } from "@/lib/refunds/said";
import { autoFacts, autoNotice, readAutoAnswer } from "@/lib/quality-member/words";
import { shownGrades, type GradeTimes, type PersonQuality, type QualitySummary } from "@/lib/quality/summary";
import { paidCents } from "./results-words";
import { APP_NAME } from "@/lib/home/app-name";

/** The two people of the call by name. A name that is missing is its stand-in ("the host", "the customer"), in the reader's words and in English: each sentence takes the one of its own language. */
export type Names = { host: Inside; customer: Inside };
type Role = "host" | "customer" | "admin";
type AnswerChoice = "full" | "less" | "nothing";

/** Says a label, or the stand-in for a missing name, as the sentence it is put into has it (`insideSaid`). */
type Put = (thing: Inside) => string;

/**
 * One sentence of the reader's words with its blanks filled. `values` is handed `put` for what stands INSIDE the
 * sentence and is itself a sentence of the words (a charge's label, "the customer" for a missing name): it is said
 * in the reader's words once THIS sentence is translated, and in English while it waits, so that a label that is
 * translated never enters a sentence that still waits ("Das Gespräch selbst: no refund").
 */
function saidWith<T extends string>(said: RefundSaid, pick: (words: RefundSaid) => T, values: (put: Put) => BlanksOf<T>): string {
  const sentence = pick(said);
  const english = pick(ENGLISH_REFUND);
  return say(sentence, values((thing) => insideSaid(thing, sentence, english, said.language)), said.language);
}

/** The same for a sentence handed over in parts, with its moments. */
function partsWith(said: RefundSaid, pick: (words: RefundSaid) => string, values: (put: Put) => Values, moments: Readonly<Record<string, string>>): Part[] {
  const sentence = pick(said);
  const english = pick(ENGLISH_REFUND);
  return sentenceParts(sentence, values((thing) => insideSaid(thing, sentence, english, said.language)), moments, said.language);
}

/**
 * Every function below takes `said`: the words of a refund in the reader's language (./refund-said.ts reads them
 * for the server). Handed none, it says English: for unit tests and logs.
 *
 * Every amount is written in the money of its payment (plans/182, part 10), which is handed in as `currency`.
 * Without one it is US dollars, and every sentence is to the letter what it was.
 */

/** It cannot be told what became of a step on a request. The phone app reads the request again; the website's page is loaded again. */
export const notConfirmed = (app: boolean, said: RefundSaid = ENGLISH_REFUND): string => (app ? said.refund.notConfirmedApp : said.refund.notConfirmedPage);

/** In the place of words a person at the app typed, which are not sent to the phone apps. */
export const reasonElsewhere = (said: RefundSaid = ENGLISH_REFUND): string => say(said.refund.reasonElsewhere, { app: APP_NAME }, said.language);

/** One charge's answer, as it is read back, in the words she chose it with (the founder, 24 December 2026: "Full refund", "Partial refund", "No refund"). `charge`: its place on a call with more than one. */
export function answerLine(choice: string, maxCents: number | null, charge: number | null = null, said: RefundSaid = ENGLISH_REFUND, currency?: string): string {
  const { refund, language } = said;
  const amount = formatMoney(maxCents ?? 0, currency);
  if (charge === null) return choice === "nothing" ? refund.lineFull : choice === "less" ? say(refund.linePartial, { amount }, language) : refund.lineNone;
  return choice === "nothing" ? say(refund.chargeFull, { n: charge }, language) : choice === "less" ? say(refund.chargePartial, { n: charge, amount }, language) : say(refund.chargeNone, { n: charge }, language);
}

/**
 * The phone app asks once more before an answer about money is sent, with the amount, because none of them can be
 * taken back. Before the money is taken the question is about what to charge; after, about what to give back.
 *
 * One charge of the answer about to be sent: which charge, and what was chosen for it (for "in full", what the record gives now).
 * `label`: what the charge is for, said in the language of the sentence it is put into.
 */
export function sureAnswerLine(label: Inside, choice: AnswerChoice, maxCents: number | null, recordCents: number | null, said: RefundSaid = ENGLISH_REFUND, currency?: string): string {
  if (choice === "full") return recordCents !== null ? saidWith(said, (w) => w.terms.sureNoneCharged, (put) => ({ label: put(label), amount: formatMoney(recordCents, currency) })) : saidWith(said, (w) => w.terms.sureNone, (put) => ({ label: put(label) }));
  if (choice === "nothing") return saidWith(said, (w) => w.terms.sureFull, (put) => ({ label: put(label) }));
  return recordCents !== null && maxCents !== null && recordCents > maxCents
    ? saidWith(said, (w) => w.terms.surePartialOf, (put) => ({ label: put(label), refund: formatMoney(recordCents - maxCents, currency), charged: formatMoney(maxCents, currency) }))
    : saidWith(said, (w) => w.terms.surePartialMost, (put) => ({ label: put(label), amount: formatMoney(maxCents ?? 0, currency) }));
}

/** One payment of the answer about to be sent AFTER the money was taken: what is given back of it. */
export function sureAfterLine(label: Inside, choice: AnswerChoice, cents: number, said: RefundSaid = ENGLISH_REFUND, currency?: string): string {
  return choice === "full" ? saidWith(said, (w) => w.terms.afterNone, (put) => ({ label: put(label) })) : saidWith(said, (w) => (choice === "less" ? w.terms.afterPartial : w.terms.afterFull), (put) => ({ label: put(label), amount: formatMoney(cents, currency) }));
}

/** The question before "no refund", after the money was taken. */
export const sureDecline = (customer: Inside, said: RefundSaid = ENGLISH_REFUND): string => saidWith(said, (w) => w.terms.sureDecline, (put) => ({ customer: put(customer) }));

/** The button that gives back: time to a member, money to a customer who paid by card. */
export const giveBackButton = (member: boolean, said: RefundSaid = ENGLISH_REFUND): string => (member ? said.refund.giveBack : said.refund.refund);
export const sureGiveBackTitle = (member: boolean, said: RefundSaid = ENGLISH_REFUND): string => (member ? said.terms.sureGiveBackTitle : said.terms.sureRefundTitle);
export const sureGiveBack = (cents: number, member: boolean, said: RefundSaid = ENGLISH_REFUND, currency?: string): string =>
  member ? say(said.terms.sureGiveBack, { amount: formatMoney(cents, currency) }, said.language) : say(said.terms.sureRefund, { amount: formatMoney(cents, currency) }, said.language);

/**
 * The words of a field an amount is typed into say whose dollars they are (plans/182, part 10): Australian dollars
 * for a payment in them, and for every other the words as they always were.
 */
const typedIn = (refund: RefundSaid["refund"], currency: string | undefined, language: string) => {
  const upTo = (sentence: string) => (amount: string) => say(sentence, { amount }, language);
  if (currency === "aud") return { partialField: refund.partialFieldAud, dollars: refund.dollarsAud, giveBackLabel: upTo(refund.giveBackLabelAud), refundLabel: upTo(refund.refundLabelAud) };
  if (!currency || currency === "usd") return { partialField: refund.partialField, dollars: refund.dollars, giveBackLabel: upTo(refund.giveBackLabel), refundLabel: upTo(refund.refundLabel) };
  // Any other money of a host's country (plans/189) is named inside the sentence: "Partial refund, in euros".
  // In the language of the sentence it stands in: English while that sentence still waits in English, so that none is
  // half one language and half another ("Partial refund, in couronnes suédoises"). The name that stands alone is the reader's.
  const inside = (key: "partialFieldOwn" | "giveBackLabelOwn" | "refundLabelOwn", amount?: string) => {
    const spoken = sentenceLanguage(refund[key], ENGLISH_REFUND.refund[key], language as Language);
    return say(refund[key], { money: moneyNameIn(currency, spoken), ...(amount === undefined ? {} : { amount }) } as never, spoken);
  };
  const alone = moneyNameIn(currency, language);
  return {
    partialField: inside("partialFieldOwn"),
    dollars: alone.charAt(0).toUpperCase() + alone.slice(1),
    giveBackLabel: (amount: string) => inside("giveBackLabelOwn", amount),
    refundLabel: (amount: string) => inside("refundLabelOwn", amount),
  };
};

/**
 * What a charge is for: "The call itself", or the minutes that were added during it. It only ever stands inside a
 * sentence (a legend, a question asked once more), so whoever puts it there hands it over in the reader's words and
 * in English (`Inside`): `{ said: chargeLabel(minutes, said), english: chargeLabel(minutes) }`.
 */
export const chargeLabel = (addedMinutes: number | null, said: RefundSaid = ENGLISH_REFUND): string => (addedMinutes === null ? said.refund.chargeCall : say(said.refund.chargeAdded, { minutes: addedMinutes }, said.language));

/** A refund's line on a receipt with the message that went with it. The phone app is sent only the lines that have a message, and never words a person at Connect typed. */
export function refundLineWords(line: string, refund: { reason: string | null; decidedAs: string }, app = false, said: RefundSaid = ENGLISH_REFUND): string {
  if (!refund.reason) return line;
  return app && refund.decidedAs === "admin" ? say(said.refund.lineThen, { line, then: reasonElsewhere(said) }, said.language) : say(said.refund.lineMessage, { line, message: refund.reason }, said.language);
}

// ---------------------------------------------------------------------------
// The call's connection record
// ---------------------------------------------------------------------------

export type RecordWords = {
  title: string;
  /** What the record is and is not, in short lines: behind the small "i" beside the title. */
  about: { label: string; lines: string[] };
  /** Said when there is no report of the call at all: then there are no rows. */
  unknown: string | null;
  /** Said over the table when it is not the trusted record: the rows are what each person's own device reported. */
  source: string | null;
  gradesTitle: string;
  columns: string[];
  /** One row for each person, the host first, by name ("Maya"): about how long at each grade, one cell for each column. Empty when there is no report. */
  rows: Array<{ label: string; cells: string[] }>;
  /** When each person was connected and why each connection ended, the person's name first; one line for a person with no connection. */
  connections: Part[][];
};

const gradeCells = (times: GradeTimes) => [times.excellent, times.good, times.poor, times.lost, times.unknown].map((seconds) => (seconds > 0 ? formatDuration(seconds) : "—"));

/**
 * A call's connection record (plans/173-call-connection-trusted-record.md): one row for each person, and when
 * each was connected. The rows are the trusted record: what the video service told the hidden member
 * (plans/77), the one the app itself decides by. Only where the hidden member saved nothing for the call are
 * they what each person's own device reported, and then the box says so: a person can make their own device
 * report anything. What the record is and is not stands behind its "i" (the founder, 23 December 2026:
 * "remove or tuck away").
 */
export function recordWords(summary: QualitySummary, names: Names, said: RefundSaid = ENGLISH_REFUND): RecordWords {
  const grades = shownGrades(summary);
  const { record } = said.refund;
  const connected = (name: Inside, quality: PersonQuality): Part[][] =>
    quality.connections.length === 0
      ? [[saidWith(said, (w) => w.refund.record.noConnection, (put) => ({ name: put(name) }))]]
      : quality.connections.map((c) => [
          ...(c.until ? partsWith(said, (w) => w.refund.record.connectedUntil, (put) => ({ name: put(name) }), { from: c.from, until: c.until }) : partsWith(said, (w) => w.refund.record.connectedOpen, (put) => ({ name: put(name) }), { from: c.from })),
          // Why it ended: a sentence of its own, after the one above.
          ...(c.ended ? [` ${record.ended[c.ended]}`] : []),
        ]);
  return {
    title: record.title,
    about: {
      label: record.aboutLabel,
      lines: [
        grades?.from === "devices" ? record.aboutDevices : record.aboutService,
        record.aboutMissing,
        // (The founder, 24 December 2026, in place of "Nothing here shows whose fault a problem was, or what was said or seen on the call." The words are the Privacy Policy's own: "cannot see or hear calls".)
        record.aboutOnly,
      ],
    },
    unknown: grades ? null : record.unknown,
    source: grades?.from === "devices" ? record.sourceDevices : null,
    gradesTitle: record.gradesTitle,
    columns: [record.excellent, record.good, record.poor, record.lost, record.notKnown],
    rows: grades
      ? [
          // (The names alone, the founder, 24 December 2026: no "(host)" and "(customer)" beside them. The host's row is the first.)
          // (Drawn alone, so a stand-in for a missing name is the reader's.)
          { label: aloneSaid(names.host), cells: gradeCells(grades.host) },
          { label: aloneSaid(names.customer), cells: gradeCells(grades.customer) },
        ]
      : [],
    connections: [...connected(names.host, summary.host), ...connected(names.customer, summary.customer)],
  };
}

// ---------------------------------------------------------------------------
// Asking
// ---------------------------------------------------------------------------

export type AskWords = {
  title: string;
  intro: Part[];
  /** The two reasons to choose from, each with the label of its box for a sentence or two. */
  reasons: Array<{ reason: "connection" | "other"; label: string; noteLabel: string }>;
  send: string;
  no: string;
};

/**
 * The customer's way to ask, while they still can: until when, who decides, and the two reasons.
 * `appMayAnswer`: the hidden member's switch is "on" (plans/77), so "the host decides" alone would not be true.
 */
export function askWords(names: Names, until: Date, appMayAnswer = false, said: RefundSaid = ENGLISH_REFUND): AskWords {
  const { refund } = said;
  return {
    title: refund.ask,
    // (The founder's sentence about the app's own answer, 24 December 2026. Before: "the app checks "Call connection": if it clearly shows ... you can get a refund without Maya's approval.")
    intro: partsWith(said, (w) => (appMayAnswer ? w.terms.askIntroAuto : w.terms.askIntro), (put) => ({ host: put(names.host) }), { until: until.toISOString() }),
    reasons: [
      { reason: "connection", label: refund.reasonConnection, noteLabel: refund.noteOptional },
      { reason: "other", label: refund.reasonOther, noteLabel: refund.noteNeeded },
    ],
    send: refund.ask,
    no: refund.askNo,
  };
}

// ---------------------------------------------------------------------------
// A request, and the host's answer
// ---------------------------------------------------------------------------

export type RequestInput = {
  role: Role;
  names: Names;
  request: { status: string; reason: string; note: string; askedAt: Date; decidedAt: Date | null; decidedAs: string | null; message: string | null; /** Only on a request the app answered by itself: what it decided by. */ autoRecord?: string | null };
  /** The answers given before the money was taken, one for each charge. `currency`: the money of the charge's payment (plans/182); US dollars when it is not said. */
  answers: Array<{ choice: string; maxCents: number | null; currency?: string }>;
  /** Answered, declined or closed, or a refund started after the request went through. */
  answered: boolean;
  nothingAtStake: boolean;
  beingDecided: boolean;
  /** With charges an answer can still change: until when an answer costs nothing. */
  answerBy: Date | null;
  /**
   * AFTER the money was taken, for the call's host: each payment she can still give back of, with what is paid of it.
   * `member`: paid from a membership, so what goes back is the member's time. `currency`: the money of the payment;
   * US dollars when it is not said.
   */
  afterCharges?: Array<{ paymentId: string; label: Inside; paidCents: number; member: boolean; currency?: string }>;
  /** Answered by a refund: nothing of the call stays paid, and nothing can still be taken. */
  givenBackAll?: boolean;
  /** For each charge an answer can still change: its label (in the reader's words and in English: each sentence it is put into takes the one of its own language) and what the record gives now. */
  charges: Array<{ paymentId: string; label: Inside; recordCents: number | null; /** The price of this charge: what it comes to in full while the record is not final. */ bookedCents: number; /** The money of the payment (plans/182); US dollars when it is not said. */ currency?: string }>;
  /** When the call began: the request is named by its call ("for the Dec 24, 10:45 AM call"). */
  callAt: Date;
  /** The call was booked with a membership: its money is membership time set aside in the member's month, never a hold on a card. */
  fromMembership: boolean;
  /** That month's payment is disputed at the member's bank: nothing of it moves until the bank has decided, so nothing is promised here. */
  monthFrozen: boolean;
  /** This person decides: the call's host (or, on the website, the founder in her place). */
  deciding: boolean;
  /** For the phone app: words a person at Connect typed are not sent, and the form to give back is not inside a payment's own box. */
  app?: boolean;
  /** Where a person writes to have somebody at Connect look at a decision the app took by itself. */
  writeTo?: string;
  /** The words of a refund in the reader's language; English without. */
  said?: RefundSaid;
};

export type RequestWords = {
  title: string;
  /** Who asked, when, and the reason they chose. */
  asked: Part[];
  /** What the customer wrote, in quotation marks. */
  note: string | null;
  /** The answer, once there is one: who answered when, what for each charge, and where the amounts are. */
  decided: { head: Part[]; lines: string[]; small: string | null } | null;
  /** The message that came with the answer. */
  message: string | null;
  /** Where an unanswered request stands: answered by a refund, nothing to refund, being decided, or waiting (said to the customer). */
  standing: { words: Part[]; strong: boolean } | null;
  /**
   * BEFORE the money is taken, for whoever decides: what to charge for each charge that is still open.
   * `intro` says until when an answer costs nothing.
   */
  answer: {
    intro: Part[];
    /**
     * `nothing`, `less`, `full`: "Full refund", "Partial refund:", "No refund", shown in that order. For a partial
     * refund she types how much goes back; `lessMostCents` is the most that can be, and `lessOver` the red line that
     * appears when she types more (no line about 50 cents before that: the founder, 24 December 2026).
     */
    charges: Array<{ paymentId: string; /** "The call itself", or the minutes added: for the question asked once more, never drawn alone. */ label: Inside; legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; lessMostCents: number; lessOver: string }>;
    messageLabel: string;
    send: string;
    small: string;
  } | null;
  /**
   * AFTER the money was taken, for the call's host: the same three choices for each payment she can still give back
   * of, one message and one button (the founder, 24 December 2026: two boxes to answer in were not understood).
   * `fullCents` is what a full refund gives back. While this is shown, no payment has a form of its own.
   */
  after: {
    intro: string;
    charges: Array<{ paymentId: string; label: Inside; legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; fullCents: number; lessMostCents: number; lessOver: string }>;
    messageLabel: string;
    send: string;
    small: string;
  } | null;
  /**
   * AFTER the money was taken, where there is no such box: the founder in the host's place, a host who can give
   * nothing back herself any more, and an app built before the box (which gives back with a payment's own form).
   */
  decline: { intro: string; messageLabel: string; button: string } | null;
};

/** Everything a refund request says to one person: where it stands and, for whoever decides, the answer that is still possible. */
export function requestWords(input: RequestInput): RequestWords {
  const { role, names, request } = input;
  const said = input.said ?? ENGLISH_REFUND;
  const { refund, terms, language } = said;
  const app = APP_NAME;
  const host = names.host;
  const decidedBy = request.decidedAs === "admin" ? APP_NAME : host;
  // To the host who answered herself: "You answered", not her own name (plans/61-walk-findings.md).
  const byHerself = role === "host" && request.decidedAs !== "admin";
  const when = { when: (request.decidedAt ?? request.askedAt).toISOString() };
  const waiting = request.status === "asked" && !input.answered;
  // The app answered by itself (plans/77-bad-connection-refund.md): what was decided, the reason and the record, in
  // place of the line for each charge. The founder, who is neither of the two, reads the facts with nobody addressed.
  const byItself = request.status === "answered" ? readAutoAnswer(request.autoRecord) : null;
  const open = waiting && !input.nothingAtStake && !input.beingDecided;
  // Said to the host only: the founder, answering in her place, collects nothing.
  const collectAfter = role === "host" ? terms.collectAfter : "";
  const by = input.answerBy ? { by: input.answerBy.toISOString() } : null;

  const standing = (): RequestWords["standing"] => {
    if (request.status !== "asked") return null;
    // In the words of the answer itself, as "Past calls" says it (Astra, 24 December 2026: "It is listed in the payment below" told nobody what was answered).
    if (input.answered) return { strong: true, words: [input.givenBackAll ? refund.answeredFull : refund.answeredPartial] };
    if (input.nothingAtStake) return { strong: true, words: [refund.nothingCharged] };
    if (input.beingDecided) return { strong: false, words: [say(input.fromMembership ? refund.decidingMember : refund.decidingCard, { app }, language)] };
    if (role !== "customer") return null;
    if (input.monthFrozen) return { strong: false, words: [saidWith(said, (w) => w.terms.waitingFrozen, (put) => ({ host: put(host), app }))] };
    if (by) return { strong: false, words: partsWith(said, (w) => (input.fromMembership ? w.terms.waitingMemberBy : w.terms.waitingCardBy), (put) => ({ host: put(host) }), by) };
    return { strong: false, words: [saidWith(said, (w) => (input.fromMembership ? w.terms.waitingMemberTaken : w.terms.waitingCardTaken), (put) => ({ host: put(host) }))] };
  };

  const answerIntro = (): Part[] => {
    const until: Part[] = input.monthFrozen
      ? [say(terms.answerFrozen, { app }, language)]
      : input.fromMembership
        ? by
          ? sentenceParts(terms.answerMemberBy, {}, by, language)
          : [terms.answerMember]
        : // (The founder, 23 December 2026: the sentence before was "confusing verbiage". Nothing about the card fee: Connect carries it.)
          // (24 December 2026: the choices are "Full refund", "Partial refund", "No refund", so nothing here says that the
          // card "has not been charged yet" or "what to charge": only until when.)
          by
          ? sentenceParts(terms.answerBy, {}, by, language)
          : [];
    // One sentence after another.
    return collectAfter ? (until.length > 0 ? [...until, ` ${collectAfter}`] : [collectAfter]) : until;
  };

  // The reason as it is read back, in the language its sentence is said in; a reason this file does not know is shown as it was saved.
  const asked = role === "customer" ? refund.askedYou : refund.askedName;
  const askedEnglish = role === "customer" ? ENGLISH_REFUND.refund.askedYou : ENGLISH_REFUND.refund.askedName;
  const reasons = (sentenceLanguage(asked, askedEnglish, language) === language ? refund : ENGLISH_REFUND.refund).reasonsRead;
  const reason = request.reason === "connection" || request.reason === "other" ? reasons[request.reason] : request.reason;
  /** The three choices for one charge, in the words of "Past calls". The field of a partial refund names the money of the charge's payment. */
  const choicesIn = (currency: string | undefined) => ({ full: refund.status.none, less: refund.partialLabel, lessField: typedIn(refund, currency, language).partialField, lessHint: typedIn(refund, currency, language).dollars, nothing: refund.status.full });
  const messageLabel = saidWith(said, (w) => w.refund.messageTo, (put) => ({ customer: put(names.customer) }));

  return {
    title: refund.title,
    // Named by its call, not by when it was asked (the founder, 24 December 2026): "for the Dec 24, 10:45 AM PST call".
    asked: sentenceParts(asked, { customer: insideSaid(names.customer, asked, askedEnglish, language), reason }, { call: input.callAt.toISOString() }, language),
    note: request.note ? say(refund.quoted, { text: request.note }, language) : null,
    decided:
      byItself
        ? {
            head: sentenceParts(terms.auto.head, { app }, when, language),
            lines: role === "admin" ? [autoFacts(byItself)] : autoNotice({ role, names, saved: byItself, membership: input.fromMembership, writeTo: input.writeTo ?? APP_NAME, said }),
            small: refund.smallAuto,
          }
        : request.status === "answered"
        ? {
            head: byHerself ? sentenceParts(refund.answeredYou, {}, when, language) : partsWith(said, (w) => w.refund.answeredName, (put) => ({ name: put(decidedBy) }), when),
            lines: input.answers.map((a, index) => answerLine(a.choice, a.maxCents, input.answers.length > 1 ? index + 1 : null, said, a.currency)),
            small: refund.smallAnswered,
          }
        : request.status === "declined"
          ? { head: byHerself ? sentenceParts(refund.declinedYou, {}, when, language) : partsWith(said, (w) => w.refund.declinedName, (put) => ({ name: put(decidedBy) }), when), lines: [], small: null }
          : request.status === "closed"
            ? { head: sentenceParts(refund.closed, { app }, when, language), lines: [], small: null }
            : null,
    message: !request.message
      ? null
      : input.app && request.decidedAs === "admin"
        ? reasonElsewhere(said)
        : byHerself
          ? say(refund.myMessage, { message: request.message }, language)
          : saidWith(said, (w) => w.refund.messageFrom, (put) => ({ name: put(decidedBy), message: request.message ?? "" })),
    standing: standing(),
    answer:
      open && input.deciding && input.charges.length > 0
        ? {
            intro: answerIntro(),
            charges: input.charges.map((charge) => ({
              paymentId: charge.paymentId,
              label: charge.label,
              legend: charge.recordCents !== null ? saidWith(said, (w) => w.refund.legendRecord, (put) => ({ label: put(charge.label), amount: formatMoney(charge.recordCents ?? 0, charge.currency) })) : saidWith(said, (w) => w.refund.legendNotFinal, (put) => ({ label: put(charge.label) })),
              ...choicesIn(charge.currency),
              lessMostCents: partialMostCents(charge.recordCents ?? charge.bookedCents, charge.currency),
              lessOver: partialTooMuch(partialMostCents(charge.recordCents ?? charge.bookedCents, charge.currency), said.refusals, language, charge.currency),
            })),
            messageLabel,
            send: refund.send,
            small: terms.answerSmall,
          }
        : null,
    after:
      open && role === "host" && input.charges.length === 0 && (input.afterCharges ?? []).length > 0
        ? {
            intro: collectAfter,
            charges: (input.afterCharges ?? []).map((charge) => ({
              paymentId: charge.paymentId,
              label: charge.label,
              legend: saidWith(said, (w) => (charge.member ? w.refund.legendMemberUsed : w.refund.legendCharged), (put) => ({ label: put(charge.label), amount: formatMoney(charge.paidCents, charge.currency) })),
              ...choicesIn(charge.currency),
              fullCents: charge.paidCents,
              // (All of it is "Full refund". Nothing has to be left over here: the money was taken already.)
              lessMostCents: charge.paidCents - 1,
              lessOver: partialTooMuch(charge.paidCents - 1, said.refusals, language, charge.currency),
            })),
            messageLabel,
            send: refund.send,
            small: terms.afterSmall,
          }
        : null,
    decline:
      open && input.deciding && input.charges.length === 0
        ? {
            // (Where no payment has a form to give back with, none is pointed to: the founder in her place, or a host who has collected.)
            // One sentence after another.
            intro: [refund.declineTaken, ...((input.afterCharges ?? []).length > 0 ? [input.app ? refund.declineFormBelow : refund.declineFormInPayment] : []), ...(collectAfter ? [collectAfter] : [])].join(" "),
            messageLabel,
            button: refund.status.none,
          }
        : null,
  };
}

// ---------------------------------------------------------------------------
// Giving money back, after it was taken
// ---------------------------------------------------------------------------

export type GiveBackWords = {
  /**
   * The form with which the call's host gives back all or part of what was paid: only while her share has not
   * been sent to her, something is left of the payment, and no bank dispute stands in the way.
   */
  form: { /** The one line the form is folded behind until it is pressed: "Refund", or "Refund more" after one. */ open: string; label: string; messageLabel: string; button: string; hint: string; maxCents: number; fromMembership: boolean } | null;
  /**
   * After the host has collected her share she cannot give it back herself: the sentence the step itself refuses
   * with. The phone app shows it where the form would be; the website's page shows no form and no line.
   */
  collected: string | null;
};

/** What the call's host can still do with one payment once its money was taken. Nobody else is offered anything. */
export function giveBackWords(input: { payment: Payment; role: Role; /** The customer's name, for "Message to Sam". */ customer?: Inside; monthFrozen: boolean; /** The call's month was charged in the host's name, and she has collected it. */ monthCollected?: boolean; /** The words of a refund in the reader's language; English without. */ said?: RefundSaid }): GiveBackWords {
  const { payment } = input;
  const said = input.said ?? ENGLISH_REFUND;
  const { refund, terms, language } = said;
  const paid = paidCents(payment);
  const hers = input.role === "host" && payment.status === "charged" && paid > 0;
  const collected = payment.transferStatus === "sent" || input.monthCollected === true;
  // Paid from a membership: money set aside in the member's month, never a hold or a charge on a card.
  const fromMembership = payment.kind === "member_call";
  const more = payment.refundedCents > 0;
  return {
    form:
      hers && !collected && !payment.disputeOpen && !input.monthFrozen
        ? {
            // Folded to one line: open, the form read like something she still had to do (the founder, 24 December 2026: "I do not understand these").
            open: fromMembership ? (more ? refund.giveBackMore : refund.giveBack) : more ? refund.refundMore : refund.refund,
            // (The field names the money of the payment, and its amount is written in it: plans/182, part 10.)
            label: (fromMembership ? typedIn(refund, payment.currency, language).giveBackLabel : typedIn(refund, payment.currency, language).refundLabel)(formatMoney(paid, payment.currency)),
            messageLabel: saidWith(said, (w) => w.refund.messageTo, (put) => ({ customer: put(input.customer ?? { said: said.theCustomer, english: ENGLISH_REFUND.theCustomer }) })),
            button: giveBackButton(fromMembership, said),
            hint: fromMembership ? terms.giveBackHint : terms.refundHint,
            maxCents: paid,
            fromMembership,
          }
        : null,
    // The sentence the step itself refuses with: it stands once, among the refusals.
    collected: hers && collected ? (fromMembership ? said.refusals.collectedMember : said.refusals.collectedCard) : null,
  };
}
