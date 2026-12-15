/**
 * The emails around a refund request and a refund. Each is written in the
 * same database step as the thing it reports (see queueEmail), so none is
 * lost or sent twice.
 */
import { queueNotice } from "@/lib/notifications/phone-notices";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { whenFor } from "@/lib/booking/emails";
import { queueEmail } from "@/lib/email";
import { isAnswered } from "./requests";
import { moneyText } from "@/lib/format";
import { autoNotice, type AutoAnswer } from "@/lib/quality-member/words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { APP_NAME } from "@/lib/home/app-name";

type Writer = Pick<typeof db, "insert" | "select">;
type Person = { id: string; name: string; email: string; timeZone: string | null };

const money = moneyText;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** The host and the customer of a call, with the host's name as customers know it. */
async function peopleOf(tx: Writer, call: { hostId: string; customerId: string }): Promise<{ host: Person; customer: Person; hostName: string } | null> {
  const rows = await tx
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone })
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
const quoted = (label: string, text: string | null | undefined) => (text?.trim() ? `\n${label}\n"${text.trim()}"\n` : "");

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
  const how = await paidHow(tx, call.id);
  const deadline =
    how === "frozen"
      ? `This call was paid from the customer's membership, and that month's payment is frozen because of a dispute at their bank. While it is frozen, nothing of that month moves. You can answer on the call's page; your answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.`
      : how === "membership"
        ? money === "taken"
          ? "This call was paid from the customer's membership, and its time has already been used. You can give time back, or say no."
          : money === "being_decided"
            ? `This call was paid from the customer's membership. What it uses is still being decided (its record is under review at ${APP_NAME}), so there is nothing for you to answer yet. The call's page shows when there is.`
            : `This call was paid from the customer's membership, and nothing has been used for it yet. If you answer by ${whenFor(host, money.answerBy)}, you can charge in full, charge less, or charge nothing; what you do not charge goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used, and you can still give time back.`
        : money === "taken"
          ? "The money for this call has already been taken. You can give a refund, or say no."
          : money === "being_decided"
            ? `The charge for this call is still being decided (its record is under review at ${APP_NAME}, or the money is just being taken), so there is nothing for you to answer yet. The call's page shows when there is.`
            : `The money for this call has not been taken yet. If you answer by ${whenFor(host, money.answerBy)}, you can charge in full, charge less, or charge nothing, and no card fee is lost. After that the full amount is taken, and you can still give a refund.`;
  const told = await queueEmail(tx, {
    to: host.email,
    key: `refund-request:${request.id}:host`,
    subject: `${customer.name} asked for a refund`,
    text: `${customer.name} asked for a refund for your call on ${whenFor(host, call.startsAt)}.\n\nReason: ${request.reason === "connection" ? "The connection was bad." : "Something else."}\n${quoted("What they wrote:", request.note)}\n${deadline}\n\nYou cannot collect the money for this call until you have answered.\n\nAnswer here:\n${results(call)}\n`,
  });
  // On her phones too (plans/45-phone-apps/12-notifications.md): looked at again before it is sent, and not sent once answered.
  if (told) await queueNotice(tx, { to: host.id, kind: "refund_asked", key: `refund-request:${request.id}:host`, aboutId: request.id });
}

/** To the host, once, halfway through their time. */
export async function queueRequestReminder(tx: Writer, call: CallRef, request: { id: string }, answerBy: Date): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const how = await paidHow(tx, call.id);
  // Nothing of a month that is disputed at the bank moves, so there is nothing to hurry for.
  if (how === "frozen") return;
  const what =
    how === "membership"
      ? `If you answer by ${whenFor(found.host, answerBy)}, you can still charge less or nothing, and what you do not charge goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used.`
      : `If you answer by ${whenFor(found.host, answerBy)}, you can still charge less or nothing without a card fee being lost. After that the full amount is taken.`;
  await queueEmail(tx, {
    to: found.host.email,
    key: `refund-request:${request.id}:reminder`,
    expiresAt: answerBy,
    subject: `A refund request is waiting for your answer`,
    text: `${found.customer.name} asked for a refund for your call on ${whenFor(found.host, call.startsAt)}, and you have not answered yet.\n\n${what}\n\nAnswer here:\n${results(call)}\n`,
  });
}

export type AnswerLine = { label: string; choice: "full" | "less" | "nothing"; maxCents: number | null };

/** To the customer: the answer given before the money was taken. */
export async function queueAnswerEmail(tx: Writer, call: CallRef, request: { id: string }, input: { by: "host" | "admin"; lines: AnswerLine[]; message: string | null }): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const who = input.by === "admin" ? APP_NAME : found.hostName;
  const said = (line: AnswerLine) =>
    line.choice === "nothing" ? "nothing is charged" : line.choice === "less" ? `no more than ${money(line.maxCents ?? 0)} is charged` : "the charge stays as the call's record gives it";
  const lines = input.lines.length === 1 ? `Answer: ${said(input.lines[0])}.` : input.lines.map((line) => `- ${line.label}: ${said(line)}.`).join("\n");
  // For a call paid from a membership: where what is not charged goes, said as it is.
  const how = await paidHow(tx, call.id);
  const membership =
    how === "frozen"
      ? `\nThis call was paid from your membership, and that month's payment is frozen because of a dispute at your bank. While it is frozen, nothing of that month moves. The answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.\n`
      : how === "membership"
        ? "\nThis call was paid from your membership. What is not charged goes back to your membership as time, or to your card once that month can no longer be booked from.\n"
        : "";
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund-request:${request.id}:answer`,
    subject: `${who} answered your refund request`,
    text: `${who} answered your refund request for the call on ${whenFor(found.customer, call.startsAt)}.\n\n${lines}\n${membership}${quoted(`Message from ${who}:`, input.message)}\nThe exact amount is on the call's page:\n${results(call)}\n`,
  });
  if (told) await answeredNotice(tx, found.customer.id, request.id);
}

