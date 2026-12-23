/**
 * "All time" in the line over the calendar (plans/95-calendar-week-line.md): everything a person has earned on
 * Connect as a host, in cents. Her share of every charge that is hers, after Connect's fee and after any refund that
 * has gone through, by the one rule for that (`currentSplit`):
 *
 * - for the calls she hosted (a late cancellation that was charged included, and a member's call that carries a
 *   share of its own);
 * - for her members' months: time that expired unused, and the one payment of a month that was charged in her own
 *   name;
 * - tips, and contributions to her projects.
 *
 * The founder's decision of 7 December 2026: "Count everything." Whose a payment is, is decided as the Earnings page
 * decides it (`hostOfPayment` in payments/collect.ts): by its call, else its membership, else its contribution.
 * Only the one sum leaves this file: nothing says what any part of it came from, so the phone apps may show it
 * (their rule: a host's totals stay true, and a tip or a project is never named).
 *
 * Not taken off: money taken back after a lost bank dispute. The Earnings page shows that.
 *
 * The same sum for the days of her graph on "Insights" (plans/161-post-results.md, part 6): `earnedOnDays`, the
 * payments that were charged from one moment up to another (the graph's first day beginning, its last day ending:
 * worked out by the caller on her own clock, where the graph's days are worked out), by the very same rule, and with it how long she and
 * her customers were in her calls together in the time those payments paid for (what was written down with each
 * charge: a member's call too, a call's added time as a payment of its own). A payment counts on the day it was
 * charged, which for a call is shortly after it, and for a member's unused time the end of the month.
 */
import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { splitAfterRefunds } from "@/lib/payments/pricing";

export async function earnedAllTime(hostId: string): Promise<number> {
  return (await earnedOf(hostId, null)).cents;
}

/** What she earned, and how long her calls lasted (the two of them together), by the payments charged from this day of this time zone on ("2026-11-26"). */
export function earnedOnDays(hostId: string, from: Date, before: Date): Promise<{ cents: number; togetherSeconds: number }> {
  return earnedOf(hostId, { from, before });
}

async function earnedOf(hostId: string, from: { from: Date; before: Date } | null): Promise<{ cents: number; togetherSeconds: number }> {
  const payment = schema.payments;
  const numbers = { chargeCents: payment.chargedCents, refundedCents: payment.refundedCents, shareCents: payment.originalHostShareCents, togetherSeconds: payment.frozenTogetherSeconds };
  // (A day is a day on her clock, as in her graph: the database turns the moment of the charge into her calendar day.)
  const charged = and(eq(payment.status, "charged"), from ? sql`${payment.chargedAt} >= ${from.from.toISOString()}::timestamptz and ${payment.chargedAt} < ${from.before.toISOString()}::timestamptz` : undefined);
  // Her payments, each found once and through an index: by the call, by the membership month (one that is not also
  // a call's), by the contribution (one that is neither).
  const hers = unionAll(
    db.select(numbers).from(payment).innerJoin(schema.calls, eq(schema.calls.id, payment.callId)).where(and(charged, eq(schema.calls.hostId, hostId))),
    db
      .select(numbers)
      .from(payment)
      .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, payment.monthId))
      .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .where(and(charged, isNull(payment.callId), eq(schema.memberships.hostId, hostId))),
    db
      .select(numbers)
      .from(payment)
      .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, payment.contributionPaymentId))
      .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(and(charged, isNull(payment.callId), isNull(payment.monthId), eq(schema.contributions.hostId, hostId))),
  ).as("hers");
  // One question, so one look at the database: a refund that arrives meanwhile can never have a charge counted
  // both whole and after the refund.
  const [row] = await db
    .select({
      // A charge with no refund: her share is what was written down at the charge, so the database adds them up.
      whole: sql<string>`coalesce(sum(${hers.shareCents}) filter (where ${hers.refundedCents} = 0), 0)`,
      // The few with a refund, each as [charged, refunded, her share at the charge]: worked out below by the one rule for a share after refunds.
      refunded: sql<[number | null, number, number | null][]>`coalesce(json_agg(json_build_array(${hers.chargeCents}, ${hers.refundedCents}, ${hers.shareCents})) filter (where ${hers.refundedCents} > 0), '[]'::json)`,
      // The time the two were in the call together, as each charge wrote it down. A refund does not undo a call that took place.
      together: sql<string>`coalesce(sum(${hers.togetherSeconds}), 0)`,
    })
    .from(hers);
  if (!row) return { cents: 0, togetherSeconds: 0 };
  // (As `currentSplit`: a payment without a charge or a share written down has earned nothing.)
  const afterRefunds = row.refunded.reduce((sum, [chargeCents, refundedCents, shareCents]) => sum + (chargeCents === null || shareCents === null ? 0 : splitAfterRefunds({ chargeCents, refundedCents, originalHostShareCents: shareCents }).hostShareCents), 0);
  return { cents: Number(row.whole) + afterRefunds, togetherSeconds: Number(row.together) };
}
