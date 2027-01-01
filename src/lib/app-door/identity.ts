/**
 * The identity check for the phone app (plans/45-phone-apps/06-asking-for-a-call.md, decision 6),
 * on the website's own functions. The check itself happens on Stripe's page, in the phone's
 * browser sheet; where it stands is always asked of Stripe by the server, for the person who is
 * signed in to the app, never taken from the sheet.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { acceptIdentityNotice, holdsIdentityNotice, type Shown } from "@/legal/accept";
import { parse } from "@/legal/parse";
import { currentVersion, linkFor, textOf, versionHref } from "@/legal/registry";
import { DOCUMENTS } from "@/legal/versions";
import type { Language } from "@/lib/home/languages";
import { publicAppUrl } from "@/lib/payments/hosts";
import { say } from "@/lib/home/say";
import { idAgreement } from "@/lib/profiles/accept-needs";
import { idPageState, refreshIdentity, startNumberedCheck } from "@/lib/safety/identity";
import { IDENTITY_TRIES, type IdBoxStand } from "@/lib/safety/identity-rules";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { agreePlain, agreeSaid, noTriesSaid, noticeTitleSaid, refusalWords, triesSaid, whatPlain } from "@/lib/safety/identity-words";
import { words } from "@/words/areas";
import type { AppIdBox, AppIdentity } from "./types";

/**
 * Where Stripe sends the person when the check on its page is over: one fixed page of Connect's
 * that anyone may open. It takes nothing from its address, shows no result and changes nothing.
 */
export const IDENTITY_DONE_PATH = "/identity/done";

/**
 * Where this person's check stands. Asks Stripe first when a check was started, as the website's page does.
 *
 * Null when the account is paused. A result of "under 18" pauses the account, and this may be the very question
 * that read it; as on the website's page, a paused person is told so and is not offered "Start the check".
 *
 * `language`: the asker's (plans/171, piece 3g). Every sentence of the answer is said in it; the Identity Check
 * Notice, its name and its text, is a legal document and stays English.
 */
export async function identityFor(person: { id: string }, language: Language): Promise<AppIdentity | null> {
  // (`idPageState`: for a host who is asked to do the check again, the screen shows it once more: plans/179, part 2.)
  let state = await idPageState(person.id);
  // (`open`: a check of theirs can still change at Stripe, also one that was only just sent in, plans/200, rule 1.)
  if (!state.passed && (state.open || state.triesLeft < IDENTITY_TRIES)) state = await refreshIdentity(person.id).catch(() => state);
  const [now] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, person.id));
  if (now?.pausedAt) return null;
  // (While Stripe is looking at a check there is no button: the server would start nothing, plans/200, rule 2.)
  const canStart = !state.passed && state.triesLeft > 0 && !state.checking;
  const said = words(language, "id-check");
  // What the person agrees to: an area of its own (`ID_CHECK_TERMS`).
  const terms = words(language, "id-check-terms");
  const refusal = refusalWords(said, state.refused, language);
  // The Identity Check Notice in effect: pressing the button is the agreement to it (plans/46-agreements-live.md,
  // decision 9). Only where a check can be started. Since plans/176, part 4, the app shows one small line with a
  // link to it (`agreeLine`); its text in full and the box's sentence (`own`) are still sent, because a copy of the
  // app from before then shows its button only with them.
  const current = canStart ? currentVersion("identity-check-notice", new Date()) : null;
  return {
    passed: state.passed,
    // Stripe is looking at a check of theirs. (Still under this name: a copy of the app from before plans/200 reads
    // no answer without it, and asks again by itself while it is true.)
    pending: state.checking,
    // An app since plans/200 shows only these while Stripe is looking (rule 9), as the website's waiting screen.
    waiting: !state.passed && state.checking ? { verifying: said.verifying, how: said.verifyingHow, long: said.verifyingLong } : null,
    title: idCheckTitle(language),
    words: state.passed ? [said.passed] : [whatPlain(said), ...(state.checking ? [said.pending] : state.triesLeft === 0 ? [noTriesSaid(said, language, state.ageRefused)] : [])],
    // The first of `words` again, with the marks around "Stripe" left in, for an app that draws the link.
    whatLine: state.passed ? null : said.what,
    // A check refused for its ID (plans/86): in a field of its own, which the app draws in a box above the rest, as the website's page does.
    // Also why a check did not go through, while tries are left (plans/200, rule 3): the website's red box.
    refused: state.passed ? null : (refusal ?? (state.failedId !== null && state.triesLeft > 0 && !state.checking ? (state.why ? said.why[state.why] : said.backNotThrough) : null)),
    own: canStart ? terms.own : null,
    button: canStart ? idCheckTitle(language) : null,
    // (Only once a try is used: someone who comes for the first time reads no count.)
    tries: canStart && state.triesLeft < IDENTITY_TRIES ? triesSaid(said, state.triesLeft, language) : null,
    notice: current
      ? {
          name: "identity-check-notice",
          version: current.version,
          title: noticeTitleSaid(said, DOCUMENTS["identity-check-notice"].title, current.draft, language),
          href: versionHref("identity-check-notice", current.version),
          open: said.noticeOpen,
          blocks: parse(textOf("identity-check-notice", current.version) ?? "", linkFor).blocks,
          agree: agreePlain(terms, language),
        }
      : null,
    agreeLine: current ? agreeSaid(terms, language) : null,
    // Someone who has agreed to the notice in effect reads no line (a host did with the Host Agreement). The line
    // itself is still sent: to this app it also says that the server is one that asks for no tick.
    agreed: current ? await holdsIdentityNotice(person.id, new Date()) : false,
    small: said.small,
  };
}

