/**
 * The plain logic of a refund after a call in the app (plans/45-phone-apps/10b-refunds.md):
 * checking the server's answers before the screen reads them. Every sentence, figure and limit
 * about a refund is the server's, and the app holds no rule about money or time: an answer is
 * shown only when it is whole, and a payment is never drawn with the words of the wrong moment.
 * Plain logic with no phone in it, so it can be tested on its own.
 */
import type { AppPart, AppRefund, AppRefundAsked, AppRefundLook, AppRefundPayment, AppRefundRecord, AppRefundRow, AppRefundStep } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const said = (value: unknown): value is string => isText(value) && value.trim() !== "";
const saidOrNull = (value: unknown): value is string | null => value === null || said(value);
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && (isText(value.bold) || isMoment(value.time)));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);
const allSaid = (value: unknown): value is string[] => Array.isArray(value) && value.every(said);
const isLimit = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;

/** A sentence in parts as one line of text: `moment` writes each moment in the phone's own time zone. */
const written = (parts: AppPart[], moment: (iso: string) => string): string => parts.map((part) => (typeof part === "string" ? part : "time" in part ? moment(part.time) : part.bold)).join("");

/**
 * "Dec 24 call" in the row "Sam asked for a refund" on a host's home screen: the server's whole sentence, with the
 * call's day where the reader's language puts it (plans/171, part 4, piece 4f). From a server that sends none, the
 * day and then the word after it, which is the English order. `day`: how the phone writes a day without its year.
 */
export function refundRowCall(row: Pick<AppRefundRow, "callAt" | "call" | "callSaid">, day: (iso: string) => string): string {
  return isSentence(row.callSaid) ? written(row.callSaid, day) : `${day(row.callAt)}${row.call}`;
}

/** "Answer by Dec 25, 11:02 AM" under it, the same way; nothing when there is no such time. `time`: how the phone writes a moment. */
export function refundRowBy(row: Pick<AppRefundRow, "answerBy">, time: (iso: string) => string): string {
  if (!row.answerBy) return "";
  return isSentence(row.answerBy.said) ? written(row.answerBy.said, time) : `${row.answerBy.words}${time(row.answerBy.at)}`;
}

/** The record of a call's connection: a row for each person with as many cells as there are columns, or the sentence that there is no report; and when each was connected. */
function isRecord(value: unknown): value is AppRefundRecord {
  if (!isThing(value) || !said(value.title) || !isThing(value.about) || !said(value.about.label) || !allSaid(value.about.lines) || value.about.lines.length === 0) return false;
  if (!saidOrNull(value.unknown) || !saidOrNull(value.source) || !said(value.gradesTitle) || !allSaid(value.columns) || value.columns.length === 0 || !Array.isArray(value.rows)) return false;
  if (!Array.isArray(value.connections) || !value.connections.every(isSentence)) return false;
  // Rows, or the sentence that there are none: never both, and never neither.
  if ((value.unknown === null) !== (value.rows.length > 0)) return false;
  const columns = value.columns.length;
  return value.rows.every((row) => isThing(row) && said(row.label) && allSaid(row.cells) && row.cells.length === columns);
}

/**
 * One payment, for its host. The two moments never mix: what to charge is only ever there before
 * the money is taken, and what to give back (or that it was collected) only after.
 */
/** The most a partial refund can be, in whole cents (it can be under zero for a very small charge); none from a server before it. */
const isMost = (value: unknown): boolean => value === undefined || (typeof value === "number" && Number.isInteger(value));

/**
 * Whether the amount typed beside "Partial refund" is more than it can be: the red line under the field (the
 * founder, 24 December 2026: nothing is said about 50 cents before that). An amount as the server reads it: a comma
 * before one or two last digits is the decimal point. Nothing typed, or no number at all, is not "too much": the
 * step itself says what is wrong when the answer is sent.
 */
