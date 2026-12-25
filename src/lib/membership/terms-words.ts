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
 * `monthly`: what a month costs, "$40.00". `host`: her name. `time`: the time a month gives, "2 hours", said in
 * the sentence's own language (`agreementSentences`, ./wording.ts).
 *
 * Sentences only. Imports nothing.
 */
export const MEMBERSHIP_TERMS = {
  /** In the order they are shown. */
  sentences: [
    "You pay {monthly} a month, starting today. It renews by itself every month until you cancel.",
    "If {host} lowers the member price, you pay less from your next month; your time stays the same.",
    "Each month gives you {time} of calls with {host}. Time you have not used when a month ends expires and is not paid back.",
    "You can cancel at any time on \"My account\"; your membership then runs to the end of the month you paid for.",
    "At the start of each month the amount is first only held on your card. It is taken when you make your first booking of that month, or after 72 hours, whichever comes first (sooner if your card's hold ends sooner; \"My account\" shows the exact time). Until it is taken you can choose \"Cancel now\": then nothing is charged for that month and your membership is paused that day. (Cancelling the normal way does not let the hold go: the month is yours, and its amount is taken.)",
    // The legal agreements (docs/legal/payment-terms.md, section 12.3). Connect gives this to every member, wherever they
    // live (the founder's decision of 26 November 2026), so that nobody is asked for their country.
    "You can cancel your first membership with {host} within 14 days of joining: with \"Cancel within 14 days\" on your membership's page, or by writing to us (a request in writing counts from the day it reaches us, and your membership ends when we have dealt with it). Your membership then ends at once. Time you used before it ends, and a call you cancelled late or missed if it was charged under your booking's terms, is paid for at the member price; the rest of what you paid is given back. By joining you ask for your membership to start today.",
  ],
  /** The box the person ticks. */
  box: "I agree to this, and to my card being kept for the monthly payment and for extra time during a call with {host} that my membership time does not cover. It renews every month until I cancel.",
} as const;
export type MembershipTerms = typeof MEMBERSHIP_TERMS;
