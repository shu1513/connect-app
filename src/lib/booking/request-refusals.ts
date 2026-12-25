/**
 * What the server says when a step on a request is refused, and why a request that was never sent ended
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2i; the area "request-refusals").
 *
 * An area of its own, said by the server only: the phone apps do not carry it, they show what the server answers.
 * So a sentence about a membership's card never travels inside an app.
 *
 * Sentences only. Which reason is which sentence is decided beside the request's other words (./request-words.ts).
 */
export const REQUEST_REFUSALS = {
  /** A step that failed for a reason nobody can name. */
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
  /** The card form was asked for on a request that has left its card step. */
  cardNotNeeded: "This request does not need a card any more.",
  // (Stripe could not be asked whether the card was saved: "Could not check your card. Please try again." stands
  // once, in booking's refusals, `cardCheckFailed`.)

  /**
   * Why a request ended before it reached an answer, said to its customer under how it ended. The reason itself is
   * kept in the database in English, as the step that ended the request wrote it; each one known here is a whole
   * sentence. `other`: a reason this list does not know, shown as it was kept.
   */
  reason: {
    cardNotInTime: "Reason: the card was not entered in time.",
    notAnswered: "Reason: not answered in time.",
    replaced: "Reason: replaced by a newer request.",
    cardNotChecked: "Reason: your card could not be checked; please ask again with another card.",
    cardOfMembership: "Reason: that card is saved for a membership, so it cannot be used for a booking; please ask again with another card.",
    cardNoLongerSaved: "Reason: that card is no longer saved, so it cannot be used for this request; please ask again and enter your card.",
    hostNotBookable: "Reason: the host can no longer be booked.",
    /** A time the host kept: the one who is taken may be either of the two. */
    keptTaken: "Reason: you or the host already have a request or a call at that time, or right after it.",
    ownTaken: "Reason: you already have a request or a call at that time, or within {minutes, plural, one {# minute} other {# minutes}} of it.",
    hostNotAvailable: "Reason: the host is no longer available.",
    couldNotGoAhead: "Reason: the request could not go ahead.",
    other: "Reason: {reason}.",
  },
} as const;

export type RequestRefusals = typeof REQUEST_REFUSALS;
