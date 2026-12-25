/**
 * The sentences of asking for more time during a call, as the customer and the host read them in the bar of
 * the call's screen (plans/09-more-time.md; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2m;
 * the area "more-time"): the choices, where a request stands, the host's question and its two buttons, and what
 * the website's screen says when a press did not arrive.
 *
 * Not here, on purpose:
 *   - what more time COSTS and how it is paid, which a person agrees to by pressing a button: the area
 *     "more-time-terms" (./more-time-terms.ts), so that a round of translating can leave it out;
 *   - what the server refuses a press with: the area "more-time-refusals" (./refusal-words.ts). "You can add up
 *     to 7 more minutes." stands there, once, and is read from there for the line under the choices too.
 *
 * Only the server says this area: the website's call screen is handed the sentences by its page, and the phone
 * apps are sent them by the door (src/lib/app-door/more-time.ts). The apps do not carry it.
 *
 * Sentences only. The functions that pick and fill one are in ./words.ts.
 *
 * Importing nothing.
 */
export const MORE_TIME_WORDS = {
  title: "Add time:",
  other: "Other",
  otherLabel: "Minutes to add",
  ask: "Ask",
  /**
   * For the phone app, which is sent every number it may ask for: said when the number typed under "Other" is not
   * one of them. Those numbers are always one unbroken run, and the sentence names only the run, never how it is paid.
   */
  otherRange: "Enter a whole number of minutes from {from} to {to}.",
  /** The same when the run is one number. */
  otherOnly: "The only number of minutes you can enter is {only}.",
  /** On a button of a call that costs nothing: "+5 min". (With a price: the area "more-time-terms".) */
  choice: "+{minutes, plural, one {# min} other {# min}}",
  /** On the website, after the field for a number under "Other": "[ 7 ] minutes". (With a price: the area "more-time-terms".) */
  typed: "minutes",
  noRoom: "Time cannot be added to this call: one of you has something else right after it.",
  /** Under the choices of a call that costs nothing. */
  free: "The host is asked right away.",
  checkingCard: "Checking your card…",
  asking: "Asking…",
  /** `{host}`: the host, by the name the customer knows her by. */
  waiting: "Asked for {minutes, plural, one {# more minute} other {# more minutes}}. Waiting for {host}.",
  // What became of a request that was not accepted, by the state it ended in.
  endedDeclined: "{host} cannot add time now. The call ends as booked.",
  endedRanOut: "{host} did not answer in time. The call ends as booked.",
  endedOther: "The time could not be added. The call ends as booked.",
  /** The host's question on a call that costs nothing: "Sam asks for 10 more minutes." (With a price: the area "more-time-terms".) */
  asks: "{customer} asks for {minutes, plural, one {# more minute} other {# more minutes}}.",
  accept: "Accept",
  decline: "Decline",
  /** Said for a moment on the website's screen, after the call's end has moved later. */
  added: "{minutes, plural, one {# minute added.} other {# minutes added.}}",
  couldNot: "Time could not be added.",
  notReachedAsking: "Could not reach the server. Nothing was added.",
  didNotWork: "That did not work.",
  notReachedAnswering: "Could not reach the server. Nothing was changed.",
} as const;

export type MoreTimeWords = typeof MORE_TIME_WORDS;
