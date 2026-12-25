/**
 * What a person agrees to by pressing "Yes, end the call"
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2n; plans/51-end-call-now.md): the question
 * before "End call now" ends a call, which says what the press does and what it costs the person who presses.
 * Each of the six is one whole question: which one is asked comes from the call and the person's role
 * (`endCostFor`, src/lib/call-page/end-words.ts).
 *
 * An area of its own, "end-now-terms", so that a round of translating can leave it out until a lawyer has read
 * it. Only the server says it: the phone apps are sent the question.
 *
 * Said as what will happen: that both are out is only known once the video service has confirmed it.
 *
 * Sentences only. In this folder, importing nothing.
 */
export const END_NOW_TERMS_WORDS = {
  /** A call that costs nothing. */
  sure: "End this call for both of you? Nobody will be able to come back in.",
  /** The customer of a booked call, during the call: his booking was made under words that say so. */
  wholeBooking: "End this call for both of you? Nobody will be able to come back in. Your whole booked time is still charged, except time the host was not in the call.",
  /** The same customer, before the booked start. */
  beforeStart: "End this call for both of you? Nobody will be able to come back in. The call has not started yet. Ended before its start, it is charged as cancelling it would be; once it has started, your whole booked time is charged.",
  /** The host of a booked call. */
  hostMinutes: "End this call for both of you? Nobody will be able to come back in. You are paid for your time up to now.",
  /** A call that charges the time both are in it. */
  together: "End this call for both of you? Nobody will be able to come back in. The time you were both in the call is charged.",
  /** A customer whose booking was made before those words. */
  customerMinutes: "End this call for both of you? Nobody will be able to come back in. You pay for the time the host was in the call up to now.",
} as const;

export type EndNowTermsWords = typeof END_NOW_TERMS_WORDS;
