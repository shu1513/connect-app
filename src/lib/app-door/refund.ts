/**
 * A refund after a call, for the phone app (plans/45-phone-apps/10b-refunds.md): what the
 * website's results page says about it to one of the call's two people, from the very same
 * reading (src/lib/call-page/refund.ts) and with the very same sentences
 * (src/lib/call-page/refund-words.ts).
 *
 * The answer is built field by field. No account id travels. Always read as "not the founder":
 * nobody decides in a host's place through the app, and nothing here closes a request. Words a
 * person at Connect typed are not sent: a fixed sentence says where to read them.
 *
 * Every sentence is said in the asker's language, which each address hands in (plans/171, part 4, piece 4f).
 */
import { autoNoticeOutFor } from "@/lib/refunds/auto-notice";
import "server-only";
import { randomUUID } from "node:crypto";
import { gatherRefund } from "@/lib/call-page/refund";
import { refundSaid } from "@/lib/call-page/refund-said";
import { notConfirmed, refundLineWords, sureAnswerLine, sureDecline, type RecordWords } from "@/lib/call-page/refund-words";
import { gatherResults } from "@/lib/call-page/results";
import { receiptSaid } from "@/lib/call-page/receipt-said";
import { receiptWords } from "@/lib/call-page/results-words";
import type { Language } from "@/lib/home/languages";
import { checkedAnswer, MESSAGE_MAX, NOTE_MAX, type GivenAnswer } from "@/lib/refunds/requests";
import type { AppRefund, AppRefundLook, AppRefundRecord, AppRefundStep } from "./types";

type Question = NonNullable<AppRefundStep["ask"]>;

const recordFor = (record: RecordWords): AppRefundRecord => ({ title: record.title, about: record.about, unknown: record.unknown, source: record.source, gradesTitle: record.gradesTitle, columns: record.columns, rows: record.rows, connections: record.connections });

/** The shared reading of one call for one of its two people; null for anyone else, whether or not the call exists. */
async function read(person: { id: string }, callId: string, now: Date, language: Language, asking: string | null = null) {
  // Never as the founder: the founder's view of a call that is not her own stays on the website.
  const results = await gatherResults(person.id, callId, now, { founder: false });
  if (!results || results.role === "admin") return null;
  return { results, role: results.role, refund: await gatherRefund(results, now, { founder: false, asking, app: true, language }) };
}

/** What a call's results say about a refund, for one of its two people. It only reads. */
export async function refundFor(person: { id: string }, callId: string, now: Date, language: Language): Promise<AppRefund | null> {
  const found = await read(person, callId, now, language);
  const said = refundSaid(language);
  if (!found) return null;
  const { results, role, refund } = found;
  const { ask, request } = refund;
  const answer = request?.words.answer ?? null;
  const decline = request?.words.decline ?? null;
  const after = request?.words.after ?? null;
  // Each payment as its receipt is headed, with the lines of what was given back. (The fee and the host's share are not asked for here.)
  const receiptSentences = receiptSaid(language);
  const receipts = results.receipts.map((receipt) => ({ ...receipt, words: receiptWords({ ...receipt, role, memberCall: results.payment?.kind === "member_call", billing: results.call.billing, split: { feeCents: 0, hostShareCents: 0 } }, receiptSentences) }));

  // Her home row for an automatic answer is still out: the app reports when the answer has been on her screen (plans/177, part 1).
  const autoNotice = role === "host" && request?.words.decided ? await autoNoticeOutFor(person.id, results.call.id) : false;

  return {
    id: results.call.id,
    role,
    ask: ask ? { title: ask.words.title, intro: ask.words.intro, reasons: ask.words.reasons.map((one) => ({ ...one, record: one.reason === "connection" })), noteMax: NOTE_MAX, send: ask.words.send, no: ask.words.no } : null,
    request: request
      ? {
          title: request.words.title,
          asked: request.words.asked,
          note: request.words.note,
          decided: request.words.decided,
          ...(autoNotice ? { autoNotice: true as const } : {}),
          message: request.words.message,
          standing: request.words.standing?.words ?? null,
          record: request.record ? recordFor(request.record) : null,
          recordGone: request.recordGone,
          answer: answer ? { intro: answer.intro, messageLabel: answer.messageLabel, messageMax: MESSAGE_MAX, send: answer.send, small: answer.small } : null,
          // The one box after the money was taken. Each refund's own number is made here, as the website makes it when it draws the form.
          after: after
            ? {
                intro: after.intro,
                charges: after.charges.map((charge) => ({ paymentId: charge.paymentId, legend: charge.legend, full: charge.full, less: charge.less, lessField: charge.lessField, nothing: charge.nothing, lessMostCents: charge.lessMostCents, lessOver: charge.lessOver, requestId: randomUUID() })),
                messageLabel: after.messageLabel,
                messageMax: MESSAGE_MAX,
                send: after.send,
                small: after.small,
              }
            : null,
          decline: decline ? { ...decline, messageMax: MESSAGE_MAX } : null,
        }
      : null,
    // What can be done with a payment is the host's alone: a customer's answer names no payment.
    payments:
      role !== "host"
        ? []
        : receipts.map((receipt) => {
            const { payment } = receipt;
            const back = refund.giveBack.get(payment.id);
            const charge = answer?.charges.find((one) => one.paymentId === payment.id);
            // Before the money is taken she chooses what to charge; after, what to give back. Never both for one payment.
            const moment = payment.status === "held" ? "before" : payment.status === "charged" ? "after" : null;
            return {
              paymentId: payment.id,
              title: receipt.words.title,
              moment,
              charge: moment === "before" && charge ? { legend: charge.legend, full: charge.full, less: charge.less, lessField: charge.lessField, lessHint: charge.lessHint, nothing: charge.nothing, lessMostCents: charge.lessMostCents, lessOver: charge.lessOver } : null,
              // The form's own id is made here, as the website makes it when it draws the form.
              giveBack: moment === "after" && back?.form ? { open: back.form.open, label: back.form.label, messageLabel: back.form.messageLabel, messageMax: MESSAGE_MAX, button: back.form.button, hint: back.form.hint, requestId: randomUUID() } : null,
              collected: moment === "after" ? (back?.collected ?? null) : null,
            };
          }),
    // The message that went with something given back is read by both, as on the website's page: the host's as
    // she wrote it, Connect's as the sentence that says where to read it.
    givenBack: receipts.flatMap((receipt) =>
      receipt.refunds.flatMap((one) => {
        const line = receipt.words.refunds.find((written) => written.id === one.id);
        return line && one.reason ? [refundLineWords(line.words, one, true, said)] : [];
      }),
    ),
    notConfirmed: notConfirmed(true, said),
    refundNotKnown: said.refund.refundNotKnown,
    lookAgain: said.refund.lookAgain,
  };
}

