/**
 * "Maya has a time open": the message from the app and its email, as sentences
 * (plans/149-tell-me-when-a-time-opens.md; plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5k).
 * The areas "wait-email" and "wait-email-terms"; another language's are in `src/words/<language>/wait-email.json`
 * and `wait-email-terms.json`.
 *
 * Written in the language of the person who pressed "Notify me" (./waits.ts), once, and kept as written. The
 * times under the heading are no sentences: each is a moment, written in the heading's language and on the clock
 * his marks are in (./rules.ts, `waitMessage`). The two lines the email adds under the words ("…:" over the link,
 * and where every message can be read) are the frame's (src/lib/email-frame-words.ts).
 *
 * The line with the sender's postal address stands in no area: it is written unchanged in every language, and the
 * look before sending reads it (./waits.ts, `waitEmailProblem`).
 *
 * The email is not sent while there is no postal address, and that stays so (./rules.ts, `waitEmailsAddress`).
 *
 * Only the server reads these areas: the phone apps are sent the message as it was written.
 *
 * A plain file with nothing of the server in it.
 */
export const WAIT_EMAIL = {
  /** The subject when one time opened. {host}: the host's name; {time}: the time ("Wed, Jan 6, 2:00 PM PST"). */
  subjectOne: "{host} has a time open: {time}",
  /** The subject when several opened. {count}: how many, two or more. */
  subjectMany: "{host} has {count, plural, one {{count} time} other {{count} times}} open",
  /** Over the one time, which stands on a line of its own under it. */
  one: "{host} has a time open:",
  /** Over the times, the earliest first, each on a line of its own: at most three are written out. */
  many: "{host} has times open:",
  /** The last line under three times: how many more opened. */
  more: "{more, plural, one {and {more} more} other {and {more} more}}",
  /** The email's own words for its link to the host's page, over the link. */
  seeCalendar: "See {host}'s calendar",
} as const;

export type WaitEmailWords = typeof WAIT_EMAIL;

/**
 * How to stop it, from the email alone: the line over the link that stops being told about this one host without
 * signing in. United States law asks for a way to stop in an email that offers something for sale, so it is an
 * area of its own that a round of translating can leave out until a lawyer has read it.
 */
export const WAIT_EMAIL_TERMS = {
  /** Over the link that stops it. {host}: the host's name. */
  stop: "Stop telling me about {host}:",
} as const;

export type WaitEmailTerms = typeof WAIT_EMAIL_TERMS;