/**
 * The box in the place of the form for a request, for someone who must confirm their ID first (plans/200, rule 9):
 * the website's box (`ConfirmIdBox`), sentence for sentence. `rule`: the host's rule with her name in it, as the
 * caller says it; null where the check is asked for another reason. `stand`: as the gathering of the page read it.
 */
export async function idBoxFor(person: { id: string }, stand: IdBoxStand, rule: string | null, language: Language): Promise<AppIdBox> {
  const said = words(language, "id-check");
  const agreement = stand === "start" ? idAgreement(language) : null;
  return {
    stand,
    rule,
    what: said.what,
    button: idCheckTitle(language),
    agree: agreement,
    ...(agreement && (await holdsIdentityNotice(person.id, new Date())) ? { agreed: true as const } : {}),
    verifying: said.verifying,
    how: said.verifyingHow,
    long: said.verifyingLong,
  };
}

/** The host's rule as the box says it: "Maya only takes calls from people who have confirmed their ID." */
export function idRuleSaid(hostName: string, language: Language): string {
  return say(words(language, "host-page").verifiedOnly, { name: hostName }, language);
}

/**
 * Starts a check at Stripe for this person and gives back Stripe's page, with the number of the check. As on the
 * website: the person's agreement to the Identity Check Notice is written down first, in the version the app
 * showed, and only then is Stripe asked for a check. Throws AgreementError when the notice shown is not the one in
 * effect (nothing is written, nothing is started), and IdentityError; both are refusals that know their sentence,
 * which the address says in the asker's language.
 *
 * No box is ticked any more (plans/176-two-steps-to-start.md, part 4): the promise that the check is the person's
 * own is part of the notice the press agrees to. A copy of the app from before then still sends its tick, and is
 * answered as before.
 */
export async function startIdentityFor(person: { id: string; email: string }, shown: Shown, /** Started by the one button (plans/176, part 3): the page Stripe returns to leads back into the app without opening a screen. */ stay = false): Promise<{ url: string; check: string }> {
  const noticeVersion = await acceptIdentityNotice({ userId: person.id, shown, now: new Date() });
  const started = await startNumberedCheck(person, () => `${publicAppUrl()}${IDENTITY_DONE_PATH}${stay ? "/stay" : ""}`, noticeVersion);
  return { url: started.url, check: started.checkId };
}
