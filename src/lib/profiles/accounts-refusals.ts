/**
 * What the server refuses with when a person connects an account, takes one away or picks her heading (the area
 * "accounts-refusals", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e). Each is thrown as a
 * `ProfileError` that knows its sentence (./profiles.ts); the page, the return page or the phone apps' door that
 * catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own: only areas whose names end in "-refusals" are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * `{company}`: the company whose answer it was ("Google", "TikTok", "Meta"), by its own name, written in the code.
 *
 * Sentences only. Imports nothing.
 */
export const ACCOUNTS_REFUSALS = {
  /** An approved host cannot take away the one account that keeps her page live. */
  lastConfirmed: "Your page needs one confirmed Instagram, TikTok or YouTube account. Connect another one first, or write to us.",
  takenByAnother: "That account is already confirmed for another person. If it is yours, write to us.",
  /** The network handed over a name or a number that cannot be kept. */
  answerNotRead: "{company}'s answer could not be read. Nothing was changed.",
  /** The account was paused or closed while the network was answering. */
  cannotNow: "Your account cannot do this at the moment. Nothing was changed.",
  /** In the phone app she said yes to one account, and another one came back. */
  signInNotTheOne: "Your profile changed in the meantime. Nothing was changed. Please start again.",
  noInstagramShared: "Meta did not share an Instagram account with us. Nothing was changed. It must be a Creator or Business account.",
  severalInstagramShared: "You shared more than one Instagram account. Nothing was changed. Please try again and share only one.",
  /** "Use as my heading" on an account that was removed in the meantime. */
  gone: "That account is no longer on your profile.",
  headingMustCount: "Only an Instagram, TikTok or YouTube account that we confirmed automatically can be your heading.",
} as const;
