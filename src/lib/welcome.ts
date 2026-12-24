/**
 * The welcome step. The last step of signing up: "18 or older" and the three general documents;
 * and the one screen a person sees again when something they accepted has a new version in
 * effect: those documents, or, for a host, the Host Agreement (plans/91). The time zone is
 * not asked for: the browser or the phone sends its own, and the step is never refused over it. One
 * function does it, for the website's form (src/app/welcome/actions.ts) and for the phone app's
 * address (src/app/api/app/welcome/route.ts), so the two can never come to differ
 * (plans/45-phone-apps/03-signing-in.md; plans/46-agreements-live.md, decisions 4 to 7).
 *
 * Since plan 46 the documents are accepted by finishing the step, and the step says which
 * versions it showed. Nothing is written for a request that does not name them: a tick or a
 * `true` alone is not proof of what a person was shown.
 */
import { SIGN_IN_WORDS } from "./home/sign-in-words";
import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { acceptGeneralAgreements, type Shown } from "@/legal/accept";
import { agreementsToAccept, type AgreementToAccept } from "@/legal/versions";

export type WelcomeResult =
  /** Written now. */
  | "done"
  /** This person had done the step already: nothing is written a second time. */
  | "already"
  /** The box "18 or older" is not ticked. */
  | "boxes"
  /** The versions the step showed are not the ones in effect (or it named none): the step has to be shown again. */
  | "changed"
  /** Between being let in and the writing, the account was closed or its email address stopped being confirmed: nothing is written. */
  | "gone";

/** The sentence for each thing that can be wrong, the same on the website and in the app. */
export const WELCOME_PROBLEMS = {
  boxes: "Please tick the box to continue.",
  changed: "The documents changed while this page was open. Please read them again.",
} as const;

/** What the step asks one person to accept: the general documents, a new version of the Host Agreement (plans/91), or both. */
export type Owed = { general: boolean; hostAgreement: boolean };

/**
 * The documents the step shows this person and accepts at this moment, each with the address of its exact version.
 * For the website and the app alike. Someone who owes nothing is named the general documents, as before: the app's
 * address answers "done" with them.
 */
export function welcomeAgreements(owes: Owed, now: Date): AgreementToAccept[] {
  return [...(owes.general || !owes.hostAgreement ? agreementsToAccept("sign_up", now) : []), ...(owes.hostAgreement ? agreementsToAccept("hosting", now) : [])];
}

/**
 * The step's own words, the same on the website and in the app. `sentence` stands right beside the button and is
 * followed by the documents' names, each a link to the exact version: it names the button's own words, which is
 * what makes pressing it an acceptance. `adult`: whether the tick "I am 18 or older" is asked for. Not for a host
 * who is only asked for a new version of the Host Agreement: she ticked it when she signed up.
 */
export function welcomeWords(owes: Owed, returning: boolean, name: string): { title: string; intro: string; adult: boolean; sentence: string; button: string } {
  if (!owes.general && owes.hostAgreement)
    return { title: "We have updated the Host Agreement", intro: `${name}, please read the new version and accept it to carry on.`, adult: false, sentence: 'By pressing "Accept the new version" you agree to the updated', button: "Accept the new version" };
  if (returning)
    return { title: "We have updated our terms", intro: `${name}, please read the current terms and accept them to carry on.`, adult: true, sentence: 'By pressing "Accept the updated terms" you agree to the updated', button: "Accept the updated terms" };
  return { title: "One last step", intro: `Welcome, ${name}. Your email address is confirmed.`, adult: true, sentence: 'By pressing "Finish sign-up" you agree to the', button: "Finish sign-up" };
}

/**
 * What the sign-up form shows above and on its button (plans/112-sign-up-on-one-page.md): the tick, the sentence
 * that names the button's own words, and the three general documents, each with the address of its exact version.
 * The same for the website's form and the phone app's. Someone who signs up with the form accepts there, and
 * never sees the welcome step; someone who comes in with Google or Facebook still does.
 */
export function signUpStep(now: Date): { adult: string; sentence: string; button: string; agreements: AgreementToAccept[] } {
  // The tick's and the button's words are the sign-up page's own (src/lib/home/sign-in-words.ts). The website says its
  // sentence from there too, whole and in the reader's language; `sentence` here is its English beginning, which the
  // phone apps still put in front of the documents' names (plans/171, piece 1c moves them).
  return { adult: SIGN_IN_WORDS.adult, sentence: `By pressing "${SIGN_IN_WORDS.createAccount}" you agree to the`, button: SIGN_IN_WORDS.createAccount, agreements: agreementsToAccept("sign_up", now) };
}

/**
 * Records that the person ticked "18 or older" and, by finishing the step, accepted the documents
 * the step asked of them in the versions it showed (`shown`). Written by the server only, with the
 * server's own clock. The caller has already made sure who the person is, and that the email
 * address is confirmed. `timeZone` is what the browser or the phone sent as its own zone (an older
 * copy of the app sends a chosen one); which zone is kept is decided in `zoneAtSignUp`.
 *
 * The writing itself asks once more, with the person's line locked, that the account is still
 * open, still confirmed, and still has the step to do. So two requests at the same moment write
 * once (the second finds it done and changes nothing), and an account closed a moment ago is not
 * written to.
 */
export async function finishSigningUp(person: { id: string; welcomed: boolean }, given: { adult: boolean; shown: Shown; timeZone: string }): Promise<WelcomeResult> {
  if (person.welcomed) return "already";
  // The tick belongs to the general documents; a host who is only asked for a new Host Agreement is not asked for
  // it again. Which of the two she owes is judged in the writing itself, with her line locked.
  return acceptGeneralAgreements({ userId: person.id, adult: given.adult, shown: given.shown, timeZone: given.timeZone });
}

/**
 * Whether this person accepted an earlier version of the terms: the step then says "we have updated our terms".
 * Asked once for a page: the website's page asks it for its words and for the name of its tab.
 */
export const acceptedBefore = cache(async (personId: string): Promise<boolean> => {
  const [row] = await db.select({ termsAcceptedAt: schema.user.termsAcceptedAt }).from(schema.user).where(eq(schema.user.id, personId));
  return Boolean(row?.termsAcceptedAt);
});
