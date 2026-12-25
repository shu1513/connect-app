/**
 * What the server refuses with when someone asks to enter a call's room
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2l; rule 3). The join check (./enter.ts) hands
 * each back as a `Refusal` that knows its sentence; the website's address or the phone apps' door that asked says
 * it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "room-refusals": only areas so named are looked in for a refusal's sentence, and the phone
 * apps do not carry them (the server says them).
 *
 * Not here: "This call was cancelled." is said once, among the refusals of a call's page (the area
 * "call-refusals", src/lib/payments/refusal-words.ts); "Call not found." and "Please sign in." are the call
 * page's and the door's own sentences (the areas "call" and "door"); what a host is told who must do a face
 * check first is part 4 of the plan.
 *
 * `{app}`: the app's name.
 *
 * Sentences only.
 */
export const ROOM_REFUSALS = {
  notOpenYet: "This room is not open yet.",
  /** Its time is up, it was ended for both, or one of its two people blocked the other. */
  ended: "This call has ended.",
  /** The call's two people may no longer act (the other account was paused or closed a moment ago): nothing is said about the call's end, which may not have come. */
  notNow: "You cannot join this call right now.",
  // (Nothing is paid before a call: what is missing is the hold. No card is named: for a moment this can also be
  // said of a call paid from a membership that was cancelled between two reads, CodeRabbit's point.)
  notPaid: "The price of this call is not held.",
  holdEnded: "The payment hold for this call is no longer valid.",
  paused: "Your account is paused, so you cannot join calls.",
  /** Calls are paused for everyone. */
  switchedOff: "Calls are paused across {app} right now. Please try again shortly.",
  /** The video service, or the call itself, could not be asked: nothing is decided. */
  failed: "Could not connect you just now. Please try again.",
} as const;
