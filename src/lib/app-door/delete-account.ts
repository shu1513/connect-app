/**
 * Deleting one's own account, for the phone app (plans/45-phone-apps/19-deleting-your-account.md):
 * what the website's page at /account/delete reads, from the same two functions
 * (src/lib/profiles/deleting.ts) and in the same sentences (delete-words.ts), in the asker's language
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4i).
 *
 * The answer is built field by field, and has the same fields for everyone. It never reads the
 * lists of what a person supports or gave, so no sentence about them can be made; no debt and no
 * bank dispute is looked up either (the sentences for everyone cover those). A host's earnings are
 * two true totals: of each share only the amount is read, and nothing says what it came from.
 * What is sent to her after the deletion (part 19b) is never answered by any address of the app:
 * she is signed out, and it comes by email.
 *
 * It reads the areas "delete-account" and "delete-account-terms", and a member's own sentences for the lines about
 * "Cancel within 14 days", which reach the apps through the door only. Never the area "delete-account-web-terms":
 * what the website alone says about a thing the apps do not have.
 */
import "server-only";
import type { Language } from "@/lib/home/languages";
import { formatMoney } from "@/lib/payments/access";
import { earningsSentence, fourteenLines, generalSentences, happensNow } from "@/lib/profiles/delete-lines";
import { deleteSaidIn } from "@/lib/profiles/delete-said";
import { deleteOwnAccount, whatDeletingDoes } from "@/lib/profiles/deleting";
import type { ProfileError } from "@/lib/profiles/profiles";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { words } from "@/words/areas";
import type { AppDeleteAccount } from "./types";

/** The screen before the press, for the person who is signed in, in the asker's language. Reading only. */
export async function deleteAccountFor(person: { id: string; twoFactorEnabled: boolean }, language: Language, now: Date = new Date()): Promise<AppDeleteAccount> {
  const { said, member } = deleteSaidIn(language);
  const what = await whatDeletingDoes(person.id, now);
  const earnings = earningsSentence(what, said, formatMoney);
  return {
    title: said.title,
    lead: said.lead,
    now: happensNow(what, said),
    fourteen: fourteenLines(what, said, member).map(({ words, then, membershipId }) => ({ words, then, membershipId, open: membershipId ? said.toMembership : null })),
    earnings,
    toEarnings: earnings ? said.toEarnings : null,
    general: generalSentences(what, said),
    wiped: [...said.wiped],
    tick: said.tick,
    passwordLabel: said.passwordLabel,
    codeLabel: person.twoFactorEnabled ? said.codeLabel : null,
    button: said.button,
    noAnswer: said.noAnswer(SUPPORT_EMAIL),
  };
}

/**
 * The press from the app. Whose account it is, is the sign-in's to say and nothing else's: of
 * what the app sent, only the tick, the password and the code are read. `signIn` is the sign-in
 * the app handed over, in the form the login library reads.
 *
 * Done: the sentence for the app's first screen, in the asker's language (the area "sign-in"). Refused: the refusal
 * itself, which the address says in the asker's language.
 */
export async function deleteAccountPress(person: { id: string }, signIn: string, sent: Record<string, unknown>, language: Language): Promise<{ done: true; said: string } | { refused: ProfileError }> {
  const outcome = await deleteOwnAccount({
    userId: person.id,
    signIn: new Headers({ cookie: signIn }),
    ticked: sent.understood === true,
    password: typeof sent.password === "string" ? sent.password : "",
    code: typeof sent.code === "string" ? sent.code : "",
  });
  return "done" in outcome ? { done: true, said: words(language, "sign-in").accountDeleted } : outcome;
}
