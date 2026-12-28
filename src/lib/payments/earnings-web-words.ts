/**
 * What only the WEBSITE's earnings box says (the area "earnings-web",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i; part 3, rule 4): the money of a tip and of a
 * contribution to her project, named for what it is.
 *
 * The phone apps never name such money: they count it in under "other earnings", an amount and nothing more
 * (src/lib/app-door/earnings-shown.ts). So these sentences are an area of their own, which the apps do not carry
 * and no file of the apps' door reads. A test holds both (./earnings-words.test.ts).
 *
 * "<when></when>": a moment, written by the reader's own browser. `{project}`: her project's name, as she typed it.
 *
 * Sentences only, and no imports.
 */
export const EARNINGS_WEB_WORDS = {
  /** What the amount that is ready is made of, after "from": "(from 2 calls, 1 tip and 3 contributions)". */
  from: {
    tips: "{tips, plural, one {# tip} other {# tips}}",
    contributions: "{contributions, plural, one {# contribution} other {# contributions}}",
  },
  // The name of a line under "Not ready yet". A tip is named by the call it was given for.
  tip: "Tip for the call",
  tipOn: "Tip for the call on <when></when>",
  contribution: "Contribution",
  /** `<when></when>`: the moment the contribution was taken from the card. */
  contributionTaken: "Contribution, taken <when></when>",
  contributionTo: "Contribution to “{project}”",
  contributionToTaken: "Contribution to “{project}”, taken <when></when>",

  // The press is asked once more, in the box itself (plans/186-collect-on-home.md). `{amount}`: what she gets.
  ask: "Collect {amount}?",
  askYes: "Yes, collect",
  askCancel: "Cancel",
  // On her Home page, right after a collection that was sent whole to the account linked to her.
  doneSent: "{sent} sent to your Stripe payout account",
  doneAfter: "After the {charge} payout fee. Stripe then pays your bank.",
  /** Under any other outcome on her Home page: the way to the box that says all of it. */
  toEarnings: "My earnings",
  // The page of what is ready (/host/ready): the column of her share, and the way to the list of all her calls.
  myShare: "My share",
  allCalls: "All my calls",
} as const;
export type EarningsWebWords = typeof EARNINGS_WEB_WORDS;
