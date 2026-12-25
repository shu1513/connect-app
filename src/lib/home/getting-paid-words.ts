/**
 * "Getting paid": where a host's payout account at Stripe stands (the area "payouts",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h): the part of that name on the website's Hosting
 * page, the notice after coming back from Stripe's form, the apps' payouts screen, and the page Stripe sends
 * someone back to who set payouts up from an app.
 *
 * Not here, because each stands in another area already (a sentence stands once): the heading "Getting paid" (the
 * jump link of the area "hosting"); "Thank you" and "Return to the {app} app" on the page after Stripe's form
 * (the area "id-check", whose page after the identity check says the same). What she is charged and in which
 * money she is paid is the area "fee-terms", which only the server says; what payout setup is refused with is
 * "payout-refusals"; her earnings and collecting them are another piece's.
 *
 * `{app}`: the app's name. `{country}`: a country's name as her page says it, in brackets.
 *
 * Sentences only. In this folder, importing nothing, because the phone app reads it too.
 */
export const GETTING_PAID_WORDS = {
  off: "Paid calls are switched off because Stripe is not set up.",
  ready: "Your payout account is ready. You can host paid calls.",
  /** After coming back from Stripe's form, and for a paused host, to whom "You can host paid calls." is not said. */
  readyOnReturn: "Your payout account is ready.",
  notReady:
    "Your payout account is not ready yet. Stripe may still be checking your details, which can take a few minutes: look at this page again. If Stripe needs something more from you, you can continue the setup below. If the setup cannot be continued, write to support.",
  // The founder's wording (24 December 2026): one short sentence, nothing about what Stripe collects.
  notStarted: "To receive paid calls, set up a payout account with Stripe here.",
  lastKnown: "We could not check your payout account with Stripe just now. What is shown here is what we last knew.",
  notCheckedOnReturn: "We could not check your payout account with Stripe just now. Please try again in a minute.",
  setUp: "Set up payouts",
  goOn: "Continue payout setup",
  update: "Update my payout details at Stripe",
  notStartedNow: "Payout setup could not be started. Please try again.",
  /** For someone with no host profile yet, on the website, where the profile's form stands above. */
  needsProfile: "To host paid calls you set up a payout account at Stripe. First send your host profile above: the account is opened for the country you are based in.",
  /** The same in the phone apps, where the form is another screen. */
  needsProfileApp: "To host paid calls you set up a payout account at Stripe. First send your host profile: the account is opened for the country you are based in.",
  paused: "Your account is paused, so the payout setup cannot be opened at the moment.",
  /** On the page Stripe sends someone back to who set payouts up from an app. */
  back: "Return to the {app} app to see where your payout account stands. You can close this page.",

  // A host who moved: the payout account she had before stays open (plans/83, part 2).
  earlier: "Your earlier payout account ({country}) stays open. Money you collected before your move is paid to its bank, and a refund after collecting is taken back from it.",
  earlierButton: "Update its bank details at Stripe",

  // What the rules are folded under (the founder, 21 December 2026: less to read).
  feesFold: "Fees and how I am paid",
  /** The fold under the price field: the same fee, worked out for her price. Named differently, so the page does not have two folds of one name. */
  feeFold: "How the fee is worked out",
  /** The link under "Getting paid" on the website. */
  statement: "My yearly statement",

  // Said by the phone apps only.
  /** Stripe's own page for payout setup, or for a move, could not be shown. */
  noPage: "Stripe's page could not be opened on this phone. Please try again.",
} as const;

export type GettingPaidWords = typeof GETTING_PAID_WORDS;
