/**
 * The emails around a refund request and a refund. Each is written in the
 * same database step as the thing it reports (see queueEmail), so none is
 * lost or sent twice.
 *
 * Each is written in the language of the person who RECEIVES it
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5e): the host's for what she is told, the
 * customer's for what he is told, whoever pressed and also when the always-on helper writes. A person's language
 * is read beside their time zone (`peopleOf`) and asked of `receiverLanguages`. The sentences are the areas
 * "refund-email" and "refund-email-terms" (./email-sentences.ts); ./email-words.ts picks and fills them. An email
 * stays as it was written: a later try sends the same words.
 */
import { queueNotice } from "@/lib/notifications/phone-notices";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { isAnswered } from "./requests";
import type { AutoAnswer } from "@/lib/quality-member/words";
import { receiverLanguages, type ReceiverLanguages } from "@/lib/receiver-language";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { APP_NAME } from "@/lib/home/app-name";
import { refundEmailSaid } from "./email-said";
import { answerEmail, autoCustomerEmail, autoHostEmail, closedEmail, refundEmail, reminderEmail, requestEmail, timeBackEmail, type AnswerLine } from "./email-words";

export type { AnswerLine };

type Writer = Pick<typeof db, "insert" | "select">;
/** `language`: the one kept on the account, read beside the time zone: what the email to this person is written in is asked of `receiverLanguages`. */
type Person = { id: string; name: string; email: string; timeZone: string | null; language: string | null };

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** The host and the customer of a call, with the host's name as customers know it. */
async function peopleOf(tx: Writer, call: { hostId: string; customerId: string }): Promise<{ host: Person; customer: Person; hostName: string } | null> {
  const rows = await tx
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language })
    .from(schema.user)
    .where(inArray(schema.user.id, [call.hostId, call.customerId]));
  const host = rows.find((row) => row.id === call.hostId);
  const customer = rows.find((row) => row.id === call.customerId);
  if (!host || !customer) return null;
  const [profile] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
  return { host, customer, hostName: profile?.displayName ?? host.name };
}

type CallRef = { id: string; hostId: string; customerId: string; startsAt: Date };

/**
 * How a call was paid, for the words about its money: "card", or from a membership, and then
 * whether that month is frozen by a dispute at the member's bank (nothing of it moves until the
 * bank has decided, so nothing is promised).
 */
async function paidHow(tx: Writer, callId: string): Promise<"card" | "membership" | "frozen"> {
  const [own] = await tx
    .select({ kind: schema.payments.kind, dispute: schema.membershipMonths.dispute })
    .from(schema.payments)
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .where(and(eq(schema.payments.callId, callId), isNull(schema.payments.extensionId)));
  if (own?.kind !== "member_call") return "card";
  return own.dispute === "open" || own.dispute === "lost" ? "frozen" : "membership";
}
const results = (call: CallRef) => `${appUrl()}/calls/${call.id}/results`;

/**
 * "Your refund request has an answer", on the customer's phones (plans/45-phone-apps/12-notifications.md):
 * once for each request, at its first answer, whichever way that comes (answered before the charge, a "no"
 * or a closing after it, or a refund or time given back while the request was still open). The key is the
 * request's own, so a later one of these writes nothing more. A refund nobody asked for writes none.
 */
async function answeredNotice(tx: Writer, customerId: string, requestId: string): Promise<void> {
  await queueNotice(tx, { to: customerId, kind: "refund_answered", key: `refund-answered:${requestId}`, aboutId: requestId });
}
async function answeredNoticeForCall(tx: Writer, customerId: string, callId: string): Promise<void> {
  // Only a request that still waited, and that this refund answers by the page's own rule: a refund that was
  // started before the request was made is no answer to it, and the call's page goes on showing it as open.
  const asked = await tx.select().from(schema.refundRequests).where(and(eq(schema.refundRequests.callId, callId), eq(schema.refundRequests.customerId, customerId), eq(schema.refundRequests.status, "asked")));
  for (const request of asked) if (await isAnswered(request, tx)) await answeredNotice(tx, customerId, request.id);
}

/**
 * To the host, at once: a customer asked for a refund. What the host can do depends on where the money
 * stands: still on hold (with the time by which an answer costs nothing), being decided (under review at
 * Connect, or just being taken), or already taken.
 */
export async function queueRequestEmail(tx: Writer, call: CallRef, request: { id: string; reason: string; note: string }, money: { answerBy: Date } | "being_decided" | "taken"): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const { host, customer } = found;
  const paid = await paidHow(tx, call.id);
  // Written for the host, in her language: the customer is the one who pressed.
  const said = refundEmailSaid(await receiverLanguages(tx).of(host));
  const told = await queueEmail(tx, {
    to: host.email,
    key: `refund-request:${request.id}:host`,
    ...requestEmail(said, { host, customerName: customer.name, startsAt: call.startsAt, reason: request.reason, note: request.note, paid, money, page: results(call) }),
  });
  // On her phones too (plans/45-phone-apps/12-notifications.md): looked at again before it is sent, and not sent once answered.
  if (told) await queueNotice(tx, { to: host.id, kind: "refund_asked", key: `refund-request:${request.id}:host`, aboutId: request.id });
}

/**
 * To the host, once, halfway through their time. `languages`: the helper's round makes one look-up of receivers'
 * languages and hands it to every reminder of the round; without one, this step's own.
 */
export async function queueRequestReminder(tx: Writer, call: CallRef, request: { id: string }, answerBy: Date, languages: ReceiverLanguages = receiverLanguages(tx)): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const paid = await paidHow(tx, call.id);
  // Nothing of a month that is disputed at the bank moves, so there is nothing to hurry for.
  if (paid === "frozen") return;
  const said = refundEmailSaid(await languages.of(found.host));
  await queueEmail(tx, {
    to: found.host.email,
    key: `refund-request:${request.id}:reminder`,
    expiresAt: answerBy,
    ...reminderEmail(said, { host: found.host, customerName: found.customer.name, startsAt: call.startsAt, paid, answerBy, page: results(call) }),
  });
}

