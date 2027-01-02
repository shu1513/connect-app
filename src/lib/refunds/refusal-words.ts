/**
 * What the server refuses a step of a refund with, as sentences of an area: "refund-refusals"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4f). Asking for a refund, a host's answer
 * before and after the money was taken, "no refund", and giving money back with a payment's own form. Whoever
 * catches such a refusal says it in the reader's language (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door).
 *
 * An area of its own: only areas so named are looked in for a refusal's sentence. A few of them are also drawn
 * before anything is sent (the red line under a partial refund that is too large, the sentence in the place of a
 * form once the host has collected): a sentence stands once, so those read it from here.
 *
 * Not here: "Call not found.", which stands among what the server refuses with after a call (the area
 * "ended-refusals"); and the founder's own lines, which stay English.
 *
 * `{app}`: the app's name.
 *
 * Sentences only. Imports nothing.
 */
export const REFUND_REFUSALS = {
  // ---- Asking
  chooseReason: "Choose a reason.",
  writeSentence: "Please write a sentence about what went wrong.",
  tooLate: "A refund can no longer be asked for on this call.",

  // ---- Answering
  onlyHostAnswers: "Only the host of this call can answer.",
  noRequest: "There is no refund request on this call.",
  alreadyAnswered: "This request has already been answered.",
  /** A call paid for afterwards, or partly with member time: a part of it still waits for the bank to be asked. */
  stillWorkedOut: "The charge for this call is still being worked out. Please answer in a few minutes.",
  beingDecided: "The charge for this call is being decided right now (its record is under review at {app}, or the money is just being taken), so it cannot be answered here at the moment.",
  alreadyTaken: "The money for this call has already been taken, so it can no longer be lowered. You can still give a refund, or say no.",
  chooseEach: "Choose an answer for each charge.",
  /** A partial refund while the call's record is not final: it could not be taken off an amount that is not known yet. */
  partialNotYet: "The amount for this call is not final yet. A partial refund can be given in a few minutes.",
  /** The record gives another amount than her screen showed. */
  amountChanged: "The amount for this call changed while you were looking. Nothing was saved. Look again.",
  typeAmount: "Type how much to refund.",
  /** A partial refund that is too large. Also the red line under the amount as she types it. */
  partialAtMost: 'A partial refund can be {amount} at most. For more, choose "Full refund".',
  partialTooSmall: 'This charge is too small for a partial refund. Choose "Full refund" or "No refund".',
  /** The screen is no longer what the server would show: nothing was done. */
  noLongerSo: "This is no longer as the screen showed it. Nothing was changed. Look again.",

  // ---- "No refund", after the money was taken
  notTakenYet: "The money for this call has not been taken yet. Answer for each charge instead.",
  nothingToDecline: "The charge for this call is still being decided, so there is nothing to say no to yet.",
  /** A refund of the call has no outcome yet: it may still become the answer. */
  onItsWay: "A refund for this call is on its way. Look again in a minute.",

  // ---- Giving back with a payment's own form
  onlyHostRefunds: "Only the host of this call can refund it.",
  paymentNotFound: "Payment not found.",
  enterAmount: "Enter an amount to refund.",
  formStale: "That form is no longer valid. Reload the page and try again.",
  /**
   * A refund after she was paid for the call comes out of her earnings that are ready
   * (plans/210-a-hosts-refund-after-she-was-paid.md): she has less than her share of the call loses. The founder's
   * sentence, 1 January 2027.
   */
  needEarnings: "You need {need} in earnings that are ready. You have {have}.",
  /**
   * After the host has collected her share she cannot give it back herself (plans/46-part-3-money-owed.md): a call
   * paid by card, and a member's call. Said by the step that refuses, and by the phone app in the place where the
   * form to give back would otherwise be.
   */
  collectedCard: "The host has already been paid for this call. A refund now has to go through support.",
  collectedMember: "The host has already been paid for this call. Giving time back now has to go through support.",
  /** More than is left of the payment: of a call paid by card, and of a member's call. Thrown by the money step itself. */
  moreThanLeftRefund: "That is more than what is left to refund.",
  moreThanLeftGiveBack: "That is more than what is left to give back.",
  /**
   * Nothing was given back, as the record of the refund says (src/lib/payments/founder-refund.ts): no refund was
   * begun at all, or Stripe said no. `{amount}`: the money. `{why}`: Stripe's own name for its reason, or the
   * refusal the request came back with.
   */
  notStarted: "No refund was started: another money action on this payment is still being confirmed with Stripe, or something went wrong before anything was sent. Nothing was given back. Look at the payment again in a minute.",
  stripeRefused: "Stripe refused the refund of {amount}. Nothing was given back. You can try again.",
  stripeRefusedWhy: "Stripe refused the refund of {amount} ({why}). Nothing was given back. You can try again.",
} as const;
export type RefundRefusals = typeof REFUND_REFUSALS;
