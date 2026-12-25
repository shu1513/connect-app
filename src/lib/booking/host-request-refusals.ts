/**
 * What the server refuses with when a HOST answers a request for a call, yes or no
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3k; rule 2; the area "host-request-refusals").
 * Each is thrown as a `BookingError` that knows its sentence (./bookings.ts); the page or the phone apps' door
 * that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, said by the server only: only areas whose names end in "-refusals" are looked in for a
 * refusal's sentence, and the phone apps do not carry them.
 *
 * NOT here, because each stands once, in the area that had it first:
 * - "Request not found." (the area "booking-refusals");
 * - "This request is no longer waiting for an answer." (the area "more-time-refusals", where a host answers a
 *   request for more time: the same words for the same thing, a request that has been answered or has ended);
 * - "Something went wrong. Nothing was changed. Please try again." (the area "request-refusals");
 * - "Confirm who you are before you accept a request." (the ID check's own words, piece 3g).
 *
 * Sentences only. Imports nothing.
 */
export const HOST_REQUEST_REFUSALS = {
  /** Said to a host who answers a request, yes or no, after its time to answer (plans/101, rule 2). */
  answerTimePassed: "The time to answer this request has passed.",
  /** She is taken at that time by something of her own. */
  ownTaken: "You already have a call or a request of your own at that time, so this one cannot be accepted.",
  profileNotActive: "Your host profile is not active, so you cannot accept requests.",
  /** She is paused for missed calls, or for being away. */
  notTakingCalls: "You are not taking calls at the moment, so you cannot accept requests.",
  customerNotActive: "This customer's account is no longer active.",
  /** A block between the two, a customer who owes for an earlier call, member time that is gone: she is told no more than that it is over. */
  notAcceptedNow: "This request can no longer be accepted.",
  payoutNotReady: "Your payout account is not ready, so you cannot accept paid requests yet. Finish the payout setup first.",
  /** A request for a call right now, answered after she stopped being available. */
  noLongerAvailable: "You are no longer available, so this request cannot be accepted.",
  /** A call right now that could not run its shortest length before the next thing either of the two is taken for. */
  tooNear: "There is not enough time left for this call before the next booked call, so this request can no longer be accepted.",
  /** A time she keeps for someone else is in the way. `name`: that person's. */
  keptFor: "You are keeping that time for {name}. Remove the kept time first, or decline this request.",
  /** The same where that person's name cannot be read. */
  keptForSomeone: "You are keeping that time for someone. Remove the kept time first, or decline this request.",
  /** Her own words with a "no" are too long (plans/155, rule 23). */
  noteTooLong: "A note can have up to {max, plural, one {# character} other {# characters}}.",
} as const;

export type HostRequestRefusals = typeof HOST_REQUEST_REFUSALS;
