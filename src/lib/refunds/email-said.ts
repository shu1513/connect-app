/**
 * The words of the refund emails in one receiver's language, as the plain functions of ./email-words.ts take them
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5e): the areas "refund-email" and
 * "refund-email-terms", and what the emails read from where it already stands (the refund's own words on the
 * screens, and member time).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which the plain
 * files never do: those say English when they are handed `ENGLISH_REFUND_EMAIL`.
 *
 * For the server only; the always-on helper reads it too.
 */
import { refundSaid } from "@/lib/call-page/refund-said";
import type { Language } from "@/lib/home/languages";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { words } from "@/words/areas";
import type { RefundEmailSaid } from "./email-words";

/** `language`: the receiver's (src/lib/receiver-language.ts), never the language of whoever pressed. */
export function refundEmailSaid(language: Language): RefundEmailSaid {
  return { email: words(language, "refund-email"), terms: words(language, "refund-email-terms"), refund: refundSaid(language), memberTime: memberTimeSaid(language), language };
}
