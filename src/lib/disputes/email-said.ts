/**
 * What a host and a customer are written about a bank dispute, in the RECEIVER's language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5f): the receiver's words handed to the
 * functions that fill them (./email-lines.ts).
 *
 * `language`: the receiver's (src/lib/receiver-language.ts), never the language of whoever caused the message.
 *
 * For the server only: it reads the translation files. The always-on helper reads it too. No file of the phone
 * apps' door may read it: these words name a tip and a contribution.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { disputeEmails, type DisputeEmails } from "./email-lines";
import { DISPUTE_WORDS } from "./page-words";
import { DISPUTE_WEB_WORDS } from "./web-words";

export function disputeEmailsIn(language: Language): DisputeEmails {
  const page = words(language, "dispute");
  return disputeEmails({
    language,
    words: words(language, "dispute-email"),
    terms: words(language, "dispute-email-terms"),
    hostWhat: { said: page.what, english: DISPUTE_WORDS.what, web: { said: words(language, "dispute-web").what, english: DISPUTE_WEB_WORDS.what } },
    reasons: page.reasons,
    network: words(language, "dispute-terms").means.network,
    networkOtherMoney: words(language, "dispute-terms").means.networkOtherMoney,
    earnings: words(language, "hosting").app.earnings,
    hosting: words(language, "frame").hosting,
  });
}
