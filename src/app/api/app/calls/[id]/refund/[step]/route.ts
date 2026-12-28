import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { answerQuestion, declineQuestion, refundRecordFor } from "@/lib/app-door/refund";
import { afterQuestion, answerAfterCharge, type AfterGiven } from "@/lib/call-page/answer-after";
import type { AppRefundAsked, AppRefundStep } from "@/lib/app-door/types";
import { refundSaid } from "@/lib/call-page/refund-said";
import { giveBackButton, sureGiveBack, sureGiveBackTitle } from "@/lib/call-page/refund-words";
import { giveMoneyBack } from "@/lib/refunds/give-back";
import type { Language } from "@/lib/home/languages";
import { isRefusal } from "@/lib/home/refusal";
import { answerRequest, askForRefund, CALL_NOT_FOUND, declineRequest, RequestError, typedCents, type GivenAnswer } from "@/lib/refunds/requests";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * "It cannot be told just now what became of this step": said as the server not being reached (no answer of the
 * door's at all), never as a refusal and never as done, like the other steps of a call (../../[step]/route.ts).
 * The app then says so in the sentence it was sent beforehand, and reads everything again.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/**
 * A refusal of one of the request's own steps: for anyone but the right person of this call there is no such call.
 * Which refusal it is, is asked by its name, never by its English text (plans/171, part 4, piece 4a). Every other
 * says its own sentence in the asker's language (piece 4f).
 */
function refusalOf(error: RequestError, language: Language): Response {
  return isRefusal(error, CALL_NOT_FOUND) ? notFound(language) : refuseWith("not_valid", error, language);
}

/** "Not found", in the asker's language. */
const notFound = (language: Language): Response => refuse("not_found", undefined, undefined, language);

/** Never the error itself: it can carry what a person typed. Only what kind of error it was. */
function logged(what: string, error: unknown): void {
  console.error(`[refunds] ${what}, from the app (${error instanceof Error ? error.name : "unknown error"})`);
}

/**
 * GET /api/app/calls/[id]/refund/record: the call's connection record as it stands now, for the
 * customer who is about to ask for a refund because of the connection, with the mark of exactly
 * this record, which goes back with the request (plans/45-phone-apps/10b-refunds.md, decision 5).
 * For nobody else, and no longer once a request exists or the time to ask is over. It only reads.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/refund/[step]">) {
  const { id, step } = await ctx.params;
  if (step !== "record") {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : notFound(anyone.language);
  }
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const body = await refundRecordFor(asked.person!, id, new Date(), asked.language);
  return body ? answer(body) : notFound(asked.language);
}

/**
 * A refund after a call, from the phone app (plans/45-phone-apps/10b-refunds.md), on the very
 * functions the website's results page uses:
 *
 *   POST /api/app/calls/[id]/refund/ask        { reason, note, seen }: the customer asks (`askForRefund`). For
 *                                              the reason "connection", `seen` is the mark that came with the
 *                                              record; if the record has changed, nothing is sent
 *   POST /api/app/calls/[id]/refund/answer     { answers: [{ paymentId, choice, max }], message, sure }: the host's
 *                                              answer BEFORE the money is taken: what to charge for each charge,
 *                                              in full, less (`max`, in dollars, as typed) or nothing
 *                                              (`answerRequest`)
 *   POST /api/app/calls/[id]/refund/answer-after { answers: [{ paymentId, choice, max, requestId }], message, sure }:
 *                                              the host's answer AFTER the money was taken, from the one box: for
 *                                              each payment a full refund, a partial one (`max`, in dollars, as
 *                                              typed) or none (`answerAfterCharge`)
 *   POST /api/app/calls/[id]/refund/decline    { message, sure }: "no refund", AFTER the money was taken
 *                                              (`declineRequest`); what an app built before the one box sends
 *   POST /api/app/calls/[id]/refund/give-back  { paymentId, amount, message, requestId, sure }: the host gives
 *                                              back all or part of a payment, AFTER its money was taken, with or
 *                                              without a request (`giveMoneyBack`, the step behind the website's
 *                                              refund form)
 *
 * Who is asking comes from the sign-in, and whoever decides, decides as the host of this very call: no step
 * here answers, declines or refunds "as admin" for anyone, nothing here closes a request, and nothing is given
 * back after the host has collected. A call that does not exist, one that is somebody else's, and a step that
 * is the other person's are the same "not found".
 *
 * The steps about money are asked once more. Sent without `sure`, a step changes nothing and answers
 * with the question to ask, in which the amounts are named as the server read them. Only sent again with
 * `sure: true` is it carried out. An amount is sent as it was typed and read here, the one way the website's
 * forms are read; every limit is the money function's own.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/calls/[id]/refund/[step]">) {
  const { id, step } = await ctx.params;
  if (step !== "ask" && step !== "answer" && step !== "answer-after" && step !== "decline" && step !== "give-back") {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : notFound(anyone.language);
  }
  // Also for a paused person, as on the website's results page.
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  // Everything this address says is said in the asker's language (plans/171, part 4, piece 4f).
  const { language } = asked;
  const refundWords = refundSaid(language);
  if (!UUID.test(id)) return notFound(language);
  const body: unknown = await request.json().catch(() => null);
  const sent = (body !== null && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const sure = sent.sure === true;

  if (step === "ask") {
    try {
      // Only the call's customer can ask, once, and only while the server's own time for it runs.
      const outcome = await askForRefund({ callId: id, customerId: me.id, reason: text(sent.reason), note: text(sent.note), seen: text(sent.seen) || null });
      // What is sent is what was seen: with a record that changed meanwhile nothing was sent, and the app shows it again.
      const done: AppRefundAsked = outcome === "changed" ? { state: "changed", notice: refundWords.refund.recordChanged } : { state: "sent", notice: outcome === "answered" ? refundWords.refund.answeredAtOnce : refundWords.refund.sent };
      return answer(done);
    } catch (error) {
      if (error instanceof RequestError) return refusalOf(error, language);
      logged(`asking failed for call ${id}`, error);
      return notKnown();
    }
  }

  if (step === "answer") {
    // (`max` is the amount she typed beside the middle choice. Since 24 December 2026 that choice is "Partial refund"
    // and the amount is how much goes back; the words on her screen are the server's, so an app from before reads the same.)
    const answers: GivenAnswer[] = (Array.isArray(sent.answers) ? sent.answers : []).flatMap((one: unknown) => {
      const given = (one !== null && typeof one === "object" ? one : {}) as Record<string, unknown>;
      return typeof given.paymentId === "string" && typeof given.choice === "string" ? [{ paymentId: given.paymentId, choice: given.choice, refundCents: typedCents(typeof given.max === "string" ? given.max : null), mostCents: typeof given.most === "number" && Number.isInteger(given.most) ? given.most : null }] : [];
    });
    try {
      if (!sure) {
        const question = await answerQuestion(me, id, answers, new Date(), language);
        if (question === "not_found") return notFound(language);
        if (question === "no_longer") return refuse("not_valid", refundWords.refusals.noLongerSo, undefined, language);
        const toAsk: AppRefundStep = { ask: question, notice: null };
        return answer(toAsk);
      }
      // As the host of this very call, and as nobody else: for anyone but her there is no such call.
      await answerRequest({ callId: id, by: me.id, as: "host", answers, message: text(sent.message) });
      const done: AppRefundStep = { ask: null, notice: refundWords.refund.answerSaved };
      return answer(done);
    } catch (error) {
      if (error instanceof RequestError) return refusalOf(error, language);
      logged(`answering failed for call ${id}`, error);
      return notKnown();
    }
  }

  if (step === "answer-after") {
    const answers: AfterGiven[] = (Array.isArray(sent.answers) ? sent.answers : []).flatMap((one: unknown) => {
      const given = (one !== null && typeof one === "object" ? one : {}) as Record<string, unknown>;
      return typeof given.paymentId === "string" && typeof given.choice === "string" ? [{ paymentId: given.paymentId, choice: given.choice, refundCents: typedCents(typeof given.max === "string" ? given.max : null), requestId: text(given.requestId), mostCents: typeof given.most === "number" && Number.isInteger(given.most) ? given.most : null }] : [];
    });
    try {
      if (!sure) {
        const question = await afterQuestion(me, id, answers, new Date(), language);
        if (question === "not_found") return notFound(language);
        if (question === "no_longer") return refuse("not_valid", refundWords.refusals.noLongerSo, undefined, language);
        const toAsk: AppRefundStep = { ask: question, notice: null };
        return answer(toAsk);
      }
      // As the host of this very call, and as nobody else.
      const done = await answerAfterCharge({ callId: id, userId: me.id, answers, message: text(sent.message), language });
      if (done.is === "not_found") return notFound(language);
      if (done.is === "refused") return refuse("not_valid", done.words, undefined, language);
      // A refund was asked for, and what came of it cannot be told yet: neither given back nor refused.
      if (done.is === "not_known") return notKnown();
      const said: AppRefundStep = { ask: null, notice: done.words };
      return answer(said);
    } catch (error) {
      if (error instanceof RequestError) return refusalOf(error, language);
      logged(`answering after the charge failed for call ${id}`, error);
      return notKnown();
    }
  }

  if (step === "decline") {
    try {
      if (!sure) {
        const question = await declineQuestion(me, id, new Date(), language);
        if (question === "not_found") return notFound(language);
        if (question === "no_longer") return refuse("not_valid", refundWords.refusals.noLongerSo, undefined, language);
        const toAsk: AppRefundStep = { ask: question, notice: null };
        return answer(toAsk);
      }
      await declineRequest({ callId: id, by: me.id, as: "host", message: text(sent.message) });
      const done: AppRefundStep = { ask: null, notice: refundWords.refund.declineSaved };
      return answer(done);
    } catch (error) {
      if (error instanceof RequestError) return refusalOf(error, language);
      logged(`declining failed for call ${id}`, error);
      return notKnown();
    }
  }

  // Giving back. Never with an admin login, whoever asks: the founder decides here only as the host of a call of her own.
  const input = { callId: id, paymentId: text(sent.paymentId), userId: me.id, adminLogin: false, amount: typeof sent.amount === "string" ? sent.amount : null, reason: text(sent.message), requestId: text(sent.requestId), language };
  // The form's own number, as the server made it when it sent the form: anything else is not a form of ours.
  if (!UUID.test(input.requestId)) return refuse("not_valid", undefined, undefined, language);
  try {
    const done = sure ? await giveMoneyBack(input) : await giveMoneyBack({ ...input, onlyAsk: true });
    if (done.is === "ask") {
      const toAsk: AppRefundStep = { ask: { title: sureGiveBackTitle(done.member, refundWords), words: sureGiveBack(done.cents, done.member, refundWords, done.currency), yes: giveBackButton(done.member, refundWords), no: refundWords.refund.sureNo }, notice: null };
      return answer(toAsk);
    }
    // Not this call's host, or not one of this call's payments: the same "not found".
    if (done.is === "not_allowed" || done.is === "not_found") return notFound(language);
    // Nothing was given back, in the money function's own sentence (a limit, a collected share, a bank dispute, Stripe's "no").
    if (done.is === "refused") return refuse("not_valid", done.words, undefined, language);
    // Asked for, and what came of it cannot be told yet: neither given back nor refused.
    if (done.is === "not_known") return notKnown();
    // What the record says: given back, or accepted by Stripe and on its way.
    const said: AppRefundStep = { ask: null, notice: done.words };
    return answer(said);
  } catch (error) {
    logged(`giving back failed for call ${id}`, error);
    return notKnown();
  }
}
