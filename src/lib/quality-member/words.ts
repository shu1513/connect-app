/**
 * What both people are told when the app answers a refund request by itself
 * (plans/77-bad-connection-refund.md, "What both people are told", decision 8): what was decided,
 * the reason, the evidence, where the evidence comes from, and how to have a person look at it.
 *
 * One set of sentences for the call's page on the website, for the phone apps (which are sent
 * them) and for the email copy. Plain words and plain logic: nothing here reads anything.
 *
 * The sentences themselves stand in the area "refund-terms" (`REFUND_TERMS.auto`, src/lib/home/refund-words.ts;
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4f): a person relies on them. The functions
 * here pick and fill them, in the language of the words they are handed, and in English when handed none: the
 * email copy (part 5) and the founder's own pages.
 */
import type { ConnectionRecord } from "./decide";
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid, sentenceLanguage, type Inside } from "@/lib/home/day-names";
import { ENGLISH } from "@/lib/home/languages";
import { LIST_WORDS, listSaid } from "@/lib/home/list-words";
import { say } from "@/lib/home/say";
import { ENGLISH_REFUND, type RefundSaid } from "@/lib/refunds/said";

/** What is saved with a request the app answered by itself: the record it decided by, and how the call ended. */
export type AutoAnswer = {
  record: ConnectionRecord;
  /** The booked length of the call, in seconds. */
  bookedSeconds: number;
  /** The call was ended with "End call now": by whom, and how many seconds after its booked start. */
  endedNow: { by: "host" | "customer"; afterSeconds: number } | null;
};

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Reads what was saved. Null when there is nothing, or when it is not what this file writes. */
export function readAutoAnswer(text: string | null | undefined): AutoAnswer | null {
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as Partial<AutoAnswer> | null;
    const record = saved?.record;
    if (!saved || !record || !isCount(saved.bookedSeconds)) return null;
    if (!isCount(record.togetherSeconds) || !isCount(record.knownSeconds) || !isCount(record.badSeconds)) return null;
    if (!Array.isArray(record.periods) || !record.periods.every((one) => isCount(one?.from) && isCount(one?.until))) return null;
    if (!Array.isArray(record.hostGrades) || !record.hostGrades.every((grade) => grade === "poor" || grade === "lost")) return null;
    if (!Array.isArray(record.customerGrades) || !record.customerGrades.every((grade) => grade === "good" || grade === "excellent")) return null;
    const ended = saved.endedNow;
    if (ended && !((ended.by === "host" || ended.by === "customer") && isCount(ended.afterSeconds))) return null;
    return { record, bookedSeconds: saved.bookedSeconds, endedNow: ended ?? null };
  } catch {
    return null;
  }
}

/**
 * A request the app answered by itself: answered as Connect, with no person named. Told from these lasting
 * marks, not from the saved record, which is removed after a year.
 */
export const answeredByItself = (request: { status: string; decidedAs: string | null; decidedBy: string | null } | null | undefined): boolean =>
  request?.status === "answered" && request.decidedAs === "admin" && request.decidedBy === null;

/** The words inside one sentence: the reader's once that sentence is translated, English while it still waits in English, so that no sentence is half one language and half another. */
const within = (said: RefundSaid, sentence: string, english: string): RefundSaid => (sentenceLanguage(sentence, english, said.language) === ENGLISH ? ENGLISH_REFUND : said);

/**
 * A length of time in words: "45 seconds", "5 minutes", "2 minutes and 10 seconds". `said`: the words of a refund
 * in the reader's language (src/lib/call-page/refund-said.ts); English without, as the founder's pages read it.
 */
export function spanWords(totalSeconds: number, said: RefundSaid = ENGLISH_REFUND): string {
  const whole = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  const { auto } = said.terms;
  if (minutes === 0) return say(auto.seconds, { seconds }, said.language);
  const inMinutes = say(said.lengths.minutes, { minutes }, said.language);
  return seconds === 0 ? inMinutes : say(auto.minutesAndSeconds, { minutes: inMinutes, seconds: say(auto.seconds, { seconds }, said.language) }, said.language);
}

/** When the bad time was, counted from the booked start of the call, like "ended the call after 5 minutes": "from minute 2 to minute 4". */
export function whenWords(periods: ConnectionRecord["periods"], said: RefundSaid = ENGLISH_REFUND): string {
  const minute = (seconds: number) => Math.round(seconds / 60);
  const { auto } = said.terms;
  const times = periods.map((one) => {
    const from = minute(one.from);
    const until = minute(one.until);
    if (from === until) return from === 0 ? auto.atStart : say(auto.around, { minute: from }, said.language);
    return from === 0 ? say(auto.fromStart, { until }, said.language) : say(auto.fromTo, { from, until }, said.language);
  });
  // More than four pieces are not read out one by one.
  return times.length > 4 ? say(auto.manyTimes, { first: times[0], second: times[1], third: times[2], more: times.length - 3 }, said.language) : listSaid(said.lists, times, said.language);
}

/** The grades of one person's connection inside the evidence: "poor", "poor or lost". `none`: what is said when none was saved. */
function gradesSaid(grades: ReadonlyArray<"poor" | "lost" | "good" | "excellent">, none: "poor" | "good", said: RefundSaid): string {
  const { auto } = said.terms;
  const words: string[] = (grades.length > 0 ? grades : [none]).map((grade) => auto[grade]);
  return words.slice(1).reduce((first, second) => say(auto.gradesOr, { first, second }, said.language), words[0]);
}

