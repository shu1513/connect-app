/**
 * The sentences about deleting an account as one reader gets them
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4i): the areas "delete-account" and
 * "delete-account-terms" in the reader's language, with the four sentences that stand in other areas, handed to
 * `deleteSaid` (./delete-words.ts), which picks and fills; and beside them a member's own sentences
 * (src/lib/membership/member-said.ts), for the lines about "Cancel within 14 days".
 *
 * A page asks with the language of the person looking (`viewerLanguage`), the door for the phone apps with
 * `asked.language`. It never reads the area "delete-account-web-terms": what names a thing the apps do not have
 * is read by the website's page alone.
 *
 * A file of its own, so that ./delete-words.ts stays free of the list of areas: that list reads the disk.
 */
import type { Language } from "@/lib/home/languages";
import { memberSaidIn } from "@/lib/membership/member-said";
import type { MemberSaid } from "@/lib/membership/member-words";
import { words } from "@/words/areas";
import { deleteSaid, type DeleteSaid, type DeleteSet } from "./delete-words";

/** The sentences `deleteSaid` picks from, in `language`. */
export function deleteSetIn(language: Language): DeleteSet {
  const signIn = words(language, "sign-in");
  return { words: words(language, "delete-account"), terms: words(language, "delete-account-terms"), password: signIn.password, done: signIn.accountDeleted, myEarnings: words(language, "hosting").app.earnings, yourHost: words(language, "membership").yourHost };
}

/** What the screen before deleting says, for a reader of `language`: its own sentences, and a member's for the 14 days. */
export type DeletingSaid = { said: DeleteSaid; member: MemberSaid };
export const deleteSaidIn = (language: Language): DeletingSaid => ({ said: deleteSaid(deleteSetIn(language), language), member: memberSaidIn(language) });
