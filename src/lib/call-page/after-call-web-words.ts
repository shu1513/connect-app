/**
 * What only the website's page after a call says (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2n): the link that opens the thank-you box. A phone store does not allow a thank-you (a tip) in the
 * apps, so this sentence is in an area of its own, "after-call-web": the phone apps never carry it, and no file
 * of the door for the phone apps (src/lib/app-door) may import it.
 *
 * Sentences only.
 */
export const AFTER_CALL_WEB_WORDS = {
  /**
   * In the thank-you box's place, for a customer who has not rated (plans/157-next-call-first.md): it opens the
   * box. "Thank-you", not "tip", as the box itself says (the founder, 23 December 2026).
   */
  tipLink: "Send a thank-you",
} as const;
