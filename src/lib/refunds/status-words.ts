/**
 * A refund request's short status on its call's line in "Past calls" (the founder, 24 December 2026): before, the
 * list said nothing about a request, neither while the customer waited nor after the answer. Both people of the
 * call read the same words, the ones the host answers with: "Full refund", "Partial refund", "No refund".
 *
 * Plain rules, no database. What was really given back counts before what was answered: a "no" followed by a
 * refund is a refund.
 */
export const REFUND_STATUS = {
  /** Asked, and no answer yet. */
  asked: "Refund requested",
  full: "Full refund",
  partial: "Partial refund",
  none: "No refund",
  /** Closed by the founder, with nothing given back since the request. */
  closed: "Refund request closed",
};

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

/** The words for one call's request, or null where there is nothing to say (asked, and nothing was charged in the end). */
export function refundStatusWord(facts: RefundStatusFacts): string | null {
  // "Full" only when nothing of the call stays paid and nothing can still be taken: a call can have several charges.
  if (facts.refundedSince) return facts.leftCents <= 0 && !facts.stillHeld ? REFUND_STATUS.full : REFUND_STATUS.partial;
  if (facts.status === "answered") {
    if (facts.answers.length === 0) return null;
    // (An answer covers the charges still on hold. One taken before it stays paid.)
    if (facts.answers.every((choice) => choice === "nothing")) return facts.leftCents <= 0 ? REFUND_STATUS.full : REFUND_STATUS.partial;
    return facts.answers.every((choice) => choice === "full") ? REFUND_STATUS.none : REFUND_STATUS.partial;
  }
  if (facts.status === "declined") return REFUND_STATUS.none;
  if (facts.status === "closed") return REFUND_STATUS.closed;
  return facts.status === "asked" && facts.atStake ? REFUND_STATUS.asked : null;
}
