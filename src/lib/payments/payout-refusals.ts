/**
 * What setting up a payout account at Stripe is refused with (the area "payout-refusals",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h). Each is thrown as a `PayoutSetupError` made
 * from its entry here, so that whoever catches it can say it in the reader's language (`refusalSaid`,
 * `refuseWith`).
 *
 * `notStarted` is also said as it is where Stripe's form for a move, or for a payout account she had before a
 * move, could not be opened and nothing was thrown.
 *
 * Sentences only. Only the server says them.
 */
export const PAYOUT_REFUSALS = {
  noProfile: "Send your host profile first. Your payout account is opened for the country you say you are based in.",
  /** She changed her country in the very moment payout setup was opening an account for the country before. */
  countryJustChanged: 'Your country was changed a moment ago. Please press "Set up payouts" again.',
  /** Said both when Stripe names another country and when it names none: either way the account cannot be used. */
  wrongCountry: "We could not confirm that your payout account at Stripe is in the country on your host profile, so payout setup cannot go on. Please write to support.",
  notStarted: "Stripe's form could not be opened just now. Please try again.",
} as const;
