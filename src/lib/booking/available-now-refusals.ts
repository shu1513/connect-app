/**
 * What the server refuses with when a HOST switches "Available now" on
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3q; rule 2; the area "available-now-refusals").
 * The first five are thrown as a `BookingError` that knows its sentence (./now.ts); the website's address for the
 * slide, or the phone apps' door, that catches it says it in the reader's language (`switchRefusalSaid`,
 * ./available-now-said.ts). The last two are what the website's address answers a page with that was loaded
 * before the slide changed.
 *
 * An area of its own, said by the server only: only areas whose names end in "-refusals" are looked in for a
 * refusal's sentence, and the phone apps do not carry them.
 *
 * NOT here, because each stands once, in the area that had it first:
 *  - "Confirm who you are before you switch on Available now." (the area "id-check-refusals", piece 3g);
 *  - what "Accept" and "Decline" on a request are refused with (the area "host-request-refusals", piece 3k);
 *  - "Request not found." (the area "booking-refusals");
 *  - "Something went wrong. Nothing was changed. Please try again." (the area "request-refusals");
 *  - "Something went wrong. Please try again." (the area "sign-in");
 *  - "Please sign in." and "Your account is paused." (the area "door").
 *
 * Sentences only. Imports nothing.
 */
export const AVAILABLE_NOW_REFUSALS = {
  /** She is paused for missed calls (plans/99-host-misses-calls.md). The slide's own place says the same before the press. */
  notTakingCalls: "You are not taking calls at the moment, so you cannot be available now.",
  /** A host who cannot be booked at all yet. */
  notApproved: "Your profile must be approved, with a calendar set up, before you can be available now.",
  noPayout: "Finish your payout setup before you can be available now.",
  /** A call of hers is under way: nobody could be offered "Call now" then (plans/61-walk-findings.md). */
  callUnderWay: "You have a call under way. You can be available now when it is over.",
  /** In the 10 minutes before something she is taken for (plans/85-call-now-pay-after.md, decision 12). `{time}`: its start by her calendar's clock, "2:00 PM". */
  bookedSoon: "You have a booked call at {time}. You can be available now after it.",
  /** A page that sent something the slide no longer sends. */
  outOfDate: "This page is out of date. Reload it, then try again.",
  /** A page loaded before periods had names cannot start one. */
  outOfDateSwitch: "This page is out of date. Reload it, then switch on again.",
} as const;

export type AvailableNowRefusals = typeof AVAILABLE_NOW_REFUSALS;
