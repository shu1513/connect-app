/**
 * The two steps of the customer's confirm-and-pay, each as one function that is handed the person
 * asking (plans/45-phone-apps/08-the-calls-page.md, decision 1). The website's addresses and the
 * phone app's addresses both call them, so there is one copy of the work: who may pay, what is
 * refused and in which words. Nothing here takes money: a hold is placed by Stripe when the
 * customer confirms in Stripe's own form, and what a browser or a phone says happened is never
 * believed.
 */
import type { AppApprove } from "@/lib/app-door/types";
import { approveWords, CALL_WORDS } from "@/lib/call-page/words";
import { callForParticipant } from "./access";
import { CardTriedFirstError, startHold, syncHold } from "./hold";
import { MoneyError } from "./operations";
import { owedPaymentOf } from "./owing";
import { stripePublishableKey } from "./stripe";

/**
 * The offer as the website and the phone app are handed it: the card as Stripe calls it, and every sentence of the
 * step. Put together here once, for a call's hold and for a membership's month (plans/66-approve-the-membership-month.md).
 */
export function approveOffer(card: { paymentMethodId: string; brand: string; last4: string }): AppApprove {
  return { paymentMethodId: card.paymentMethodId, ...approveWords(card) };
}

/** A step that was refused: the sentence to show, and how the website's address numbers it. */
export type StepRefused = { refused: { status: 403 | 404 | 409 | 502; message: string; /** Not yet: the saved card is tried first. The website's page asks again by itself. */ wait?: true } };
const refused = (status: 403 | 404 | 409 | 502, message: string): StepRefused => ({ refused: { status, message } });

/**
 * Starts (or takes up again) the hold for a paid call: what Stripe's card form needs, or that the money is held already.
 * With `approve`, the booking's saved card only waits for the cardholder's approval at the bank: the website and the
 * app offer that first, with the card form one press away (plans/65-approve-with-the-saved-card.md).
 */
export async function startPaymentFor(user: { id: string; name: string; email: string }, callId: string, now: Date): Promise<StepRefused | { alreadyHeld: true } | { clientSecret: string; publishableKey: string; approve?: AppApprove }> {
  const access = await callForParticipant(callId, user.id);
  if (!access || !access.payment) return refused(404, CALL_WORDS.notFound);
  if (access.role !== "customer") return refused(403, CALL_WORDS.payOnlyCustomer);
  // A call booked with a membership is paid from the member's month: there is no card step for it.
  if (access.payment.kind === "member_call") return refused(409, CALL_WORDS.payFromMembership);
  try {
    // For a call that was paid for afterwards, the payment to pay by hand is the part he owes, whichever part it is.
    const payment = (access.call.payAfter ? await owedPaymentOf(access.call.id) : null) ?? access.payment;
    const started = await startHold({ payment, call: access.call, customer: user, now });
    if ("alreadyHeld" in started) return { alreadyHeld: true };
    const { approve } = started;
    return { clientSecret: started.clientSecret, publishableKey: stripePublishableKey(), ...(approve ? { approve: approveOffer(approve) } : {}) };
  } catch (error) {
    if (error instanceof CardTriedFirstError) return { refused: { status: 409, message: error.message, wait: true } };
    if (error instanceof MoneyError) return refused(409, error.message);
    console.error("[payments] could not start a hold", error);
    return refused(502, CALL_WORDS.payNotStarted);
  }
}

/** Asks Stripe for the real state of this call's hold and records it. Answers with where the payment stands. */
export async function syncPaymentFor(userId: string, callId: string, now: Date): Promise<StepRefused | { status: string }> {
  const access = await callForParticipant(callId, userId);
  if (!access || !access.payment) return refused(404, CALL_WORDS.notFound);
  // A call booked with a membership has no hold at Stripe to ask about: its money is set aside in the member's month.
  if (access.payment.kind === "member_call") return { status: access.payment.status };
  try {
    const owed = access.call.payAfter ? await owedPaymentOf(access.call.id) : null;
    const payment = await syncHold((owed ?? access.payment).id, now);
    return { status: payment.status };
  } catch (error) {
    console.error("[payments] could not check a hold", error);
    return refused(502, CALL_WORDS.payNotChecked);
  }
}
