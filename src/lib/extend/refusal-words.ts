/**
 * What the server refuses with when a customer asks for more time during a call, or the host answers
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2m; rule 3). Each is thrown as an
 * `ExtendError` that knows its sentence (./extend.ts, ./rules.ts); the website's address or the phone apps' door
 * that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "more-time-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * Three refusals of more time stand in other areas, once, and are thrown from there: "Call not found." (the call
 * page's, src/lib/home/call-words.ts), "Request not found." (src/lib/booking/refusal-words.ts) and "This call was
 * cancelled." (src/lib/payments/refusal-words.ts).
 *
 * `upTo` is also the line under the customer's choices, when less than an hour fits: it stands here, once, and is
 * read from here for that line (./words.ts).
 *
 * Sentences only.
 *
 * Importing nothing.
 */
export const MORE_TIME_REFUSALS = {
  // What stops time being added right now, whoever asks.
  callEnded: "This call has ended.",
  /** A call that is paid for afterwards has no end to move (plans/85-call-now-pay-after.md, decision 16). */
  goesOn: "This call goes on by itself, so there is no time to add.",
  /** One of the two is paused, closed or blocked, the money for the call is not held, or the host cannot be paid. It says no more than that. */
  noLonger: "Time can no longer be added to this call.",
  /** `{app}`: the app's name. */
  pausedAcross: "Calls are paused across {app} right now, so time cannot be added.",

  // The customer asks.
  tooEarly: "You can ask for more time in the last 2 minutes of the call.",
  tooLate: "It is too late to add time. The call ends as booked.",
  wholeNumber: "Enter a whole number of minutes.",
  noRoom: "There is no room to add time to this call.",
  least: "The least you can add is {least, plural, one {# minute} other {# minutes}}.",
  /** Also the line under the choices, when less than an hour fits. */
  upTo: "You can add up to {fits, plural, one {# more minute} other {# more minutes}}.",
  /** Minutes by card that cost less than a card can be charged: only at a price under $1.50 per 15 minutes. The screens do not offer them. */
  tooSmall: "So few minutes cost less than a card can be charged. Ask for more minutes.",
  alreadyAsked: "You have already asked. Wait for the host's answer.",
  askedTooOften: "You have asked for more time as often as one call allows.",
  bankNotReachedNow: "We could not reach the bank just now. Please try again.",
  bankNotReachedInTime: "We could not reach the bank in time. Nothing was added and nothing is held. You can try again.",
  cardNotSaved: "Time cannot be added to this call, because the card that paid for it was not saved. The call ends as booked.",
  cardNotUsed: "Your card could not be used for the extra time (the bank said no, or wants you to approve it, which cannot be done during a call). Nothing was added and nothing is held.",

  // On a call booked with a membership. These three name a membership: with memberships switched off for the phone
  // apps, the door says `notAskedInApp` in their place (src/lib/app-door/more-time.ts), whatever the language.
  noCard: "Time cannot be added to this call by card, because your membership has no saved card any more. The call ends as booked.",
  /** How the request would be paid is no longer what the screen showed. `{price}`: what it would cost by card, "$6.67". */
  wayToCard: "Your membership time no longer covers this. It would be paid by card: {price}. Nothing was asked yet; press again if you want it.",
  wayToMembership: "This can now be paid from your membership instead of your card. Nothing was asked yet; press again if you want it.",
  /** In the phone apps, in place of a refusal that names a membership while memberships are off there. It says only what is certain in every such case. */
  notAskedInApp: "That could not be asked. No time was added. Look at the choices again.",

  // The host answers.
  gone: "This request is no longer waiting for an answer.",
  paymentNotInPlace: "The payment for the extra time is not in place, so it cannot be accepted.",
  paymentBeingConfirmed: "The payment for the extra time is still being confirmed. Try again in a moment.",
  noLongerFree: "That time is no longer free, so it could not be added. The call ends as booked.",

  /** A press that failed for a reason nobody can name, on the website. */
  wentWrong: "Something went wrong. Nothing was added. Please try again.",
} as const;

export type MoreTimeRefusals = typeof MORE_TIME_REFUSALS;
