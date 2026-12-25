/**
 * A refund request's short status on its call's line in "Past calls" (the founder, 24 December 2026): before, the
 * list said nothing about a request, neither while the customer waited nor after the answer. Both people of the
 * call read the same words, the ones the host answers with: "Full refund", "Partial refund", "No refund".
 *
 * Plain rules, no database. What was really given back counts before what was answered: a "no" followed by a
 * refund is a refund.
 *
 * The five words stand in the area "refund" (`REFUND_WORDS.status`, src/lib/home/refund-words.ts;
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4f): the three answers are the same words the
 * host chooses with, and stand once.
 */
import { REFUND_WORDS, type RefundWords } from "@/lib/home/refund-words";

/** The five words of a status, in any language. */
export type RefundStatusWords = Readonly<Record<keyof RefundWords["status"], string>>;

/** The five words in English: what the rule says when it is handed no other language's. */
export const REFUND_STATUS: RefundStatusWords = REFUND_WORDS.status;

export type RefundStatusFacts = {
  /** The request's own state: "asked", "answered", "declined" or "closed". */
  status: string;
  /** The choices of the answer given before the money was taken, one for each charge: "full", "less", "nothing". */
  answers: string[];
  /** A refund that was started after the request went through. */
  refundedSince: boolean;
  /** What is still charged for the call, after everything that was given back. */
  leftCents: number;
  /** A charge of the call is still on hold: it can still be taken. */
  stillHeld: boolean;
  /** Money of the call is on hold or was taken: there is something to refund. */
  atStake: boolean;
};

/**
 * The words for one call's request, or null where there is nothing to say (asked, and nothing was charged in the
 * end). `said`: the five words in the reader's language (`words(language, "refund").status`); English without.
 */
export function refundStatusWord(facts: RefundStatusFacts, said: RefundStatusWords = REFUND_STATUS): string | null {
  // "Full" only when nothing of the call stays paid and nothing can still be taken: a call can have several charges.
  if (facts.refundedSince) return facts.leftCents <= 0 && !facts.stillHeld ? said.full : said.partial;
  if (facts.status === "answered") {
    if (facts.answers.length === 0) return null;
    // (An answer covers the charges still on hold. One taken before it stays paid.)
    if (facts.answers.every((choice) => choice === "nothing")) return facts.leftCents <= 0 ? said.full : said.partial;
    return facts.answers.every((choice) => choice === "full") ? said.none : said.partial;
  }
  if (facts.status === "declined") return said.none;
  if (facts.status === "closed") return said.closed;
  return facts.status === "asked" && facts.atStake ? said.asked : null;
}
