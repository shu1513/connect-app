/**
 * A host's hours go live by themselves when Stripe approves her payout account
 * (plans/175-hours-live-when-stripe-approves.md).
 *
 * Until this part the app learned of Stripe's yes only when the host opened her Hosting page (or the app's payout
 * screen) again. Now the always-on helper asks Stripe about every host whose account is not ready yet, often at
 * first and seldom later (payouts-ready-rules.ts). The answer is written down by the same function as always
 * (`refreshPayoutsReady`), so her page takes calls and she stands in "Hosts to explore" from that moment.
 *
 * When the helper is the first to learn that her account is ready, she gets one email. A host who read "Your
 * payout account is ready" on a screen of hers first gets none. One email for one account, ever: the mark is
 * `payoutsReadyFirstAt`, written in the same database step as the email.
 */
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary, queueEmail } from "@/lib/email";
import { findableWithOpenHours } from "@/lib/profiles/search";
import { switches } from "@/lib/safety/switches";
import { receiverLanguages } from "@/lib/receiver-language";
import { refreshPayoutsReady, type ReadyStep } from "./hosts";
import { payoutEmailSaid } from "./payout-email-said";
import { PAYOUT_CHECK, payoutCheckDue, payoutsReadyKey, payoutsReadyWords, readPayoutsReadyKey } from "./payouts-ready-rules";

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * One round: Stripe is asked about the hosts whose turn it is, the one asked longest ago first. Gives back how many
 * were asked about and how many of them are ready now. One host's failure never stops the others.
 */
export async function refreshWaitingPayouts(now: Date, only?: { hostIds: string[] }): Promise<{ asked: number; ready: number }> {
  const waiting = await db
    .select({ userId: schema.hostSettings.userId, accountId: schema.hostSettings.stripeAccountId, setupAt: schema.hostSettings.payoutSetupAt, checkedAt: schema.hostSettings.payoutsCheckedAt })
    .from(schema.hostSettings)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostSettings.userId))
    .where(and(isNotNull(schema.hostSettings.stripeAccountId), eq(schema.hostSettings.payoutsReady, false), isNull(schema.user.closedAt), only ? inArray(schema.hostSettings.userId, only.hostIds) : undefined));
  const due = waiting
    .filter((host) => payoutCheckDue(host, now))
    .sort((a, b) => (a.checkedAt?.getTime() ?? 0) - (b.checkedAt?.getTime() ?? 0))
    .slice(0, PAYOUT_CHECK.perRound);
  let ready = 0;
  for (const host of due) {
    try {
      if (await refreshPayoutsReady(host.userId, { firstReady: (tx, accountId) => writePayoutsReadyEmail(tx, host.userId, accountId) })) ready++;
    } catch (error) {
      // Stripe could not be asked. What was known about her stays; only the moment is written (by the clock, as a
      // look that worked writes it), so that she goes to the back of the line and one account that keeps failing
      // never holds up the others. Only while that account is still hers: after a change of country her new
      // account has not been asked about yet.
      await db
        .update(schema.hostSettings)
        .set({ payoutsCheckedAt: new Date() })
        .where(and(eq(schema.hostSettings.userId, host.userId), eq(schema.hostSettings.stripeAccountId, host.accountId ?? "")))
        .catch(() => undefined);
      console.error(`[payouts ready] Stripe could not be asked about host ${host.userId}; she is asked again later: ${errorSummary(error)}`);
    }
  }
  return { asked: due.length, ready };
}

/** Writes her one email, in the database step that marks her account as first found ready. */
async function writePayoutsReadyEmail(tx: ReadyStep, userId: string, accountId: string): Promise<void> {
  // Everything is read inside the step itself: it holds her settings, and must not wait for a second connection.
  const [host] = await tx
    .select({ name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt, language: schema.user.language, handle: schema.hostProfiles.handle })
    .from(schema.user)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(eq(schema.user.id, userId));
  if (!host || host.closedAt) return;
  // Her hours are not live while the founder's switch "No new requests for calls" is on: nobody can ask her then.
  const hoursLive = host.handle !== null && !(await switches(tx)).requestsOff && (await findableWithOpenHours(userId, tx));
  // Written in HER language (plans/171, piece 5h): the helper has no reader of its own. Asked inside the step, like the rest.
  const language = await receiverLanguages(tx).of(host);
  const words = payoutsReadyWords({ name: host.name, hoursLive, pageLink: `${appUrl()}/h/${host.handle}`, hostingLink: `${appUrl()}/host` }, payoutEmailSaid(language));
  await queueEmail(tx, { to: host.email, subject: words.subject, text: words.text, key: payoutsReadyKey(accountId) });
}

/**
 * The last look before the email is sent (delivery.ts, `noLongerWanted`). `undefined` for an email that is not one
 * of these; otherwise why it must not be sent, or null. It is not sent when the account is no longer the one
 * linked to her (she changed her country), when Stripe has taken its yes back since, or when her account here is closed.
 */
export async function payoutsReadyEmailProblem(email: { dedupeKey: string | null; to: string }): Promise<string | null | undefined> {
  const read = readPayoutsReadyKey(email.dedupeKey ?? "");
  if (!read) return undefined;
  const [host] = await db
    .select({ ready: schema.hostSettings.payoutsReady, email: schema.user.email, closedAt: schema.user.closedAt })
    .from(schema.hostSettings)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostSettings.userId))
    .where(eq(schema.hostSettings.stripeAccountId, read.accountId));
  if (!host) return "the payout account is no longer the host's";
  if (host.closedAt) return "the account is closed";
  if (!host.ready) return "the payout account is not ready any more";
  // Only ever to her address as it is now.
  return host.email.trim().toLowerCase() === email.to.trim().toLowerCase() ? null : "their address has changed";
}
