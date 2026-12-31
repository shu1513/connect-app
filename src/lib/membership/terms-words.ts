/**
 * What a person agrees to when they join or resume a membership: the six sentences beside the box, and the box
 * they tick (the area "membership-terms", plans/171-the-app-in-your-language/04-everything-else.md, piece 4b;
 * rule 3 of that part).
 *
 * They agree to it by ticking the box and pressing the button: a monthly payment that renews by itself, a hold
 * of 72 hours, how to cancel, and the right to cancel within 14 days. So it is **an area of its own, holding
 * only such sentences**: a round of translating can leave it out until a lawyer has read it. Only the server says
 * it; the phone apps are sent the finished sentences.
 *
 * What is recorded with a joining is the VERSION of these sentences (`MEMBERSHIP_WORDING_VERSION`, ./wording.ts),
 * never their text, and the version names the English written here. Change a sentence here, change the version
 * there. A translation is another way to say the same version: it changes no version.
 *
 * Short since 30 December 2026 (plans/197-shorter-membership-terms.md; the founder: "this text is soooo long. cut
 * whatever is not necessary and shorten whatever you can but still keep the meaning crystal clear and legally
 * sound"). What stays is what a person must have read before paying: the amount and that it renews, when the
 * card is charged, that unused time expires, how to cancel and what that costs, and the 14 days. Everything else
 * is in the Payment Terms, section 10, which the last sentence names; the time a month gives stands in the line
 * above these sentences on the same card and is not said twice.
 *
 * `monthly`: what a month costs, "$40.00". `host`: her name.
 *
 * Sentences only. Imports nothing.
 */
export const MEMBERSHIP_TERMS = {
  /** In the order they are shown. */
  sentences: [
    "You pay {monthly} a month, starting today. It renews by itself every month until you cancel.",
    // "At the latest" stands for the card whose hold ends before the 72 hours (Payment Terms, section 10.3).
    "Each month the amount is first held on your card. It is taken when you make your first booking of that month, or after 72 hours at the latest.",
    "Time you have not used when a month ends expires and is not paid back.",
    // Also the month whose amount is still only held: cancelling the normal way does not let the hold go. "Cancel
    // now", which does, is an extra way out that "My account" offers while it applies (Payment Terms, section 10.4).
    "You can cancel at any time on \"My account\". The month that has begun is still paid for, and you keep its time until it ends.",
    // The legal agreements (docs/legal/payment-terms.md, sections 10.2 and 12.3). Connect gives this to every member,
    // wherever they live (the founder's decision of 26 November 2026), so that nobody is asked for their country.
    // The last sentence is the person's own request that the service begins inside the 14 days: it stays.
    "You can cancel your first membership with {host} within 14 days of joining, with \"Cancel within 14 days\" on your membership's page or by writing to us. Your membership then ends. You pay only for time you used, at the member price (a call you cancelled late or missed counts as used); the rest is given back. By joining you ask for your membership to start today.",
    "The Payment Terms have the full rules.",
  ],
  /** The box the person ticks. */
  box: "I agree to this, and to my card being kept for the monthly payment and for extra time during a call with {host} that my membership time does not cover. It renews every month until I cancel.",
} as const;
export type MembershipTerms = typeof MEMBERSHIP_TERMS;
