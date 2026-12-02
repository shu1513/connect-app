/**
 * The plain rules of a refund request, with no database: who may open the quality record of a
 * call, how an amount somebody typed is read, and whether the answer given for one charge can be
 * saved.
 */
import type { Payment } from "@/db/schema";
import { MIN_CHARGE_CENTS } from "@/lib/payments/pricing";

/** Refused for a reason a person can read. Nothing was changed. */
export class RequestError extends Error {}

export type Choice = "full" | "less" | "nothing";
export type GivenAnswer = { paymentId: string; choice: string; maxCents?: number | null };

/**
 * A phone whose region writes "12,50" has a comma key on its number pad and no dot key. So a comma followed by one
 * or two digits at the very end is read as the decimal point. Nothing else is touched: "1,000" stays as it is and is
 * refused as before, never read as one dollar.
 */
export function commaAsPoint<T>(typed: T): T | string {
  return typeof typed === "string" ? typed.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2") : typed;
}

/**
 * An amount a person typed into a money field, in US dollars, as whole cents: read the one way for the website's
 * forms and for the phone app. Null for something that is no number at all.
 */
export function typedCents(typed: unknown): number | null {
  const dollars = Number(commaAsPoint(typed));
  return Number.isFinite(dollars) ? Math.round(dollars * 100) : null;
}

/**
 * The answer given for one charge, checked: one of the three choices, and for "less" an amount the charge can
 * really be lowered to. Asked at the moment of answering, and by the phone app before that, when it words the
 * question it asks once more: so that question is only ever about an answer that could be saved.
 */
export function checkedAnswer(payment: Pick<Payment, "id" | "kind" | "bookedCents">, answers: GivenAnswer[]): { choice: Choice; maxCents: number | null } {
  const given = answers.find((a) => a.paymentId === payment.id);
  if (!given || !["full", "less", "nothing"].includes(given.choice)) throw new RequestError("Choose an answer for each charge.");
  const choice = given.choice as Choice;
  let maxCents: number | null = null;
  if (choice === "less") {
    maxCents = given.maxCents ?? NaN;
    // A card cannot be charged under 50 cents, and an amount is never rounded up.
    if (!Number.isInteger(maxCents) || maxCents < MIN_CHARGE_CENTS) {
      throw new RequestError(payment.kind === "member_call" ? "Less than 50 cents cannot be used from a membership. Choose \"charge nothing\" instead." : "A card cannot be charged less than 50 cents. Choose \"charge nothing\" instead.");
    }
    if (maxCents >= payment.bookedCents) throw new RequestError("That is not less than the price of this charge. Choose \"charge in full\" instead.");
  }
  return { choice, maxCents };
}

/**
 * Who may open the quality record of a call. A plain rule with no database,
 * used by the server before it sends anything: hiding the record on the page
 * would not be enough.
 */
export function recordVisibleTo(input: {
  /** The person's part in the call. "admin" is the founder looking at a call they were not in. */
  role: "host" | "customer" | "admin";
  /** A full admin login, whatever the person's part in the call. */
  founder: boolean;
  /** The reason saved with the call's refund request, or null when there is no request. */
  requestReason: string | null;
  /** Only meaningful without a request: this person is the customer and is still inside their time to ask. */
  canStillAsk: boolean;
}): boolean {
  // Without a request: only the customer's own look before asking.
  if (input.requestReason === null) return input.role === "customer" && input.canStillAsk;
  // The founder, for any call that has a request.
  if (input.founder) return true;
  // The two people of the call, only when the reason given is the connection.
  return input.requestReason === "connection" && (input.role === "host" || input.role === "customer");
}
