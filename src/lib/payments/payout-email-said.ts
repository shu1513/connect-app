/**
 * The words of the emails about money that goes to a host, in the language of the host who RECEIVES one
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): her words of each area these emails
 * read, handed to the functions that write them (./payout-email-in.ts).
 *
 *   const language = await receiverLanguages(tx).of(host);       // `host` was read with its `language`
 *   const told = uncollectedWords(facts, payoutEmailSaid(language));
 *
 * For the server only (it reads the translation files); the always-on helper reads it too.
 */
import { emailFrame } from "@/lib/email-frame";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { payoutEmailIn, type PayoutEmailSaid } from "./payout-email-in";

export function payoutEmailSaid(language: Language): PayoutEmailSaid {
  return payoutEmailIn(
    { email: words(language, "payout-email"), terms: words(language, "payout-email-terms"), earningsTerms: words(language, "earnings-terms"), hosting: words(language, "hosting"), payouts: words(language, "payouts"), frame: emailFrame(language) },
    language,
  );
}
