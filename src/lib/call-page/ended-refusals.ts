/**
 * What the server refuses with at the end of a call and after it
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2n; rule 3): a press on "End call now" that
 * comes too early, and a rating that is not taken. A rating's refusal is thrown as a `RatingError` that knows its
 * sentence (src/lib/ratings/ratings.ts); the page or the phone apps' door that catches it says it in the reader's
 * language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "ended-refusals": only areas so named are looked in for a refusal's sentence, and the phone
 * apps do not carry them (the server says them).
 *
 * Sentences only.
 */
export const ENDED_REFUSALS = {
  /** "End call now", pressed before the call's room has opened: such a call is cancelled, not ended. */
  notStarted: "This call has not started yet.",

  // A rating.
  chooseStars: "Choose 1 to 5 stars.",
  /** Also for someone who was not on the call: the same answer whether or not it exists. */
  callNotFound: "Call not found.",
  rateNotYet: "This call can be rated as soon as it is over.",
  rateTooLate: "The {days, plural, one {# day} other {# days}} to rate this call are over.",
  rateNever: "This call cannot be rated.",
  /** The minutes in which the stars given can be changed are over. */
  rateAlready: "You have already rated this call. A rating can no longer be changed.",
} as const;