/** What is not a sentence of an area: a phone's notice, which is part 5 of plans/171 and stays as it is until then. */
export const AUTO_WORDS = {
  // plans/171, part 5.
  /** For the host's phones: a short line that names nobody and no amount. */
  hostNotice: `A refund request on one of your calls was decided by ${APP_NAME}'s app.`,
};

/** On the screen after "End call now", in place of the rule for a call somebody ended: the app answered the request about this call by itself. */
export const autoAfterEnd = (said: RefundSaid = ENGLISH_REFUND): string => say(said.terms.auto.afterEnd, { app: APP_NAME }, said.language);

export type AutoNoticeInput = {
  role: "host" | "customer";
  /** A name that is missing is its stand-in, in the reader's words and in English: each sentence takes the one of its own language. */
  names: { host: Inside; customer: Inside };
  saved: AutoAnswer;
  /** The call was booked with a membership: what is not used is membership time, not a charge on a card. */
  membership: boolean;
  /** Where a person writes to have somebody at Connect look at the decision. */
  writeTo: string;
  /** The words of a refund in the reader's language. English without: the email copy says it so (part 5). */
  said?: RefundSaid;
};

/** The whole notice for one person, sentence by sentence. */
export function autoNotice(input: AutoNoticeInput): string[] {
  const { names, saved } = input;
  const said = input.said ?? ENGLISH_REFUND;
  const { language } = said;
  const { auto } = said.terms;
  const english = ENGLISH_REFUND.terms.auto;
  const { record } = saved;
  const app = APP_NAME;
  const booked = Math.round(saved.bookedSeconds / 60);
  /** What is put inside a sentence and is itself a sentence of the words (the stand-in for a missing name, a page's name): in that sentence's own language. */
  const put = (thing: Inside, sentence: string, inEnglish: string) => insideSaid(thing, sentence, inEnglish, language);
  /** The evidence, with the lengths, the times and the grades in the language its own sentence is said in. */
  const evidence = (sentence: typeof auto.evidenceHostWhen | typeof auto.evidenceHost | typeof auto.evidenceCustomerWhen | typeof auto.evidenceCustomer, inEnglish: string) => {
    const inside = within(said, sentence, inEnglish);
    return say(
      sentence as string,
      {
        together: spanWords(record.togetherSeconds, inside),
        bad: spanWords(record.badSeconds, inside),
        when: whenWords(record.periods, inside),
        hostGrades: gradesSaid(record.hostGrades, "poor", inside),
        otherGrades: gradesSaid(record.customerGrades, "good", inside),
        host: put(names.host, sentence, inEnglish),
        customer: put(names.customer, sentence, inEnglish),
      },
      language,
    );
  };
  const timed = record.periods.length > 0;

  if (input.role === "customer") {
    // Only when she ended it herself: the rest of a call the host ended was never hers to pay.
    const early = saved.endedNow?.by !== "customer" ? [] : [input.membership ? say(auto.endedEarlyMember, { minutes: booked }, language) : say(auto.endedEarlyCard, { minutes: booked, host: put(names.host, auto.endedEarlyCard, english.endedEarlyCard) }, language)];
    return [
      say(input.membership ? auto.decidedMember : auto.decidedCard, { app }, language),
      say(auto.reasonCustomer, { host: put(names.host, auto.reasonCustomer, english.reasonCustomer) }, language),
      timed ? evidence(auto.evidenceCustomerWhen, english.evidenceCustomerWhen) : evidence(auto.evidenceCustomer, english.evidenceCustomer),
      ...early,
      auto.source,
      say(auto.writeCustomer, { email: input.writeTo, app }, language),
    ];
  }
  const ended = saved.endedNow;
  const early = !ended
    ? []
    : [
        ended.by === "customer"
          ? say(auto.customerEnded, { customer: put(names.customer, auto.customerEnded, english.customerEnded), after: spanWords(ended.afterSeconds, within(said, auto.customerEnded, english.customerEnded)), minutes: booked }, language)
          : say(auto.hostEnded, { after: spanWords(ended.afterSeconds, within(said, auto.hostEnded, english.hostEnded)), minutes: booked }, language),
      ];
  return [
    say(auto.decidedHost, { customer: put(names.customer, auto.decidedHost, english.decidedHost), app }, language),
    auto.reasonHost,
    timed ? evidence(auto.evidenceHostWhen, english.evidenceHostWhen) : evidence(auto.evidenceHost, english.evidenceHost),
    ...early,
    auto.source,
    say(auto.writeHost, { email: input.writeTo, app }, language),
    // The page's name as the Hosting page says it, in the language of THIS sentence: while it waits, the English name.
    say(auto.testConnection, { page: put({ said: said.testConnection, english: ENGLISH_REFUND.testConnection }, auto.testConnection, english.testConnection) }, language),
  ];
}

/** How the founder's line joins a list: English, as everything only the founder reads. */
const listed = (parts: string[]) => listSaid(LIST_WORDS, parts, ENGLISH);

/** The same facts in one line, with nobody addressed: for the founder's list. English for good: only the founder reads it. */
export function autoFacts(saved: AutoAnswer): string {
  const { record } = saved;
  const when = whenWords(record.periods);
  return `Together for ${spanWords(record.togetherSeconds)}; both grades known for ${spanWords(record.knownSeconds)}; the host's connection ${listed(record.hostGrades).replace(" and ", " or ") || "poor"} for ${spanWords(record.badSeconds)}${when ? ` (${when})` : ""} while the customer's was ${listed(record.customerGrades).replace(" and ", " or ") || "good"}.${
    saved.endedNow ? ` Ended with "End call now" by the ${saved.endedNow.by} after ${spanWords(saved.endedNow.afterSeconds)} of ${spanWords(saved.bookedSeconds)}.` : ""
  }`;
}