export function partialOver(typed: string, mostCents: number | undefined): boolean {
  if (mostCents === undefined || typed.trim() === "") return false;
  const dollars = Number(typed.trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2"));
  return Number.isFinite(dollars) && Math.round(dollars * 100) > mostCents;
}

function isPayment(value: unknown): value is AppRefundPayment {
  if (!isThing(value) || !isId(value.paymentId) || !said(value.title) || !(value.moment === null || value.moment === "before" || value.moment === "after")) return false;
  const { charge, giveBack } = value;
  if (charge !== null && !(isThing(charge) && said(charge.legend) && said(charge.full) && said(charge.less) && said(charge.lessField) && said(charge.lessHint) && said(charge.nothing) && isMost(charge.lessMostCents) && (charge.lessOver === undefined || said(charge.lessOver)))) return false;
  if (giveBack !== null && !(isThing(giveBack) && (giveBack.open === undefined || said(giveBack.open)) && said(giveBack.label) && said(giveBack.messageLabel) && isLimit(giveBack.messageMax) && said(giveBack.button) && said(giveBack.hint) && isId(giveBack.requestId))) return false;
  if (!saidOrNull(value.collected)) return false;
  if (charge !== null && value.moment !== "before") return false;
  if ((giveBack !== null || value.collected !== null) && value.moment !== "after") return false;
  // Collected means: a sentence, and no way to give back.
  return !(giveBack !== null && value.collected !== null);
}

function isAsk(value: unknown): boolean {
  if (value === null) return true;
  if (!isThing(value) || !said(value.title) || !isSentence(value.intro) || !isLimit(value.noteMax) || !said(value.send) || !said(value.no) || !Array.isArray(value.reasons) || value.reasons.length === 0) return false;
  return value.reasons.every((one) => isThing(one) && (one.reason === "connection" || one.reason === "other") && said(one.label) && said(one.noteLabel) && typeof one.record === "boolean");
}

function isRequest(value: unknown): boolean {
  if (value === null) return true;
  if (!isThing(value) || !said(value.title) || !isSentence(value.asked) || !saidOrNull(value.note) || !saidOrNull(value.message) || !saidOrNull(value.recordGone)) return false;
  const { decided, answer, decline, after } = value;
  // The one box after the money was taken: none from a server before it. With it, every part the screen reads.
  if (after !== undefined && after !== null) {
    if (!isThing(after) || !said(after.intro) || !said(after.messageLabel) || !isLimit(after.messageMax) || !said(after.send) || !said(after.small) || !Array.isArray(after.charges) || after.charges.length === 0) return false;
    const whole = (one: unknown) => isThing(one) && isId(one.paymentId) && isId(one.requestId) && said(one.legend) && said(one.full) && said(one.less) && said(one.lessField) && said(one.nothing) && typeof one.lessMostCents === "number" && Number.isInteger(one.lessMostCents) && said(one.lessOver);
    if (!after.charges.every(whole)) return false;
    // Only ever after the money was taken: never beside the answer of before.
    if (answer !== null) return false;
  }
  if (decided !== null && !(isThing(decided) && isSentence(decided.head) && allSaid(decided.lines) && saidOrNull(decided.small))) return false;
  if (!(value.standing === null || isSentence(value.standing)) || !(value.record === null || isRecord(value.record))) return false;
  if (answer !== null && !(isThing(answer) && isSentence(answer.intro) && said(answer.messageLabel) && isLimit(answer.messageMax) && said(answer.send) && said(answer.small))) return false;
  if (decline !== null && !(isThing(decline) && said(decline.intro) && said(decline.messageLabel) && isLimit(decline.messageMax) && said(decline.button))) return false;
  // Before the money is taken she answers for each charge; after, with "no refund". Never both.
  return !(answer !== null && decline !== null);
}

/** Whether an answer really is what a call's results say about a refund, with every part the screen reads. */
export function isRefund(data: unknown): data is AppRefund {
  if (!isThing(data) || !isId(data.id) || !(data.role === "customer" || data.role === "host")) return false;
  if (!isAsk(data.ask) || !isRequest(data.request) || !Array.isArray(data.payments) || !data.payments.every(isPayment) || !allSaid(data.givenBack)) return false;
  if (!said(data.notConfirmed) || !said(data.refundNotKnown) || !said(data.lookAgain)) return false;
  const request = isThing(data.request) ? data.request : null;
  const charges = data.payments.filter((payment) => payment.charge !== null).length;
  // Asking is the customer's, and only while there is no request; deciding and every payment are the host's.
  if (data.ask !== null && (data.role !== "customer" || request !== null)) return false;
  if (data.role !== "host" && (data.payments.length > 0 || (request !== null && (request.answer !== null || request.decline !== null || (request.after !== undefined && request.after !== null))))) return false;
  // What to charge is asked exactly when there is an answer to send it with.
  return charges > 0 === (request !== null && request.answer !== null);
}

/** Whether an answer really is the connection record for a customer about to ask, with its mark. */
export function isRefundLook(data: unknown): data is AppRefundLook {
  return isThing(data) && isRecord(data.record) && said(data.seen);
}

/** Whether an answer really says what became of asking: sent, or nothing sent because the record changed. */
export function isRefundAsked(data: unknown): data is AppRefundAsked {
  return isThing(data) && (data.state === "sent" || data.state === "changed") && said(data.notice);
}

/** Whether an answer to a step about money is whole: the question to ask once more, or what the record says, and never both. */
export function isRefundStep(data: unknown): data is AppRefundStep {
  if (!isThing(data)) return false;
  const { ask } = data;
  if (ask === null) return said(data.notice);
  return data.notice === null && isThing(ask) && said(ask.title) && said(ask.words) && said(ask.yes) && said(ask.no);
}
