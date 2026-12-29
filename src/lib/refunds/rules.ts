/**
 * The plain rules of a refund request, with no database: who may open the quality record of a
 * call, how an amount somebody typed is read, and whether the answer given for one charge can be
 * saved.
 */
import type { Payment } from "@/db/schema";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { moneyText } from "@/lib/home/money";
import { Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { minChargeOf } from "@/lib/payments/pricing";
import { REFUND_REFUSALS, type RefundRefusals } from "./refusal-words";

/**
 * Refused for a reason a person can read. Nothing was changed.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). A refund's own are the area "refund-refusals" (./refusal-words.ts, piece 4f). One made from a
 * finished text (the founder's own lines) is shown as it is, in English.
 */
export class RequestError<T extends string = string> extends Refusal<T> {}

/**
 * For anyone but the right person of a call there is no such call. The phone apps' door answers "not found" for
 * this refusal and "not valid" for every other: which one it caught is asked by this name (`isRefusal`), never by
 * the English text (plans/171, part 4, piece 4a). The sentence stands once, among what the server refuses with
 * after a call (the area "ended-refusals").
 */
export const CALL_NOT_FOUND = ENDED_REFUSALS.callNotFound;

export type Choice = "full" | "less" | "nothing";
/**
 * One charge's answer as a person gave it. `refundCents`: for a partial refund, how much of the charge goes back
 * (the founder, 24 December 2026: she is asked what to refund, not what to charge). What is saved is still the most
 * that may be charged (`maxCents`): the charge as the call's record gives it now, less what she gives back.
 */
export type GivenAnswer = {
  paymentId: string;
  choice: string;
  refundCents?: number | null;
  /** The most a partial refund could be as her screen showed it: an answer about another amount than the one she saw is not saved. (None from an app built before it.) */
  mostCents?: number | null;
};

/** A partial refund while the call's record is not final: it could not be taken off an amount that is not known yet. */
export const PARTIAL_NOT_YET = REFUND_REFUSALS.partialNotYet;
/** The record gives another amount than her screen showed. */
export const AMOUNT_CHANGED = REFUND_REFUSALS.amountChanged;

/**
 * An amount as these sentences write it, in the money of its payment (plans/182, part 10). US dollars to the letter
 * as they always were here ("$39.50"); another money as it is written everywhere ("A$39.50").
 */
const dollars = (cents: number, currency: string = "usd") => (currency === "usd" ? `$${(cents / 100).toFixed(2)}` : moneyText(cents, currency));

/** The most a partial refund of this charge can be: what is left to charge must be 50 cents or more (no card takes less). */
export const partialMostCents = (fullCents: number, currency?: string | null): number => fullCents - minChargeOf(currency);

/**
 * The red line under a partial refund that is too large, in the reader's language (`said`: the area
 * "refund-refusals" in it; English when nothing is handed in). The step itself refuses with the same sentence
 * (`partialTooMuchRefusal`): it stands once. `currency`: the money of the payment; US dollars when it is not said.
 */
export const partialTooMuch = (mostCents: number, said: Pick<RefundRefusals, "partialAtMost" | "partialTooSmall"> = REFUND_REFUSALS, language: string = "en", currency: string = "usd"): string =>
  mostCents >= 1 ? say(said.partialAtMost, { amount: dollars(mostCents, currency) }, language) : said.partialTooSmall;

/** The same as the refusal a step throws: it knows its sentence, so whoever catches it says it in the reader's language. */
export const partialTooMuchRefusal = (mostCents: number, currency: string = "usd"): RequestError =>
  mostCents >= 1 ? new RequestError(REFUND_REFUSALS.partialAtMost, { amount: dollars(mostCents, currency) }) : new RequestError(REFUND_REFUSALS.partialTooSmall);

/**
 * A phone whose region writes "12,50" has a comma key on its number pad and no dot key. So a comma followed by one
 * or two digits at the very end is read as the decimal point. Nothing else is touched: "1,000" stays as it is and is
 * refused as before, never read as one dollar.
 */
export function commaAsPoint<T>(typed: T): T | string {
  return typeof typed === "string" ? typed.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2") : typed;
}

/**
 * An amount a person typed into a money field, in dollars and cents (US or Australian: the money of the payment), as
 * whole cents: read the one way for the website's forms and for the phone app. Null for something that is no number
 * at all.
 */
export function typedCents(typed: unknown): number | null {
  const dollars = Number(commaAsPoint(typed));
  return Number.isFinite(dollars) ? Math.round(dollars * 100) : null;
}

/**
 * The answer given for one charge, checked: one of the three choices, and for "less" (a partial refund) an amount
 * that leaves 50 cents or more to charge. `recordCents`: what the call's record gives for this charge right now, as
 * her screen showed it; null while the record is not final. Asked at the moment of answering, and by the phone app before that, when it words the
 * question it asks once more: so that question is only ever about an answer that could be saved.
 */
export function checkedAnswer(payment: Pick<Payment, "id" | "kind" | "bookedCents"> & { /** The money of the payment (plans/182); US dollars when it is not said. */ currency?: string }, answers: GivenAnswer[], recordCents: number | null): { choice: Choice; maxCents: number | null } {
  const given = answers.find((a) => a.paymentId === payment.id);
  if (!given || !["full", "less", "nothing"].includes(given.choice)) throw new RequestError(REFUND_REFUSALS.chooseEach);
  const choice = given.choice as Choice;
  let maxCents: number | null = null;
  if (choice === "less") {
    // Taken off what the call's record gives for the charge. While the record is not final there is no such amount:
    // taken off the price, a partial refund could come to nothing once the record gave less (Astra, 24 December 2026).
    if (recordCents === null) throw new RequestError(PARTIAL_NOT_YET);
    const fullCents = recordCents;
    // And only off the amount she was shown: a record that changed since (a late message from the video service) is shown again first.
    if (typeof given.mostCents === "number" && given.mostCents !== partialMostCents(fullCents, payment.currency)) throw new RequestError(AMOUNT_CHANGED);
    const refundCents = given.refundCents ?? NaN;
    // An amount is never rounded.
    if (!Number.isInteger(refundCents) || refundCents < 1) throw new RequestError(REFUND_REFUSALS.typeAmount);
    if (refundCents > partialMostCents(fullCents, payment.currency)) throw partialTooMuchRefusal(partialMostCents(fullCents, payment.currency), payment.currency);
    maxCents = fullCents - refundCents;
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
