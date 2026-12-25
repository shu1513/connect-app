/**
 * What a host agrees to on her Hosting page by saving a price or a cancelling rule (the area
 * "host-profile-terms", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3d; part 3, rule 3): an area
 * of its own, so that a round of translating can leave it out until a lawyer has read it.
 *
 * - The cancelling rule: its heading, the sentence under it and its choices together say what a customer who
 *   cancels late pays her. She accepts that with "Save rule".
 * - A host whose price was zero before 19 November 2026: saving the profile's form sets her price for new
 *   requests to the lowest price.
 *
 * Only the server says them: the website's Hosting page, and the door for the phone apps, which never carry
 * this area. The fee wording beside the price is not here (src/lib/payments/fee-parts.ts, piece 3h).
 *
 * Sentences only; the functions that fill one stand in ./host-profile-said.ts.
 */
export const HOST_PROFILE_TERMS = {
  // Short (the founder, 21 December 2026). What a late cancelling costs the customer stays: she chooses a money rule here.
  cancelTitle: "Customers can cancel for free",
  cancelIntro: "After that they pay the full booked price. You can refund them.",
  /** The choice of no time at all before the start. */
  cancelAnyTime: "Any time before the start (our default)",
  /** Every other choice, each a whole number of hours: "Until 12 hours before the start". */
  cancelUntil: "Until {hours, plural, one {# hour} other {# hours}} before the start",
  /** `{lowest}`: the lowest price as the form says it, "$1". */
  freeNoMore: "You can no longer set a price of zero. Saving this form sets your price for new requests to at least {lowest} per 15 minutes. Requests and calls already made keep their price.",
} as const;
