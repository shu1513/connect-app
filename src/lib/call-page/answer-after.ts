/**
 * The host's answer to a refund request AFTER the money was taken, from the one box (the founder,
 * 24 December 2026: a "No refund" button in one box and the refund form in another were not
 * understood). For each payment she can still give back of: "Full refund", "Partial refund" with
 * the amount, or "No refund"; one message; one button.
 *
 * Nothing new happens to money here. A refund of a payment is the step behind the payment's own
 * form (`giveMoneyBack`, which holds every limit), and "No refund" for all of them is
 * `declineRequest`. Which payments are asked about, and how much each can give back, is what the
 * page itself shows her at that moment (`gatherRefund`): an answer about anything else is refused.
 */
import "server-only";
import { giveMoneyBack } from "@/lib/refunds/give-back";
import { declineRequest, RequestError } from "@/lib/refunds/requests";
import { gatherRefund } from "./refund";
import { REFUND_WORDS } from "./refund-words";
import { gatherResults } from "./results";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What was chosen for one payment. `refundCents`: the amount typed beside "Partial refund". `requestId`: made when the form was shown, so the same form sent twice gives back once. */
export type AfterGiven = { paymentId: string; choice: string; refundCents?: number | null; requestId?: string };
type Line = { paymentId: string; label: string; choice: "full" | "less" | "nothing"; /** What goes back of this payment. */ cents: number; requestId: string };

/** The answer checked against what her page shows now. "not_found": not this call's host. "no_longer": the request no longer waits for this kind of answer. */
async function checked(userId: string, callId: string, answers: AfterGiven[], now: Date): Promise<{ lines: Line[]; send: string; small: string } | "not_found" | "no_longer"> {
  const results = await gatherResults(userId, callId, now, { founder: false });
  if (!results || results.role !== "host") return "not_found";
  const form = (await gatherRefund(results, now, { founder: false, asking: null })).request?.words.after;
  if (!form) return "no_longer";
  const lines = form.charges.map((charge): Line => {
    const given = answers.find((one) => one.paymentId === charge.paymentId);
    if (!given || !["full", "less", "nothing"].includes(given.choice)) throw new RequestError("Choose an answer for each charge.");
    const choice = given.choice as Line["choice"];
    let cents = choice === "nothing" ? charge.fullCents : 0;
    if (choice === "less") {
      cents = given.refundCents ?? NaN;
      // An amount is never rounded.
      if (!Number.isInteger(cents) || cents < 1) throw new RequestError("Type how much to refund.");
      if (cents > charge.lessMostCents) throw new RequestError(charge.lessOver);
    }
    return { paymentId: charge.paymentId, label: charge.label, choice, cents, requestId: given.requestId ?? "" };
  });
  return { lines, send: form.send, small: form.small };
}

/** The question the phone app asks once more before the answer is sent, with the amounts as the server read them. It only reads. */
export async function afterQuestion(person: { id: string }, callId: string, answers: AfterGiven[], now: Date): Promise<{ title: string; words: string; yes: string; no: string } | "not_found" | "no_longer"> {
  const found = await checked(person.id, callId, answers, now);
  if (found === "not_found" || found === "no_longer") return found;
  return { title: REFUND_WORDS.sureAnswerTitle, words: `${found.lines.map((line) => REFUND_WORDS.sureAfterLine(line.label, line.choice, line.cents)).join("\n")}\n\n${found.small}`, yes: found.send, no: REFUND_WORDS.sureNo };
}

/**
 * The answer is carried out. "said": `words` says what the record says. "refused": nothing more was given back, and
 * `words` says why. "not_known": a refund was asked for and what came of it cannot be told yet. For an answer that
 * could not be given at all it throws the refusal (`RequestError`), and nothing was changed.
 */
export async function answerAfterCharge(input: { callId: string; userId: string; answers: AfterGiven[]; message: string; now?: Date }): Promise<{ is: "said" | "refused" | "not_known" | "not_found"; words: string }> {
  const found = await checked(input.userId, input.callId, input.answers, input.now ?? new Date());
  if (found === "not_found") return { is: "not_found", words: "Only the host of this call can answer." };
  if (found === "no_longer") return { is: "refused", words: REFUND_WORDS.noLongerSo };
  const back = found.lines.filter((line) => line.cents > 0);
  if (back.length === 0) {
    await declineRequest({ callId: input.callId, by: input.userId, as: "host", message: input.message });
    return { is: "said", words: REFUND_WORDS.declineSaved };
  }
  // The form's own numbers, as the server made them when it showed the form: anything else is not a form of ours.
  if (back.some((line) => !UUID.test(line.requestId))) return { is: "refused", words: REFUND_WORDS.noLongerSo };
  const said: string[] = [];
  for (const line of back) {
    // The first refund that goes through is the answer to the request (`isAnswered`); a payment answered with "No refund" is left as it is.
    const done = await giveMoneyBack({ callId: input.callId, paymentId: line.paymentId, userId: input.userId, adminLogin: false, amount: (line.cents / 100).toFixed(2), reason: input.message, requestId: line.requestId });
    // With several payments, each sentence names its own.
    said.push(back.length > 1 ? `${line.label}: ${done.words}` : done.words);
    if (done.is !== "said") return { is: done.is === "not_known" ? "not_known" : "refused", words: said.join(" ") };
  }
  return { is: "said", words: said.join(" ") };
}
