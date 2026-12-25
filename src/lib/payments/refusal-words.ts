/**
 * What the server refuses with when a customer confirms the card for a call, and when one of a call's two people
 * cancels it (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k; rule 3). Each is thrown as a
 * `MoneyError` that knows its sentence (./hold.ts, ./cancel.ts); the call's page or the phone apps' door that
 * catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "call-refusals": only areas so named are looked in for a refusal's sentence, and the phone
 * apps do not carry them (the server says them).
 *
 * Nothing is paid before a call: its price is held on the card. Some of these still say "pay", as they did before
 * this file was made; the English was moved as it stood.
 *
 * Sentences only.
 */
export const CALL_REFUSALS = {
  // Confirming the card (placing the hold).
  onlyCustomer: "Only the customer can pay for this call.",
  wasCancelled: "This call was cancelled.",
  /** The hold can no longer be placed: the payment is no longer open, or the call's two people may no longer act. */
  noLongerPaid: "This call can no longer be paid for.",
  /** The call was ended with a report. */
  endedNoCard: "This call was ended, so a card can no longer be confirmed for it.",
  payTimePassed: "The time to confirm your card for this call has passed.",
  tooEarly: "You can confirm your card for this call from 2 days before it starts.",
  over: "This call is over.",
  noCardForm: "Stripe did not return a card form. Please try again.",
  /** A call now that is paid for afterwards: nothing is held for it by hand. */
  paidAfter: "This call is paid for after the call. There is nothing to pay now.",
  /** No card form yet: the booking's saved card is tried first. The website asks again by itself; in the app the button is pressed again. */
  cardTriedFirst: "Your saved card is being tried first. If it cannot be held, you can enter a card here in a moment.",

  // Cancelling.
  alreadyCancelled: "This call was already cancelled.",
  noLongerCancelled: "This call can no longer be cancelled.",
  started: "This call has started, so it can no longer be cancelled.",
  /** What cancelling means changed between the page being shown and the button being pressed. */
  cancelChanged: "Cancelling this call is no longer free: it would now be charged in full. Nothing was cancelled. Please read what cancelling means now.",
} as const;
