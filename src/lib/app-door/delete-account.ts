/**
 * Deleting one's own account, for the phone app (plans/45-phone-apps/19-deleting-your-account.md):
 * what the website's page at /account/delete reads, from the same two functions
 * (src/lib/profiles/deleting.ts) and in the same sentences (delete-words.ts).
 *
 * The answer is built field by field, and has the same fields for everyone. It never reads the
 * lists of what a person supports or gave, so no sentence about them can be made; no debt and no
 * bank dispute is looked up either (the sentences for everyone cover those). A host's earnings are
 * two true totals: of each share only the amount is read, and nothing says what it came from.
 * What is sent to her after the deletion (part 19b) is never answered by any address of the app:
 * she is signed out, and it comes by email.
 */
import "server-only";
import { formatMoney } from "@/lib/payments/access";
import { DELETE_WORDS as W } from "@/lib/profiles/delete-words";
import { deleteOwnAccount, earningsSentence, generalSentences, happensNow, whatDeletingDoes } from "@/lib/profiles/deleting";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { AppDeleteAccount } from "./types";

/** The screen before the press, for the person who is signed in. Reading only. */
export async function deleteAccountFor(person: { id: string; twoFactorEnabled: boolean }, now: Date = new Date()): Promise<AppDeleteAccount> {
  const what = await whatDeletingDoes(person.id, now);
  const earnings = earningsSentence(what, formatMoney);
  return {
    title: W.title,
    lead: W.lead,
    now: happensNow(what),
    fourteen: what.fourteen.map(({ words, then, membershipId }) => ({ words, then, membershipId, open: membershipId ? W.toMembership : null })),
    earnings,
    toEarnings: earnings ? W.toEarnings : null,
    general: generalSentences(what),
    wiped: [...W.wiped],
    tick: W.tick,
    passwordLabel: W.passwordLabel,
    codeLabel: person.twoFactorEnabled ? W.codeLabel : null,
    button: W.button,
    noAnswer: W.noAnswer(SUPPORT_EMAIL),
  };
}

/**
 * The press from the app. Whose account it is, is the sign-in's to say and nothing else's: of
 * what the app sent, only the tick, the password and the code are read. `signIn` is the sign-in
 * the app handed over, in the form the login library reads.
 */
export async function deleteAccountPress(person: { id: string }, signIn: string, sent: Record<string, unknown>): Promise<{ done: true; said: string } | { refused: string }> {
  const outcome = await deleteOwnAccount({
    userId: person.id,
    signIn: new Headers({ cookie: signIn }),
    ticked: sent.understood === true,
    password: typeof sent.password === "string" ? sent.password : "",
    code: typeof sent.code === "string" ? sent.code : "",
  });
  return "done" in outcome ? { done: true, said: W.done } : outcome;
}
