"use server";

import { redirect } from "next/navigation";
import { withNotice } from "@/lib/notice";
import { callForParticipant } from "@/lib/payments/access";
import { recordAdminAction } from "@/lib/safety/audit";
import { answerAfterCharge } from "@/lib/call-page/answer-after";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { callSaid } from "@/lib/call-page/call-said";
import { cancelledWords } from "@/lib/call-page/words";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { cancelCallWith, CancelChangedError } from "@/lib/payments/cancel";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { invite } from "@/lib/membership/join";
import { MembershipError } from "@/lib/membership/rules";
import { hostRefusalSaid, hostSaidIn } from "@/lib/membership/host-said";
import { rateCall, RatingError } from "@/lib/ratings/ratings";
import { giveMoneyBack } from "@/lib/refunds/give-back";
import { answerRequest, askForRefund, closeRequest, declineRequest, RequestError, typedCents } from "@/lib/refunds/requests";
import { getSignedIn, isAdminSession, requireActiveUser, requireUser } from "@/lib/session";
import { APP_NAME } from "@/lib/home/app-name";

function message(error: unknown): string {
  if (error instanceof MoneyError) return error.message;
  if (error instanceof OutcomeUnknownError) return "That is still being confirmed with Stripe. Please check again in a minute.";
  console.error("[payments] action failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

/** The host or the customer cancels a call. */
export async function cancelCallAction(formData: FormData) {
  const user = await requireUser();
  const callId = String(formData.get("callId") ?? "");
  const access = await callForParticipant(callId, user.id);
  if (!access) redirect("/");

  // What is said afterwards travels in the next page's address as finished text: written here, in the reader's
  // language, before it travels (plans/171, piece 2k).
  const language = await viewerLanguage();
  const said = callSaid(language);
  // What the page said cancelling would mean. If it has turned from free to charged since, nothing is cancelled.
  const shown = formData.get("shown");
  // A form that does not say what its page showed cancels nothing: the page is shown again, to be confirmed there.
  if (shown !== "free" && shown !== "late_charge") redirect(withNotice(`/calls/${callId}`, said.call.cancelAskAgain));
  let notice: string;
  try {
    const done = await cancelCallWith({ call: access.call, payment: access.payment, by: access.role, now: new Date(), shown });
    notice = cancelledWords(said, { member: access.payment?.kind === "member_call", ...done });
  } catch (error) {
    // Back to the call's own page, which says what cancelling means now, to be confirmed again.
    if (error instanceof CancelChangedError) redirect(withNotice(`/calls/${callId}`, refusalSaid(error, language)));
    // One of the money rules said no, in its own sentence (the area "call-refusals").
    if (error instanceof MoneyError) notice = refusalSaid(error, language);
    else if (error instanceof OutcomeUnknownError) notice = said.call.stillConfirming;
    else {
      console.error("[payments] action failed", error);
      notice = said.call.wentWrong;
    }
  }
  redirect(withNotice(`/calls/${callId}/results`, notice));
}

/**
 * The host of a call invites its customer to her membership, from the page after the call
 * (plans/124-invite-after-a-call.md). Only the call comes from the browser: who the customer is, is
 * read from the call, and only for its host. Whether they may be invited is decided in `invite`.
 */
export async function inviteAfterCallAction(formData: FormData) {
  const user = await requireActiveUser();
  const callId = String(formData.get("callId") ?? "");
  const access = await callForParticipant(callId, user.id);
  if (!access || access.role !== "host") redirect("/");
  // Said in her language (plans/171, part 4, piece 4d): what the button answers, and a refusal from the sentence it carries.
  const language = await viewerLanguage();
  const said = hostSaidIn(language);
  let notice: string = said.invited;
  try {
    await invite({ hostId: user.id, customerId: access.call.customerId, now: new Date() });
  } catch (error) {
    if (!(error instanceof MembershipError)) console.error("[membership] could not invite after a call", error);
    notice = error instanceof MembershipError ? hostRefusalSaid(error, language) : said.wrong;
  }
  redirect(withNotice(`/calls/${callId}/results`, notice));
}

/** One person rates the other after a call. Only the call and the stars come from the browser; the rest is worked out on the server. */
export async function rateCallAction(formData: FormData) {
  const user = await requireUser();
  const callId = String(formData.get("callId") ?? "");
  // Nothing is said about a rating that was saved: the filled stars say it (plans/157-next-call-first.md).
  let notice: string | null = null;
  try {
    await rateCall({ callId, raterId: user.id, stars: Number(formData.get("stars")), now: new Date() });
  } catch (error) {
    if (!(error instanceof RatingError)) console.error("[ratings] could not save a rating", error);
    // Said in the reader's language (plans/171, piece 2n): the refusal knows which sentence it is.
    const language = await viewerLanguage();
    notice = error instanceof RatingError ? refusalSaid(error, language) : words(language, "after-call").rateNotSaved;
  }
  redirect(notice ? withNotice(`/calls/${callId}/results`, notice) : `/calls/${callId}/results`);
}

/**
 * The host refunds all or part of a charge on their own call. An admin can do the same on any call.
 * A call can have more than one payment (its own, and one for each time more time was added), so the
 * form names the payment, and the server checks that it belongs to this call.
 */
export async function refundAction(formData: FormData) {
  const user = await requireUser();
  const callId = String(formData.get("callId") ?? "");
  const paymentId = String(formData.get("paymentId") ?? "");

  // A refund by the founder needs a full admin login (second step included).
  const admin = await isAdminSession(await getSignedIn());
  const access = await callForParticipant(callId, user.id);
  // (Staff who are not in the call get the answer on "Payments": the first admin page, "To do", shows no answers.)
  const back = admin && !access ? "/admin/payments" : `/calls/${callId}/results`;

  let notice: string;
  try {
    // Who may, which payment, the amount and the money step itself: one function, which the phone app's address
    // calls too (src/lib/refunds/give-back.ts). The form's own id is made when the form is shown: sending the same
    // form twice cannot refund twice.
    const done = await giveMoneyBack({
      callId,
      paymentId,
      userId: user.id,
      adminLogin: admin,
      amount: formData.get("amount"),
      reason: String(formData.get("reason") ?? ""),
      requestId: String(formData.get("requestId") ?? ""),
      // Said in the reader's language (plans/171, part 4, piece 4f). The founder, refunding a call that is not her
      // own, reads English, as everything only she reads.
      language: admin && access?.role !== "host" ? ENGLISH : await viewerLanguage(),
    });
    notice = done.words;
    if (done.decidedAs === "admin" && done.recorded !== null) {
      await recordAdminAction({ adminId: user.id, action: "refund", targetId: paymentId, detail: done.recorded }).catch((error) => {
        console.error("[admin] a refund could not be written to the admin record", error);
        // What came of the refund stays as it was said; only this is added.
        notice = `${notice} It could not be written to the admin record: please note it by hand.`;
      });
    }
  } catch (error) {
    notice = message(error);
  }
  redirect(withNotice(back, notice));
}

// ---------------------------------------------------------------------------
// Refund requests
// ---------------------------------------------------------------------------

/** Why a step on a refund request did nothing, in the reader's language (plans/171, part 4, piece 4f): a refusal knows which sentence it is. */
function requestProblem(error: unknown, language: Language): string {
  if (error instanceof RequestError) return refusalSaid(error, language);
  console.error("[refunds] action failed", error);
  return words(language, "refund").notConfirmedPage;
}

/** The customer asks for a refund. Who they are comes from the login; the call, the reason and their sentence from the form. */
export async function askRefundAction(formData: FormData) {
  const user = await requireUser();
  const callId = String(formData.get("callId") ?? "");
  const page = `/calls/${callId}/results`;
  const language = await viewerLanguage();
  const said = words(language, "refund");
  let to = page;
  let notice: string;
  try {
    const outcome = await askForRefund({
      callId,
      customerId: user.id,
      reason: String(formData.get("reason") ?? ""),
      note: String(formData.get("note") ?? ""),
      seen: formData.get("seen") ? String(formData.get("seen")) : null,
    });
    if (outcome === "changed") {
      // What is sent is what was seen: the record is shown again as it now stands.
      to = `${page}?ask=connection`;
      notice = said.recordChanged;
    } else notice = outcome === "answered" ? said.answeredAtOnce : said.sent;
  } catch (error) {
    notice = requestProblem(error, language);
  }
  redirect(`${withNotice(to, notice)}#refund`);
}

/** Who is deciding: the host of this very call, or the founder with a full admin login. */
async function decider(callId: string): Promise<{ userId: string; as: "host" | "admin" } | null> {
  const user = await requireUser();
  const access = await callForParticipant(callId, user.id);
  if (access?.role === "host") return { userId: user.id, as: "host" };
  return (await isAdminSession(await getSignedIn())) ? { userId: user.id, as: "admin" } : null;
}

/** The answer before the money is taken, for each charge: a full refund, a partial one (with how much goes back), or none. */
export async function answerRequestAction(formData: FormData) {
  const callId = String(formData.get("callId") ?? "");
  const who = await decider(callId);
  // The founder, answering in the host's place, reads English, as everything only she reads.
  const language = who?.as === "admin" ? ENGLISH : await viewerLanguage();
  let notice: string;
  try {
    if (!who) throw new RequestError(REFUND_REFUSALS.onlyHostAnswers);
    const answers = [...formData.keys()]
      .filter((key) => key.startsWith("choice:"))
      .map((key) => {
        const paymentId = key.slice("choice:".length);
        const most = formData.get(`most:${paymentId}`);
        // (`most`: the most a partial refund could be as the form showed it. An answer about another amount is not saved.)
        return { paymentId, choice: String(formData.get(key)), refundCents: typedCents(formData.get(`refund:${paymentId}`)), mostCents: typeof most === "string" && /^-?\d+$/.test(most) ? Number(most) : null };
      });
    if (who.as === "admin") await recordAdminAction({ adminId: who.userId, action: "refund request answered in the host's place", targetId: callId });
    await answerRequest({ callId, by: who.userId, as: who.as, answers, message: String(formData.get("message") ?? "") });
    notice = words(language, "refund").answerSaved;
  } catch (error) {
    notice = requestProblem(error, language);
  }
  redirect(`${withNotice(`/calls/${callId}/results`, notice)}#refund`);
}

/**
 * The host's answer after the money was taken, from the one box: for each payment a full refund, a partial one (with
 * how much goes back), or none. Only ever as the host of this very call: the founder has her own refund page.
 */
export async function answerAfterAction(formData: FormData) {
  const user = await requireUser();
  const callId = String(formData.get("callId") ?? "");
  const language = await viewerLanguage();
  let notice: string;
  try {
    const answers = [...formData.keys()]
      .filter((key) => key.startsWith("choice:"))
      .map((key) => {
        const paymentId = key.slice("choice:".length);
        const most = formData.get(`most:${paymentId}`);
        return { paymentId, choice: String(formData.get(key)), refundCents: typedCents(formData.get(`refund:${paymentId}`)), requestId: String(formData.get(`request:${paymentId}`) ?? ""), mostCents: typeof most === "string" && /^-?\d+$/.test(most) ? Number(most) : null };
      });
    notice = (await answerAfterCharge({ callId, userId: user.id, answers, message: String(formData.get("message") ?? ""), language })).words;
  } catch (error) {
    notice = requestProblem(error, language);
  }
  redirect(`${withNotice(`/calls/${callId}/results`, notice)}#refund`);
}

/** "No refund", after the money was taken. */
export async function declineRequestAction(formData: FormData) {
  const callId = String(formData.get("callId") ?? "");
  const who = await decider(callId);
  // The founder, answering in the host's place, reads English, as everything only she reads.
  const language = who?.as === "admin" ? ENGLISH : await viewerLanguage();
  let notice: string;
  try {
    if (!who) throw new RequestError(REFUND_REFUSALS.onlyHostAnswers);
    if (who.as === "admin") await recordAdminAction({ adminId: who.userId, action: "refund request declined in the host's place", targetId: callId });
    await declineRequest({ callId, by: who.userId, as: who.as, message: String(formData.get("message") ?? "") });
    notice = words(language, "refund").declineSaved;
  } catch (error) {
    notice = requestProblem(error, language);
  }
  redirect(`${withNotice(`/calls/${callId}/results`, notice)}#refund`);
}

/** The founder closes a request that the host never answered. */
export async function closeRequestAction(formData: FormData) {
  const callId = String(formData.get("callId") ?? "");
  const who = await decider(callId);
  let notice: string;
  try {
    if (who?.as !== "admin") throw new RequestError(`Only ${APP_NAME} can close a request.`);
    // Closing takes the customer's held money in full and has no way back, so the form has a box to tick (plans/178, part 2).
    if (formData.get("sure") !== "on") throw new RequestError("Tick the box to close this request. Nothing was changed.");
    await recordAdminAction({ adminId: who.userId, action: "refund request closed", targetId: callId });
    await closeRequest({ callId, adminId: who.userId });
    notice = "The request was closed and the customer has been told.";
  } catch (error) {
    // Only the founder closes a request: English, as everything only she reads.
    notice = requestProblem(error, ENGLISH);
  }
  redirect(`${withNotice(`/calls/${callId}/results`, notice)}#refund`);
}
