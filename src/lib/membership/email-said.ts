/**
 * The sentences of the emails about a membership as one RECEIVER gets them
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5d): the areas "membership-email" and
 * "membership-email-terms" in the receiver's language, with the greeting of the area "email-frame", the saved
 * reasons, the area "lengths" for member time, and the few sentences of the member's own pages that an email says
 * or names too, handed to `membershipEmails` (./email-words.ts), which picks and fills.
 *
 * `language`: the receiver's, never the language of whoever pressed (`receiverLanguages`,
 * src/lib/receiver-language.ts).
 *
 * A file of its own, so that ./email-words.ts stays free of the list of areas, which reads the disk. For the server
 * only; the always-on helper reads it too.
 */
import { emailFrame } from "@/lib/email-frame";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { membershipEmails, type MembershipEmails, type MembershipEmailSet } from "./email-words";

/** The sentences `membershipEmails` picks from, in `language`. */
export function membershipEmailSetIn(language: Language): MembershipEmailSet {
  return {
    words: words(language, "membership-email"),
    terms: words(language, "membership-email-terms"),
    frame: emailFrame(language),
    reasons: words(language, "membership-reasons"),
    lengths: words(language, "lengths"),
    membership: words(language, "membership"),
    memberTerms: words(language, "member-terms"),
    contacts: words(language, "app").contacts,
  };
}

/** Every email about a membership for a receiver who reads `language`. */
export const membershipEmailsIn = (language: Language): MembershipEmails => membershipEmails(membershipEmailSetIn(language), language);
