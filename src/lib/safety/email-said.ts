/**
 * The emails about safety in the language of the person who RECEIVES them, read from the areas
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): "safety-email" and
 * "safety-email-terms" with the frame every email shares, and what other areas hold already (a sentence stands
 * once): the titles of the rules, the name of the button "Take calls again", "Only {app} can start your hosting
 * again. …", how a list is joined, and "If you think this is a mistake, write to {supportEmail}.".
 *
 *   const said = safetyEmailSaid(await receiverLanguages(tx).of(person));   // `person` was read with its `language`
 *   await queueEmail(tx, { to: person.email, ...pausedEmail(said, { … }), key });
 *
 * `language` is the receiver's (src/lib/receiver-language.ts): never the language of whoever pressed, and the
 * always-on helper has no viewer at all.
 *
 * Only the server reads this file: it reads the list of areas. The always-on helper reads it too.
 */
import { emailFrame } from "@/lib/email-frame";
import type { Language } from "@/lib/home/languages";
import { CALLS_PAUSE_WORDS } from "@/lib/missed-calls/pause-words";
import type { CallsEmailSaid } from "@/lib/missed-calls/words";
import { words } from "@/words/areas";
import { mistakeIn } from "./email-words";
import type { SafetyEmailSaid } from "./person-emails";

export function safetyEmailSaid(language: Language): SafetyEmailSaid & CallsEmailSaid {
  return {
    own: words(language, "safety-email"),
    terms: words(language, "safety-email-terms"),
    frame: emailFrame(language),
    language,
    mistake: mistakeIn(words(language, "app")),
    rules: words(language, "paused-account-terms").reasons.rules,
    button: { said: words(language, "calls-pause").button, english: CALLS_PAUSE_WORDS.button },
    onlyApp: words(language, "calls-pause-refusals").onlyApp,
    lists: words(language, "lists"),
  };
}