/**
 * The app answered a request by itself (plans/77-bad-connection-refund.md, decision 8): both people are
 * told at once, with the reason and the record, in the same words as on the call's page. To the customer
 * under the key of an answer, to the host under the key of the invitation to answer, so that neither can
 * also be sent for this request. On their phones too: the customer's "your request has an answer", and
 * for the host a notice of its own, since nothing waits for her answer.
 */
export async function queueAutoAnswer(tx: Writer, call: CallRef, request: { id: string }, saved: AutoAnswer): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const { host, customer } = found;
  const membership = (await paidHow(tx, call.id)) !== "card";
  const lines = (role: "host" | "customer") => autoNotice({ role, names: { host: role === "customer" ? found.hostName : host.name, customer: customer.name }, saved, membership, writeTo: SUPPORT_EMAIL }).join("\n\n");
  const told = await queueEmail(tx, {
    to: customer.email,
    key: `refund-request:${request.id}:answer`,
    subject: "Your refund request was answered: this call is not charged",
    text: `About your call with ${found.hostName} on ${whenFor(customer, call.startsAt)}.\n\n${lines("customer")}\n\nThe call's page:\n${results(call)}\n`,
  });
  if (told) await answeredNotice(tx, customer.id, request.id);
  const toldHost = await queueEmail(tx, {
    to: host.email,
    key: `refund-request:${request.id}:host`,
    subject: `${APP_NAME}'s app decided a refund request: your call with ${customer.name} is not charged`,
    text: `About your call with ${customer.name} on ${whenFor(host, call.startsAt)}.\n\n${lines("host")}\n\nThe call's page:\n${results(call)}\n\nTest your connection:\n${appUrl()}/connection-test\n`,
  });
  if (toldHost) await queueNotice(tx, { to: host.id, kind: "refund_decided", key: `refund-decided:${request.id}:host`, aboutId: request.id });
}

/** To the customer: a "no" given after the money was taken, or the request closed by Connect. */
export async function queueClosedEmail(tx: Writer, call: CallRef, request: { id: string }, input: { how: "declined" | "closed"; by: "host" | "admin"; message: string | null }): Promise<void> {
  const found = await peopleOf(tx, call);
  if (!found) return;
  const who = input.by === "admin" ? APP_NAME : found.hostName;
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund-request:${request.id}:${input.how}`,
    subject: input.how === "declined" ? `${who} answered your refund request` : "Your refund request was closed",
    text: `${input.how === "declined" ? `${who} answered your refund request for the call on ${whenFor(found.customer, call.startsAt)}: no refund is given.` : `${APP_NAME} closed your refund request for the call on ${whenFor(found.customer, call.startsAt)}. No refund is given through this request.`}\n${quoted(`Message from ${who}:`, input.message)}\nThe call's page:\n${results(call)}\n`,
  });
  if (told) await answeredNotice(tx, found.customer.id, request.id);
}

/** To the customer: a refund has gone through, with the message that came with it. */
export async function queueRefundEmail(tx: Writer, refund: { id: string; paymentId: string; amountCents: number; decidedAs: string; reason: string | null }): Promise<void> {
  const [row] = await tx
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(eq(schema.payments.id, refund.paymentId));
  const found = row ? await peopleOf(tx, row) : null;
  if (!row || !found) return;
  const who = refund.decidedAs === "admin" ? APP_NAME : found.hostName;
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund:${refund.id}`,
    subject: `A refund of ${money(refund.amountCents)} is on its way to you`,
    text: `${who} refunded ${money(refund.amountCents)} for your call on ${whenFor(found.customer, row.startsAt)}. Your bank usually shows it within 5 to 10 days.\n${quoted(`Message from ${who}:`, refund.reason)}\nThe call's page:\n${results(row)}\n`,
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
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(eq(schema.payments.id, refund.paymentId));
  const found = row ? await peopleOf(tx, row) : null;
  if (!row || !found) return;
  const who = refund.decidedAs === "admin" ? APP_NAME : found.hostName;
  const amount = money(refund.amountCents);
  const when = whenFor(found.customer, row.startsAt);
  const told = await queueEmail(tx, {
    to: found.customer.email,
    key: `refund:${refund.id}`,
    subject: to === "free" ? `${amount} of membership time is back in your membership` : `${amount} of your membership will be paid back to your card`,
    text:
      (to === "free"
        ? `${who} gave back ${amount} of the membership time your call on ${when} used. It is back in your membership and can be booked again until your month ends.`
        : refund.afterCollection
          ? // Given back after the host had collected (plans/50-part-2-member-time-owed-back.md): to the card, also while the month can still be booked from.
            `${who} gave back ${amount} of the membership time your call on ${when} used. The money for it is paid back to your card (it does not go back into your membership). Once it is sent, your bank usually shows it within 5 to 10 days.`
          : `${who} gave back ${amount} of the membership time your call on ${when} used. That month can no longer be booked from, so the money is paid back to your card. Your bank usually shows it within 5 to 10 days.`) +
      `\n${quoted(`Message from ${who}:`, refund.reason)}\nThe call's page:\n${results(row)}\n`,
  });
  // A refund (or time given back) is also the answer to a request for one that was still open: told once for that request.
  if (told) await answeredNoticeForCall(tx, found.customer.id, row.id);
}