/**
 * The call's connection record as it stands now, for the customer who is about to ask because of
 * the connection, with the mark of exactly this record. Null for anyone else, and once a request
 * exists or the time to ask is over. It only reads.
 */
export async function refundRecordFor(person: { id: string }, callId: string, now: Date, language: Language): Promise<AppRefundLook | null> {
  const found = await read(person, callId, now, language, "connection");
  const ask = found?.refund.ask;
  if (!ask?.record) return null;
  return { record: recordFor(ask.record.words), seen: ask.record.seen };
}

/**
 * The question the app asks once more before a host's answer is sent, worded from what she chose
 * and from what the server shows her now. "not_found" for anyone but the call's host; "no_longer"
 * when the request is no longer waiting for this kind of answer. For an answer that could not be
 * saved it throws the refusal the saving itself would give (`checkedAnswer`). It only reads.
 */
export async function answerQuestion(person: { id: string }, callId: string, answers: GivenAnswer[], now: Date, language: Language): Promise<Question | "not_found" | "no_longer"> {
  const found = await read(person, callId, now, language);
  const said = refundSaid(language);
  if (!found || found.role !== "host") return "not_found";
  const form = found.refund.request?.words.answer;
  const open = found.results.request?.open ?? [];
  if (!form || open.length === 0) return "no_longer";
  const lines = open.map((payment) => {
    const { choice, maxCents } = checkedAnswer(payment, answers, found.results.toBeCharged.get(payment.id) ?? null);
    // (Each amount in the money of its payment: plans/182, part 10.)
    return sureAnswerLine(form.charges.find((one) => one.paymentId === payment.id)?.label ?? "", choice, maxCents, found.results.toBeCharged.get(payment.id) ?? null, said, payment.currency);
  });
  return { title: said.terms.sureAnswerTitle, words: `${lines.join("\n")}\n\n${form.small}`, yes: form.send, no: said.refund.sureNo };
}

/** The same for "no refund", after the money was taken. */
export async function declineQuestion(person: { id: string }, callId: string, now: Date, language: Language): Promise<Question | "not_found" | "no_longer"> {
  const found = await read(person, callId, now, language);
  const said = refundSaid(language);
  if (!found || found.role !== "host") return "not_found";
  const form = found.refund.request?.words.decline;
  if (!form) return "no_longer";
  return { title: said.terms.sureDeclineTitle, words: sureDecline(found.refund.names.customer, said), yes: form.button, no: said.refund.sureNo };
}
