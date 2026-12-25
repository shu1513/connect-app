/**
 * The one email to a host who has gone quiet, as sentences (plans/170-quiet-host-email.md;
 * plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5k). The areas "quiet-host-email" and
 * "quiet-host-email-terms"; another language's are in `src/words/<language>/quiet-host-email.json` and
 * `quiet-host-email-terms.json`.
 *
 * Written in the HOST's language (./quiet-host-email.ts). Its greeting is the frame's
 * (src/lib/email-frame-words.ts). The line that names the sender and their postal address stands in no area: it is
 * written unchanged in every language, and the look before sending asks for the whole line
 * (./quiet-host-rules.ts, `quietHostAddressLine`).
 *
 * The email is not written while there is no postal address, and that stays so.
 *
 * Only the server reads these areas.
 *
 * A plain file with nothing of the server in it.
 */
export const QUIET_HOST_EMAIL = {
  subject: "Your page is still here",
  /** The words, as the founder saw them, and the link under them. {link}: her page for hosting. */
  invite: "Your followers would love to talk with you. Open a few hours and let them book a call:\n{link}",
} as const;

export type QuietHostEmailWords = typeof QUIET_HOST_EMAIL;

/**
 * What United States law asks for in an advertising email, besides the sender's address: that it is an
 * advertisement, and how to stop such emails. An area of its own that a round of translating can leave out until a
 * lawyer has read it.
 */
export const QUIET_HOST_EMAIL_TERMS = {
  /** The last line. {url}: the page that stops advertising emails. */
  advertisement: "Advertisement. To stop emails like this: {url}",
} as const;

export type QuietHostEmailTerms = typeof QUIET_HOST_EMAIL_TERMS;
