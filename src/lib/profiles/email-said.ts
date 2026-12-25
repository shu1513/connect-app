/**
 * The emails about a person's page and account in the language of the person who RECEIVES them, read from the
 * areas (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): "profile-email" and
 * "profile-email-terms" with the frame every email shares, and what other areas hold already (a sentence stands
 * once): the titles of the rules a reason names, and the screen's sentence about saved cards.
 *
 *   const said = profileEmailSaid(await receiverLanguages(tx).of(host));   // `host` was read with its `language`
 *   await queueEmail(tx, { to: host.email, ...profileDecisionEmail(decision, host, url, reason, said), key });
 *
 * `language` is the receiver's (src/lib/receiver-language.ts): never the language of whoever pressed, and the
 * always-on helper has no viewer at all.
 *
 * Only the server reads this file: it reads the list of areas. The always-on helper reads it too.
 */
import { emailFrame } from "@/lib/email-frame";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { DeletingSaid } from "./delete-words";
import type { ProfileEmailSaid } from "./email-words";

export function profileEmailSaid(language: Language): ProfileEmailSaid {
  return { own: words(language, "profile-email"), terms: words(language, "profile-email-terms"), paused: words(language, "paused-account-terms"), frame: emailFrame(language), language };
}

/** The two emails of an account its owner deleted (./delete-words.ts): their sentences are a part of the area "profile-email-terms". */
export function deletingEmailSaid(language: Language): DeletingSaid {
  return { deleting: words(language, "profile-email-terms").deleting, cards: words(language, "delete-account-terms").wiped[4], frame: emailFrame(language), language };
}
