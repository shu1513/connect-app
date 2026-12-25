/**
 * What Stripe's words for a bank dispute mean to the app (plans/47-bank-disputes.md). No database
 * and no network: plain rules, so each can be tested.
 *
 * Stripe's statuses do not come in one fixed order, and the first time the app sees a dispute it
 * may already be past the first.
 */
import { say } from "@/lib/home/say";
import { DISPUTE_WORDS, type DisputeWords } from "./page-words";

/** Where a dispute stands: the bank waits for an answer, the bank is deciding, or it has ended and how. */
export type Standing = "waiting" | "with_bank" | "won" | "lost" | "closed";

/** A bank's question (Stripe: an inquiry) or a chargeback. A question can become a chargeback on the same dispute. */
export type Stage = "question" | "chargeback";

export type Outcome = "won" | "lost" | "closed";

/**
 * Where a dispute stands, from Stripe's status.
 *   - `warning_closed`: a bank's question that stayed quiet for 120 days. No decision was made.
 *   - `prevented`: stopped before it became a chargeback. No decision was made either.
 *   - the two appeal states, and any status this code does not know: with the bank. A status we do
 *     not understand must never look like an ending, because an ending lets money move.
 */
export function standingOf(status: string): Standing {
  switch (status) {
    case "needs_response":
    case "warning_needs_response":
      return "waiting";
    case "won":
      return "won";
    case "lost":
      return "lost";
    case "warning_closed":
    case "prevented":
      return "closed";
    default:
      return "with_bank";
  }
}

/** The stage a status belongs to. Stripe marks everything about a bank's question with "warning". */
export function stageOf(status: string): Stage {
  return status.startsWith("warning_") ? "question" : "chargeback";
}

/** A lost dispute the bank is looking at once more. The app answers nothing in an appeal. */
export function isAppeal(status: string): boolean {
  return status.startsWith("appeal_");
}

/** How a dispute ended, or null while it has not. */
export function outcomeOf(status: string): Outcome | null {
  const standing = standingOf(status);
  return standing === "won" || standing === "lost" || standing === "closed" ? standing : null;
}

/**
 * Whether a dispute in this status keeps its charge's money from moving: while it is open in any
 * way, and after it is lost (the bank has returned the money to the customer).
 */
export function blocksMoney(status: string): boolean {
  const standing = standingOf(status);
  return standing === "waiting" || standing === "with_bank" || standing === "lost";
}

/** Whether any of a charge's disputes keeps its money from moving. A bank can dispute one charge more than once. */
export function anyBlocksMoney(statuses: string[]): boolean {
  return statuses.some(blocksMoney);
}

/** Stripe marks a dispute about a card network's own rules in more than one place; any of them counts. */
export function isCompliance(dispute: { reason: string; enhanced_eligibility_types?: string[] | null }): boolean {
  return dispute.reason === "noncompliant" || (dispute.enhanced_eligibility_types ?? []).some((type) => type.endsWith("_compliance"));
}

/**
 * Which sentence of the bank's reasons (the area "dispute", `reasons`) belongs to Stripe's own word for a reason:
 * the one of that name, or "other" for a word this app has no sentence for. A name of the object's own that is no
 * reason of Stripe's (its "other") is not read as one.
 */
export function reasonEntry(reason: string): keyof DisputeWords["reasons"] {
  switch (reason) {
    case "fraudulent":
    case "unrecognized":
    case "product_not_received":
    case "product_unacceptable":
    case "subscription_canceled":
    case "duplicate":
    case "credit_not_processed":
    case "noncompliant":
    case "general":
      return reason;
    default:
      return "other";
  }
}

/**
 * The bank's reason, in words a person can read, for a reader of `language`
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h). `reasons`: the reasons as the reader's
 * words have them (the area "dispute"). Which sentence it is is decided by Stripe's own word for the reason.
 */
export function reasonSaid(reason: string, reasons: DisputeWords["reasons"], language: string): string {
  const entry = reasonEntry(reason);
  return entry === "other" ? say(reasons.other, { reason }, language) : reasons[entry];
}

/**
 * The bank's reason in English, for what the founder reads: the founder's pages and the founder's emails about a
 * dispute, which stay English for good. (A message to a host puts the reason into its own sentence in the
 * sentence's language: ./email-lines.ts.)
 */
export function reasonWords(reason: string): string {
  return reasonSaid(reason, DISPUTE_WORDS.reasons, "en");
}
