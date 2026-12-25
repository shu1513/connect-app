/**
 * A host's bank sends back a payment from her Stripe payout account
 * (plans/79-silent-host-is-sent-her-earnings.md, part 4).
 *
 * When a host collects, or the helper collects for her, Connect transfers her earnings to her Stripe payout
 * account. Stripe then pays her bank by itself, on its own schedule. If the bank details are wrong, the bank sends
 * that payment back some days later. The money is then in her Stripe account again, and Stripe pays her bank
 * nothing more until the bank details are put right. The app's books are not touched by any of this: her shares
 * were sent, and they stay sent. But nobody would tell her, so the app does: once for each such payment.
 *
 * It learns of it from Stripe's message "payout.failed" for a host's account (stripe-events.ts). The message is
 * only a nudge: Stripe is asked what became of that payment, and only its answer "failed" writes anything.
 *
 * Not for a host who is paid in her own name (plans/78): there the app makes the payment to the bank itself and
 * watches it on the collection (own-account-came-back.ts), which also pays it again.
 */
import { and, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { monthsBefore } from "@/lib/retention";
import { tell } from "@/lib/messages/messages";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { ownMoneyText } from "./own-money";
import { payWayOf } from "./pay-way";
import { payoutCameBackWords } from "./payout-came-back-words";
import { emailOnlyText } from "./payout-email-in";
import { payoutEmailSaid } from "./payout-email-said";
import { stripe } from "./stripe";
import { receiverLanguages } from "@/lib/receiver-language";

/** What came of one message: a line was written, it was there already, or there was nothing to write. */
export type CameBackOutcome = "written" | "known" | "not_ours" | "not_failed";

/**
 * Stripe says a payment to a bank failed on this payout account. Asks Stripe, and if that is so for one of our
 * hosts, writes the line and tells her, once. A repeated or made-up message writes nothing.
 */
export async function payoutCameBack(accountId: string, payoutId: string, now: Date = new Date()): Promise<CameBackOutcome> {
  if (!accountId.startsWith("acct_") || !payoutId.startsWith("po_")) return "not_ours";
  // (The host this account is linked to and the country she is in, in one look: a move changes both together.)
  const [linked] = await db
    .select({ hostId: schema.hostSettings.userId, country: schema.hostProfiles.country })
    .from(schema.hostSettings)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.hostSettings.userId))
    .where(eq(schema.hostSettings.stripeAccountId, accountId));
  // Or the account a host had before she moved to another country (plans/83, part 2): it stays open, and a payment
  // from it to her old bank can still come back.
  const [before] = linked
    ? []
    : await db
        .select({ hostId: schema.hostCountryChanges.userId, country: schema.hostCountryChanges.fromCountry })
        .from(schema.hostCountryChanges)
        .where(and(eq(schema.hostCountryChanges.fromAccountId, accountId), eq(schema.hostCountryChanges.fromAccountKept, true)));
  const settings = linked ?? before;
  const earlier = !linked && Boolean(before);
  if (!settings) return "not_ours";
  // An account in one of the six countries, where she is paid in her own name: the collection's own watch handles a
  // payment that comes back, and pays it again. Judged by the country of THIS account, not by where she is today
  // (plan 83, part 3, piece 3b): Tom, now in Sydney, is still told about a payment his London bank sent back.
  const accountCountry = before ? before.country : (linked?.country ?? null);
  if (accountCountry !== null && payWayOf(accountCountry) === "host") return "not_ours";
  const payout = await stripe()
    .payouts.retrieve(payoutId, {}, { stripeAccount: accountId })
    .catch((error: { code?: string }) => {
      if (error?.code === "resource_missing") return null; // Stripe does not know it on this account: not ours
      throw error;
    });
  if (!payout) return "not_ours";
  if (payout.status !== "failed") return "not_failed";
  // Only a payment to her bank account: never the undoing of one (Stripe files that as a payout of its own), and
  // never one to a debit card, which the words to her would not fit.
  if (payout.amount <= 0 || payout.original_payout || payout.type !== "bank_account") return "not_ours";

  return db.transaction(async (tx) => {
    // Her row is held first: the removal of a deleted account's details (wiping.ts) holds it too, so this is either
    // written before its last step, which then sees the email below, or after it, when no email is written.
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, settings.hostId)).for("update");
    const [line] = await tx
      .insert(schema.payoutReturns)
      .values({ hostId: settings.hostId, stripePayoutId: payout.id, amount: payout.amount, currency: payout.currency, failureCode: payout.failure_code ?? null, seenAt: now })
      .onConflictDoNothing()
      .returning({ id: schema.payoutReturns.id });
    if (!line) return "known";
    const [host] = await tx
      .select({ id: schema.user.id, email: schema.user.email, closedAt: schema.user.closedAt, removedAt: schema.user.wipeFinishedAt, language: schema.user.language })
      .from(schema.user)
      .where(eq(schema.user.id, settings.hostId));
    if (!host) return "written";
    const cannotSignIn = host.closedAt !== null;
    // Written in HER language (plans/171, piece 5h): Stripe's news has no reader of its own.
    const language = await receiverLanguages(tx).of(host);
    const said = payoutEmailSaid(language);
    const told = payoutCameBackWords({ amount: ownMoneyText({ amount: payout.amount, currency: payout.currency }), failureCode: payout.failure_code ?? null, cannotSignIn, earlier, supportEmail: SUPPORT_EMAIL }, said);
    const key = `payout-came-back:${line.id}`;
    if (cannotSignIn) {
      // By email only: she cannot read a message in the app. Once her details are removed (wiping.ts) the address on
      // her row is a made-up one that no email can reach, and nothing is written.
      if (!host.removedAt) await queueEmail(tx, { to: host.email, key, subject: told.subject, text: emailOnlyText(told.text, said) });
    } else {
      await tell(tx, { to: host, key, subject: told.subject, text: told.text, path: "/host", language });
    }
    return "written";
  });
}

/** How far back the founder's list goes, in months of the calendar. */
export const LISTED_FOR_MONTHS = 12;

export type CameBackLine = { id: string; hostId: string; name: string; email: string; amount: string; failureCode: string | null; seenAt: Date; accountClosed: boolean };

/** For the founder: the payments a bank sent back in the last 12 months, the newest first. */
export async function payoutReturnsList(now: Date = new Date()): Promise<CameBackLine[]> {
  const rows = await db
    .select({ line: schema.payoutReturns, name: schema.user.name, email: schema.user.email, closedAt: schema.user.closedAt })
    .from(schema.payoutReturns)
    .innerJoin(schema.user, eq(schema.user.id, schema.payoutReturns.hostId))
    .where(gte(schema.payoutReturns.seenAt, monthsBefore(now, LISTED_FOR_MONTHS)))
    .orderBy(desc(schema.payoutReturns.seenAt));
  return rows.map(({ line, name, email, closedAt }) => ({
    id: line.id,
    hostId: line.hostId,
    name,
    email,
    amount: ownMoneyText({ amount: line.amount, currency: line.currency }),
    failureCode: line.failureCode,
    seenAt: line.seenAt,
    accountClosed: closedAt !== null,
  }));
}
