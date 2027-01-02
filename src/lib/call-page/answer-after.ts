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
 *
 * Everything it says is in the language it is handed (plans/171, part 4, piece 4f); what it refuses with knows
 * its sentence (the area "refund-refusals"), so whoever catches it says it in the reader's language.
 */
import "server-only";
import { giveMoneyBack } from "@/lib/refunds/give-back";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { declineRequest, REFUND_ON_ITS_WAY, refundOnItsWay, RequestError } from "@/lib/refunds/requests";
import { AMOUNT_CHANGED, partialTooMuchRefusal } from "@/lib/refunds/rules";
import { gatherRefund } from "./refund";
import { refundSaid } from "./refund-said";
import { aloneSaid, type Inside } from "@/lib/home/day-names";
import { sureAfterLine } from "./refund-words";
import { gatherResults } from "./results";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What was chosen for one payment. `refundCents`: the amount typed beside "Partial refund". `requestId`: made when the form was shown, so the same form sent twice gives back once. */
export type AfterGiven = { paymentId: string; choice: string; refundCents?: number | null; requestId?: string; /** The most a partial refund could be as her screen showed it (one cent under the whole amount): an answer about another amount is not carried out. */ mostCents?: number | null };
type Line = { paymentId: string; /** What the payment is for, in the reader's words and in English: the question's sentence takes the one of its own language. */ label: Inside; choice: "full" | "less" | "nothing"; /** What goes back of this payment. */ cents: number; /** The money of the payment, in which `cents` is and is written (plans/182, part 10). */ currency: string; requestId: string };

/** The answer checked against what her page shows now. "not_found": not this call's host. "no_longer": the request no longer waits for this kind of answer. */
async function checked(userId: string, callId: string, answers: AfterGiven[], now: Date, language: Language): Promise<{ lines: Line[]; send: string; small: string } | "not_found" | "no_longer"> {
  const results = await gatherResults(userId, callId, now, { founder: false });
  if (!results || results.role !== "host") return "not_found";
  const form = (await gatherRefund(results, now, { founder: false, asking: null, language })).request?.words.after;
  if (!form) return "no_longer";
  // A refund that is on its way may still become the answer: no second one, and no "no", until it is known.
  if (results.request && (await refundOnItsWay(callId, results.request.request.askedAt))) throw new RequestError(REFUND_ON_ITS_WAY);
  // An answer for a payment her page no longer asks about (it can no longer be given back of): nothing is carried
  // out, or what she chose for it would silently fall away and the rest could read as a "no" to everything.
  if (answers.some((one) => !form.charges.some((charge) => charge.paymentId === one.paymentId))) throw new RequestError(REFUND_REFUSALS.noLongerSo);
  const lines = form.charges.map((charge): Line => {
    const given = answers.find((one) => one.paymentId === charge.paymentId);
    if (!given || !["full", "less", "nothing"].includes(given.choice)) throw new RequestError(REFUND_REFUSALS.chooseEach);
    const choice = given.choice as Line["choice"];
    const currency = results.payments.find((payment) => payment.id === charge.paymentId)?.currency ?? results.call.currency;
    // What is paid of it is no longer what her screen showed: a full or partial refund would be of another amount.
    if (choice !== "full" && typeof given.mostCents === "number" && given.mostCents !== charge.lessMostCents) throw new RequestError(AMOUNT_CHANGED);
    let cents = choice === "nothing" ? charge.fullCents : 0;
    if (choice === "less") {
      cents = given.refundCents ?? NaN;
      // An amount is never rounded.
      if (!Number.isInteger(cents) || cents < 1) throw new RequestError(REFUND_REFUSALS.typeAmount);
      if (cents > charge.lessMostCents) throw partialTooMuchRefusal(charge.lessMostCents, currency);
    }
    return { paymentId: charge.paymentId, label: charge.label, choice, cents, currency, requestId: given.requestId ?? "" };
  });
  return { lines, send: form.send, small: form.small };
}

/** The question the phone app asks once more before the answer is sent, with the amounts as the server read them. It only reads. */
export async function afterQuestion(person: { id: string }, callId: string, answers: AfterGiven[], now: Date, language: Language = ENGLISH): Promise<{ title: string; words: string; yes: string; no: string } | "not_found" | "no_longer"> {
  const found = await checked(person.id, callId, answers, now, language);
  if (found === "not_found" || found === "no_longer") return found;
  const said = refundSaid(language);
  return { title: said.terms.sureAnswerTitle, words: `${found.lines.map((line) => sureAfterLine(line.label, line.choice, line.cents, said, line.currency)).join("\n")}\n\n${found.small}`, yes: found.send, no: said.refund.sureNo };
}

/**
 * The answer is carried out. "said": `words` says what the record says. "refused": nothing more was given back, and
 * `words` says why. "not_known": a refund was asked for and what came of it cannot be told yet. For an answer that
 * could not be given at all it throws the refusal (`RequestError`), and nothing was changed.
 */
export async function answerAfterCharge(input: { callId: string; userId: string; answers: AfterGiven[]; message: string; now?: Date; /** The language of whoever pressed: `words` is said in it. English without. */ language?: Language }): Promise<{ is: "said" | "refused" | "not_known" | "not_found"; words: string }> {
  const language = input.language ?? ENGLISH;
  const { refund, refusals } = refundSaid(language);
  const found = await checked(input.userId, input.callId, input.answers, input.now ?? new Date(), language);
  if (found === "not_found") return { is: "not_found", words: refusals.onlyHostAnswers };
  if (found === "no_longer") return { is: "refused", words: refusals.noLongerSo };
  const back = found.lines.filter((line) => line.cents > 0);
  if (back.length === 0) {
    await declineRequest({ callId: input.callId, by: input.userId, as: "host", message: input.message });
    return { is: "said", words: refund.declineSaved };
  }
  // The form's own numbers, as the server made them when it showed the form: anything else is not a form of ours.
  if (back.some((line) => !UUID.test(line.requestId))) return { is: "refused", words: refusals.noLongerSo };
  const said: string[] = [];
  for (const line of back) {
    // The first refund that goes through is the answer to the request (`isAnswered`); a payment answered with "No refund" is left as it is.
    const done = await giveMoneyBack({ callId: input.callId, paymentId: line.paymentId, userId: input.userId, adminLogin: false, amount: (line.cents / 100).toFixed(2), reason: input.message, requestId: line.requestId, language, answersRequest: true });
    // With several payments, each sentence names its own. The label stands before a colon like a row's label, so it
    // is the reader's as it is: "{label}: {said}" holds no word, a translation of it reads the same as the English,
    // and asking whether it still waits would keep the label English for good.
    said.push(back.length > 1 ? say(refund.paymentSaid, { label: aloneSaid(line.label), said: done.words }, language) : done.words);
    if (done.is !== "said") return { is: done.is === "not_known" ? "not_known" : "refused", words: said.join(" ") };
  }
  return { is: "said", words: said.join(" ") };
}