/** To the customer: the answer given before the money was taken. */
export async function queueAnswerEmail(tx: Writer, call: CallRef, request: { id: string }, input: { by: "host" | "admin"; lines: AnswerLine[]; message: string | null }): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const who = input.by === "admin" ? APP_NAME : found.hostName;
  // For a call paid from a membership: where what is not charged goes, said as it is.
  const paid = await paidHow(tx, call.id);
  // Written for the customer, in his language: the host (or the founder) is the one who answered.
  const said = refundEmailSaid(await receiverLanguages(tx).of(found.customer));
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund-request:${request.id}:answer`,
    ...answerEmail(said, { customer: found.customer, who, startsAt: call.startsAt, lines: input.lines, paid, message: input.message, page: results(call) }),
  });
  if (told) await answeredNotice(tx, found.customer.id, request.id);
}

/**
 * The app answered a request by itself (plans/77-bad-connection-refund.md, decision 8): both people are
 * told at once, with the reason and the record, in the same words as on the call's page, each in their own
 * language. To the customer under the key of an answer, to the host under the key of the invitation to answer,
 * so that neither can also be sent for this request. On their phones too: the customer's "your request has an
 * answer", and for the host a notice of its own, since nothing waits for her answer.
 */
export async function queueAutoAnswer(tx: Writer, call: CallRef, request: { id: string }, saved: AutoAnswer): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const { host, customer } = found;
  const membership = (await paidHow(tx, call.id)) !== "card";
  const languages = receiverLanguages(tx);
  const shared = { startsAt: call.startsAt, saved, membership, writeTo: SUPPORT_EMAIL, page: results(call), customerName: customer.name };
  const told = await queueEmail(tx, {
    to: customer.email,
    key: `refund-request:${request.id}:answer`,
    ...autoCustomerEmail(refundEmailSaid(await languages.of(customer)), { ...shared, customer, hostName: found.hostName }),
  });
  if (told) await answeredNotice(tx, customer.id, request.id);
  const toldHost = await queueEmail(tx, {
    to: host.email,
    key: `refund-request:${request.id}:host`,
    ...autoHostEmail(refundEmailSaid(await languages.of(host)), { ...shared, host, hostName: host.name, testPage: `${appUrl()}/connection-test` }),
  });
  if (toldHost) await queueNotice(tx, { to: host.id, kind: "refund_decided", key: `refund-decided:${request.id}:host`, aboutId: request.id });
}

/** To the customer: a "no" given after the money was taken, or the request closed by Connect. */
export async function queueClosedEmail(tx: Writer, call: CallRef, request: { id: string }, input: { how: "declined" | "closed"; by: "host" | "admin"; message: string | null }): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const who = input.by === "admin" ? APP_NAME : found.hostName;
  const said = refundEmailSaid(await receiverLanguages(tx).of(found.customer));
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund-request:${request.id}:${input.how}`,
    ...closedEmail(said, { customer: found.customer, how: input.how, who, startsAt: call.startsAt, message: input.message, page: results(call) }),
  });
  if (told) await answeredNotice(tx, found.customer.id, request.id);
}

/** To the customer: a refund has gone through, with the message that came with it. */
export async function queueRefundEmail(tx: Writer, refund: { id: string; paymentId: string; amountCents: number; decidedAs: string; reason: string | null }): Promise<void> {
  const [row] = await tx
    // (The money of the payment too: a refund's line names none of its own, and its amount is written in its payment's. plans/182, part 10.)
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt, currency: schema.payments.currency })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(eq(schema.payments.id, refund.paymentId));
  const found = row ? await peopleOf(tx, row) : null;
  if (!row || !found) return;
  const who = refund.decidedAs === "admin" ? APP_NAME : found.hostName;
  const said = refundEmailSaid(await receiverLanguages(tx).of(found.customer));
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund:${refund.id}`,
    ...refundEmail(said, { customer: found.customer, who, amountCents: refund.amountCents, currency: row.currency, startsAt: row.startsAt, message: refund.reason, page: results(row) }),
  });
  // A refund (or time given back) is also the answer to a request for one that was still open: told once for that request.
  if (told) await answeredNoticeForCall(tx, found.customer.id, row.id);
}

/**
 * The same for a call that was booked from a membership, where nothing is refunded at Stripe by
 * this step: the time goes back into the membership, or, when the member can no longer book from
 * that month, its money is owed back to their card. The email says which is true.
 */
export async function queueTimeBackEmail(tx: Writer, refund: { id: string; paymentId: string; amountCents: number; decidedAs: string; reason: string | null; afterCollection?: boolean }, to: "free" | "card"): Promise<void> {
  const [row] = await tx
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt, currency: schema.payments.currency })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(eq(schema.payments.id, refund.paymentId));
  const found = row ? await peopleOf(tx, row) : null;
  if (!row || !found) return;
  const who = refund.decidedAs === "admin" ? APP_NAME : found.hostName;
  const said = refundEmailSaid(await receiverLanguages(tx).of(found.customer));
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund:${refund.id}`,
    ...timeBackEmail(said, { customer: found.customer, who, amountCents: refund.amountCents, currency: row.currency, startsAt: row.startsAt, to, afterCollection: refund.afterCollection === true, message: refund.reason, page: results(row) }),
  });
  // A refund (or time given back) is also the answer to a request for one that was still open: told once for that request.
  if (told) await answeredNoticeForCall(tx, found.customer.id, row.id);
}
