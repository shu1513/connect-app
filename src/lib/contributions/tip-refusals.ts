/**
 * What the server refuses a tip with: an amount typed into the box after a call that is too small or too large,
 * and a call a tip cannot be given for (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2p; rule
 * 3). Each is thrown as a `ContributionError` that knows its sentence (./tip-rules.ts, ./tip-start.ts); a page
 * that catches one can say it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "tip-refusals": only areas so named are looked in for a refusal's sentence. Only the
 * website is ever told one: nothing of a tip reaches the phone apps, and this file is out of their bundler's
 * reach, like ./tip-words.ts.
 *
 * The two about an amount say "amount", as the box that invites does; the others say "tip", as they did before
 * this file was made.
 *
 * Sentences only.
 */
export const TIP_REFUSALS = {
  /** `amount`: "$2". */
  smallest: "The smallest amount is {amount}.",
  /** `amount`: "$500". */
  largest: "The largest amount is {amount}.",
  /** Said for everything about the call and the two people that stands in the way: from here they all look the same. */
  noTip: "A tip cannot be given for this call at the moment.",
  tipsOff: "Tips are not open at the moment.",
  tipThere: 'There is already a tip for this call. You find it on "My account", under "Tips I gave".',
  paused: "Your account is paused, so you cannot give a tip at the moment.",
} as const;
