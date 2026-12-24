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
import { SIGN_IN_WORDS, type SignInWords } from "./home/sign-in-words";
import { agreeingSentences, agreementSaid, WELCOME_WORDS, welcomeKind, welcomeSaid, type WelcomeWords } from "./home/welcome-words";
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
export function welcomeWords(
  owes: Owed,
  returning: boolean,
  name: string,
  /** The documents asked for, in their order (`welcomeAgreements`): their names go into the whole sentence. */
  titles: readonly string[] = [],
  /** The reader's language and the two areas' sentences in it (`words(language, "welcome")`, `words(language, "sign-in")`). English when left out. */
  said: { language: string; welcome: WelcomeWords; signIn: Pick<SignInWords, "agreeOne" | "agreeTwo" | "agreeThree"> } = ENGLISH_STEP,
): { title: string; intro: string; adult: boolean; sentence: string; whole: string | null; button: string } {
  // `whole`: the sentence beside the button as the website says it, in the reader's language, with a mark around
  // each document's name (src/lib/home/welcome-words.ts). `sentence` is its English beginning, which copies of the
  // phone app from before plan 171 put in front of the documents' names; those copies are always answered in English.
  const { title, intro, button, adult, updated } = welcomeSaid(said.welcome, welcomeKind(owes, returning), name, said.language);
  return { title, intro, adult, sentence: `By pressing "${button}" you agree to the${updated ? " updated" : ""}`, whole: agreementSaid(agreeingSentences(said.welcome, said.signIn, updated), button, titles, said.language), button };
}

const ENGLISH_STEP = { language: "en", welcome: WELCOME_WORDS, signIn: SIGN_IN_WORDS } as const;

/**
 * What the sign-up form shows above and on its button (plans/112-sign-up-on-one-page.md): the tick, the sentence
 * that names the button's own words, and the three general documents, each with the address of its exact version.
 * The same for the website's form and the phone app's. Someone who signs up with the form accepts there, and
 * never sees the welcome step; someone who comes in with Google or Facebook still does.
 */
export function signUpStep(
  now: Date,
  /** The reader's language and the sign-up page's sentences in it. English when left out. */
  said: { language: string; signIn: Pick<SignInWords, "adult" | "createAccount" | "agreeOne" | "agreeTwo" | "agreeThree"> } = ENGLISH_STEP,
): { adult: string; sentence: string; whole: string | null; button: string; agreements: AgreementToAccept[] } {
  // The tick's and the button's words are the sign-up page's own (src/lib/home/sign-in-words.ts). `whole` is the
  // sentence above the button as the website says it, with a mark around each document's name; `sentence` is its
  // English beginning, for copies of the phone app from before plan 171 (see `welcomeWords`).
  const agreements = agreementsToAccept("sign_up", now);
  const button = said.signIn.createAccount;
  const whole = agreementSaid([said.signIn.agreeOne, said.signIn.agreeTwo, said.signIn.agreeThree], button, agreements.map((one) => one.title), said.language);
  return { adult: said.signIn.adult, sentence: `By pressing "${button}" you agree to the`, whole, button, agreements };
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
