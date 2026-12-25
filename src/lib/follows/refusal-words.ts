/**
 * What the server refuses with when someone follows a host or saves a choice of emails about one
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2f; rule 3). Each is thrown as a `FollowError`
 * that knows its sentence (./follows.ts, ./emails.ts), or said by the step that read the form; the page or the
 * phone apps' door that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "following-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * Sentences only.
 */
export const FOLLOW_REFUSALS = {
  /** A page that cannot be opened and one that does not exist give the same answer. */
  pageNotNow: "That page cannot be followed at the moment.",
  yourself: "You cannot follow yourself.",
  /** A paused or closed account. */
  accountNotNow: "Your account cannot follow anyone at the moment.",
  /** Their own block, with the way to undo it. */
  youBlocked: "You have blocked this person. To follow them, unblock them on your account page first.",
  /** Said to someone the host has blocked who presses "Follow". It does not say why. */
  refused: "You cannot follow this host.",
  tooMany: "You can follow up to {limit, plural, one {# host} other {# hosts}}. Unfollow one first.",

  // Saving a choice of emails about a host (plans/31).
  emailsNotNow: "These emails are not available at the moment. Nothing was changed.",
  notFollowing: "You do not follow this host. Nothing was changed.",
  pausedOn: "Your account is paused, so emails can be switched off but not on. Nothing was changed.",
  /** Two hours that cannot be saved: one of them missing, or twice the same. */
  hoursWrong: 'Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.',
} as const;
