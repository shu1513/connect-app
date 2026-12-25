/**
 * A host's hours go live by themselves when Stripe approves her payout account
 * (plans/175-hours-live-when-stripe-approves.md): how often the helper asks Stripe about an account that is not
 * ready yet, and the words of the one email she gets when the helper is the first to learn that it is.
 *
 * No database and no network.
 */
import { say } from "@/lib/home/say";
import { PAYOUT_EMAIL_IN_ENGLISH, type PayoutEmailSaid } from "./payout-email-in";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * How often Stripe is asked about an account that is not ready, by how long ago the host last worked on her payout
 * setup: every 5 minutes in the first week, once an hour up to a month, once a day after that. So a host who is
 * waiting for Stripe is live within minutes of its yes, and one who started the form and never came back costs one
 * question a day. The numbers are ours. `perRound` is the most hosts one round asks about.
 */
export const PAYOUT_CHECK = { freshDays: 7, hourlyUntilDays: 30, freshEveryMs: 5 * MINUTE_MS, hourlyEveryMs: 60 * MINUTE_MS, dailyEveryMs: DAY_MS, perRound: 25 } as const;

/** How long the helper waits between two questions to Stripe about this host. A host with no setup moment written (from before this part) counts as long ago. */
export function payoutCheckEveryMs(setupAt: Date | null, now: Date): number {
  if (!setupAt) return PAYOUT_CHECK.dailyEveryMs;
  const age = now.getTime() - setupAt.getTime();
  if (age < PAYOUT_CHECK.freshDays * DAY_MS) return PAYOUT_CHECK.freshEveryMs;
  return age < PAYOUT_CHECK.hourlyUntilDays * DAY_MS ? PAYOUT_CHECK.hourlyEveryMs : PAYOUT_CHECK.dailyEveryMs;
}

/** Whether it is this host's turn: Stripe was never asked about her, or long enough ago. */
export function payoutCheckDue(host: { setupAt: Date | null; checkedAt: Date | null }, now: Date): boolean {
  return host.checkedAt === null || now.getTime() - host.checkedAt.getTime() >= payoutCheckEveryMs(host.setupAt, now);
}

const KEY = "payouts-ready:";

/** The label of the one email about an account: one account, one email. */
export const payoutsReadyKey = (accountId: string): string => `${KEY}${accountId}`;

/** The account such an email is about, or null for any other email. */
export function readPayoutsReadyKey(key: string): { accountId: string } | null {
  return key.startsWith(KEY) && key.length > KEY.length ? { accountId: key.slice(KEY.length) } : null;
}

/**
 * The email. The sentence is the founder's (24 December 2026). It says her hours are live only when they are: her page can be found and has hours open to everyone.
 * Otherwise it says only that the account is ready, and leads to her Hosting page.
 *
 * Written for the host who receives it: `said` is her words (./payout-email-in.ts), English when left out
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h).
 */
export function payoutsReadyWords(facts: { name: string; hoursLive: boolean; pageLink: string; hostingLink: string }, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): { subject: string; text: string } {
  const { email, language } = said;
  const lines = facts.hoursLive ? [say(email.readyHoursLive, {}, language), "", facts.pageLink] : [say(email.ready, {}, language), "", facts.hostingLink];
  return { subject: say(email.readySubject, {}, language), text: [said.frame.hi(facts.name), "", ...lines].join("\n") };
}
