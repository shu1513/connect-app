/**
 * The identity check for the phone app (plans/45-phone-apps/06-asking-for-a-call.md, decision 6),
 * on the website's own functions. The check itself happens on Stripe's page, in the phone's
 * browser sheet; where it stands is always asked of Stripe by the server, for the person who is
 * signed in to the app, never taken from the sheet.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { acceptIdentityNotice, type Shown } from "@/legal/accept";
import { parse } from "@/legal/parse";
import { currentVersion, linkFor, textOf, versionHref } from "@/legal/registry";
import { DOCUMENTS } from "@/legal/versions";
import type { Language } from "@/lib/home/languages";
import { publicAppUrl } from "@/lib/payments/hosts";
import { IdentityError, identityState, refreshIdentity, startIdentityCheck } from "@/lib/safety/identity";
import { IDENTITY_TRIES } from "@/lib/safety/identity-rules";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { agreeSaid, ID_CHECK_REFUSALS, noTriesSaid, noticeTitleSaid, refusalWords, startButton, triesSaid } from "@/lib/safety/identity-words";
import { words } from "@/words/areas";
import type { AppIdentity } from "./types";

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
  let state = await identityState(person.id);
  if (!state.passed && (state.pending || state.triesLeft < IDENTITY_TRIES)) state = await refreshIdentity(person.id).catch(() => state);
  const [now] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, person.id));
  if (now?.pausedAt) return null;
  const canStart = !state.passed && state.triesLeft > 0;
  const said = words(language, "id-check");
  // What the person agrees to: an area of its own (`ID_CHECK_TERMS`).
  const terms = words(language, "id-check-terms");
  const refusal = refusalWords(said, state.refused, language);
  // The Identity Check Notice in effect, in full, as the website's page shows it above its button
  // (plans/46-agreements-live.md, decision 9). Only where a check can be started: that button is the agreement.
  const current = canStart ? currentVersion("identity-check-notice", new Date()) : null;
  return {
    passed: state.passed,
    pending: state.pending,
    title: idCheckTitle(language),
    words: state.passed ? [said.passed] : [said.what, ...(state.pending ? [said.pending] : []), ...(state.triesLeft === 0 ? [noTriesSaid(said, language)] : [])],
    // A check refused for its ID (plans/86): in a field of its own, which the app draws in a box above the rest, as the website's page does.
    refused: state.passed ? null : refusal,
    own: canStart ? terms.own : null,
    button: canStart ? startButton(terms, state.pending) : null,
    tries: canStart ? triesSaid(said, state.triesLeft, language) : null,
    notice: current
      ? {
          name: "identity-check-notice",
          version: current.version,
          title: noticeTitleSaid(said, DOCUMENTS["identity-check-notice"].title, current.draft, language),
          href: versionHref("identity-check-notice", current.version),
          open: said.noticeOpen,
          blocks: parse(textOf("identity-check-notice", current.version) ?? "", linkFor).blocks,
          agree: agreeSaid(terms, language),
        }
      : null,
    small: said.small,
  };
}

/**
 * Starts a check at Stripe for this person and gives back Stripe's page. As on the website: the person's
 * agreement to the Identity Check Notice is written down first, in the version the app showed, and only then is
 * Stripe asked for a check. Throws AgreementError when the notice shown is not the one in effect (nothing is
 * written, nothing is started), and IdentityError; both are refusals that know their sentence, which the address
 * says in the asker's language.
 *
 * `own`: the box above the button was ticked ("I am doing this check myself, with my own ID": plans/62-stand-in-hosts.md,
 * decision 23). Without it nothing is written and nothing is started.
 */
export async function startIdentityFor(person: { id: string; email: string }, shown: Shown, own: boolean): Promise<string> {
  if (!own) throw new IdentityError(ID_CHECK_REFUSALS.ownNeeded);
  const noticeVersion = await acceptIdentityNotice({ userId: person.id, shown, now: new Date() });
  return startIdentityCheck(person, `${publicAppUrl()}${IDENTITY_DONE_PATH}`, noticeVersion);
}
