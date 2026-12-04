/**
 * A host's payout account at Stripe, for the phone app (plans/45-phone-apps/14b-outside-pages.md):
 * where it stands, and the way to Stripe's own page for setting it up.
 *
 * Only the account itself. Nothing about earnings, collecting them or the fee is read or said
 * here: that is another part of the apps.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ensurePayoutAccount, payoutSetupLink, PayoutSetupError, publicAppUrl, refreshPayoutsReady } from "@/lib/payments/hosts";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { hostCountryName } from "@/lib/profiles/countries";
import { earlierAccountWords, MOVE_WORDS } from "@/lib/profiles/hosting-words";
import { earlierAccountsOf, moveLink, settleMove } from "@/lib/profiles/move";
import { stripeConfigured } from "@/lib/payments/stripe";
import type { AppHostingPayouts } from "./types";

/** The one page Stripe sends a person back to, whether they finished, left, or the link ran out. Anyone may open it; it knows nobody. */
export const PAYOUTS_DONE_PATH = "/host/payouts-done";

/**
 * Where the signed-in person's payout account stands. With an account begun, Stripe is asked
 * afresh and what it says is written down, as the website's Hosting page does; if Stripe cannot
 * be asked, what was last known is shown and said to be only that. With none begun, nothing is
 * asked and nothing is written. A paused account is told so and gets no button.
 */
export async function payoutsFor(person: { id: string; paused: boolean }): Promise<AppHostingPayouts> {
  const userId = person.id;
  // A paused account may look, and is offered nothing to press: the step itself would be refused.
  const paused = person.paused ? PAYOUT_WORDS.paused : null;
  const none = { lastKnown: null, paused, button: null } as const;
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  if (!profile) return { title: PAYOUT_WORDS.title, words: PAYOUT_WORDS.needsProfile, ...none };
  if (!stripeConfigured()) return { title: PAYOUT_WORDS.title, words: PAYOUT_WORDS.off, ...none };
  // A host who is moving to another country comes back from Stripe's form to this screen: if Stripe has finished
  // checking her new account, she is switched before anything is read (profiles/move.ts, plans/83 part 2).
  await settleMove(userId);
  // The accounts she had before a move stay open; their bank details are hers to keep right. Not for a paused account.
  const earlier = paused ? [] : (await earlierAccountsOf(userId)).map((one) => ({ id: one.id, words: earlierAccountWords(hostCountryName(one.country)), button: MOVE_WORDS.earlierButton }));
  const [settings] = await db.select({ accountId: schema.hostSettings.stripeAccountId, payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId));
  if (!settings?.accountId) return { title: PAYOUT_WORDS.title, words: PAYOUT_WORDS.notStarted, lastKnown: null, paused, button: paused ? null : PAYOUT_WORDS.setUp, earlier };
  let ready = settings.payoutsReady;
  let lastKnown: string | null = null;
  try {
    ready = await refreshPayoutsReady(userId);
  } catch (error) {
    console.error("[payments] could not check a payout account with Stripe for the app", error instanceof Error ? error.name : "error");
    lastKnown = PAYOUT_WORDS.lastKnown;
  }
  // "You can host paid calls." is not said to a paused host: nobody can ask them for a call.
  const words = ready ? (paused ? PAYOUT_WORDS.readyOnReturn : PAYOUT_WORDS.ready) : PAYOUT_WORDS.notReady;
  return { title: PAYOUT_WORDS.title, words, lastKnown, paused, button: paused ? null : ready ? PAYOUT_WORDS.update : PAYOUT_WORDS.goOn, earlier };
}

/**
 * Starts (or goes on with) the payout setup, exactly as the website's button does, and gives back
 * Stripe's own page for it. Both addresses Stripe may send the person back to are the one fixed
 * page. Throws what the shared functions throw (a reason the host can read, or a fault).
 */
export async function startPayoutsFor(person: { id: string; email: string; name: string }, earlierId: string | null = null): Promise<string> {
  const back = `${publicAppUrl()}${PAYOUTS_DONE_PATH}`;
  // One of the accounts she had before a move, by the ID the screen was given: only ever one of her own.
  if (earlierId !== null) {
    const earlier = (await earlierAccountsOf(person.id)).find((one) => one.id === earlierId);
    if (!earlier) throw new PayoutSetupError(MOVE_WORDS.notStarted);
    return payoutSetupLink(earlier.accountId, { returnUrl: back, refreshUrl: back });
  }
  const accountId = await ensurePayoutAccount(person);
  return payoutSetupLink(accountId, { returnUrl: back, refreshUrl: back });
}

/**
 * Stripe's form for the new payout account of the move that is under way (plans/83, part 2), for the app. Stripe
 * sends her back to the same fixed page as after the payout setup.
 */
export async function moveLinkFor(person: { id: string; email: string; name: string }): Promise<string> {
  const back = `${publicAppUrl()}${PAYOUTS_DONE_PATH}`;
  return moveLink(person, { returnUrl: back, refreshUrl: back });
}
