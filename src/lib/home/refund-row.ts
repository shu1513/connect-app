/**
 * The row "Sam asked for a refund" on a host's home page (the founder, 24 December 2026): before it, she learned of
 * a refund request only from one email and a notice on her phone, and her home page showed nothing.
 *
 * One row for each request she can answer right now, right under "Requests for me". Pressed whole, it opens the
 * call's page at the request. It stays for as long as she can still do something about the request, also after the
 * time to answer has passed (the founder's choice): the customer is still waiting. Only the line "Answer by" goes
 * then.
 *
 * Its three sentences stand in the area "refund" (./refund-words.ts; plans/171-the-app-in-your-language/
 * 04-everything-else.md, piece 4f): whole, with a mark where the reader's own device writes the day or the time.
 *
 * Plain words and plain sorting: no database, nothing from outside this folder (the phone apps read this file).
 */
import { insideSaid, type Inside } from "./day-names";
import { aroundWhen } from "./home-words";
import { HOST_REQUESTS_WORDS, type HostRequestsWords } from "./host-requests-words";
import { ENGLISH, type Language } from "./languages";
import { REFUND_WORDS, type RefundWords } from "./refund-words";
import { say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";

/** A request she can answer now. Moments as the website and the apps are sent them. */
export type RefundRow = {
  callId: string;
  /** The customer's name. */
  name: string;
  /** When the call began: the row says its day. */
  startsAt: string;
  askedAt: string;
  /** Until when an answer still decides what is charged. Null when there is no such time, or it has passed. */
  answerBy: string | null;
};

type RowWords = Pick<RefundWords, "rowLead" | "rowCall">;

/**
 * A request the app answered by itself, as a notice on her home page (plans/177-automatic-refund-row-and-my-calls.md,
 * part 1): "Sam requested and got an automatic refund · Dec 24 call". Nothing waits for her, so it has no time to
 * answer by; it has an "×", and it is shown on two looks at her home page at most.
 */
export type AutoRefundRow = {
  callId: string;
  /** The customer's name. */
  name: string;
  /** When the call began: the row says its day. */
  startsAt: string;
};

/** The bold beginning of that row. `name` as in `refundRowLead`. */
export const autoRefundRowLead = (name: Inside, said: Pick<RefundWords, "rowAutoLead"> = REFUND_WORDS, language: Language = ENGLISH): string =>
  say(said.rowAutoLead, { name: insideSaid(name, said.rowAutoLead, REFUND_WORDS.rowAutoLead, language) }, language);

/**
 * The bold beginning of the row: "Sam asked for a refund". `said`: the area "refund" in the reader's language; English without.
 * `name`: the customer's name; for one that may not be shown, its stand-in in the reader's words and in English
 * ("This customer"): the sentence takes the one of its own language, the English one while it waits.
 */
export const refundRowLead = (name: Inside, said: RowWords = REFUND_WORDS, language: Language = ENGLISH): string => say(said.rowLead, { name: insideSaid(name, said.rowLead, REFUND_WORDS.rowLead, language) }, language);

/** After it, the call's day, which the device writes without its year: "Dec 24 call". */
export const refundRowCall = (startsAt: string, said: RowWords = REFUND_WORDS, language: string = "en"): SentencePart[] => sentenceParts(said.rowCall, {}, { when: startsAt }, language);

/**
 * Under it: "Answer by Dec 25, 11:02 AM". No word about what happens after it (the founder: that invited her to
 * wait). The sentence stands once, where her list of requests first said it: `said` is the area "host-requests".
 */
export const refundRowAnswerBy = (answerBy: string, said: Pick<HostRequestsWords, "answerBy"> = HOST_REQUESTS_WORDS, language: string = "en"): SentencePart[] => sentenceParts(said.answerBy, {}, { when: answerBy }, language);

/**
 * What a phone app built before these sentences were whole still reads: the word after the call's day (" call")
 * and the words before the time ("Answer by "). It writes the day or the time and puts the words where English
 * has them, so the two stay the English halves in every language (as `setAsideSaid` does, ./home-words.ts).
 */
export const REFUND_ROW_HALVES = { call: aroundWhen(REFUND_WORDS.rowCall).after, answerBy: aroundWhen(HOST_REQUESTS_WORDS.answerBy).before };

/**
 * The rows in the page's order: the ones with a time to answer by first, the soonest first; then the ones without,
 * the request that has waited longest first.
 */
export function refundRowsInOrder(rows: RefundRow[]): RefundRow[] {
  const at = (moment: string) => new Date(moment).getTime();
  return [...rows].sort((a, b) => {
    if (a.answerBy && b.answerBy) return at(a.answerBy) - at(b.answerBy) || at(a.askedAt) - at(b.askedAt);
    if (a.answerBy || b.answerBy) return a.answerBy ? -1 : 1;
    return at(a.askedAt) - at(b.askedAt);
  });
}
