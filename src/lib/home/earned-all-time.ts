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
 *
 * Added up in each money by itself (plans/182-a-hosts-own-currency.md, rule 4; part 12): a payment's share is in
 * the payment's own money, and the cents of two moneys are never added. So what she earned leaves this file as a
 * list of sums, one for each money: one for nearly everyone, two for a host whose price was once in another money.
 * The moneys come by their letters; whoever shows them puts the money of her price today first (`sumByMoney`).
 * The time she talked is no money and stays one number.
 */
import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { earnedByPerson } from "@/lib/home/earned";
import { sumByMoney, type MoneySum } from "@/lib/home/money";
import { splitAfterRefunds } from "@/lib/payments/pricing";

export async function earnedAllTime(hostId: string): Promise<MoneySum[]> {
  return (await earnedOf(hostId, null)).sums;
}

/** What she earned, in each money by itself, and how long her calls lasted (the two of them together), by the payments charged from one moment on and before another. */
export function earnedOnDays(hostId: string, from: Date, before: Date): Promise<{ sums: MoneySum[]; togetherSeconds: number }> {
  return earnedOf(hostId, { from, before });
}

/**
 * Her charged payments, each found once and through an index: by the call, by the membership month (one that is
 * not also a call's), by the contribution (one that is neither). With each: whose money it was, its call, and
 * the money its cents are in.
 */
function hersOf(hostId: string, from: { from: Date; before: Date } | null) {
  const payment = schema.payments;
  const numbers = { chargeCents: payment.chargedCents, refundedCents: payment.refundedCents, shareCents: payment.originalHostShareCents, togetherSeconds: payment.frozenTogetherSeconds, callId: payment.callId, currency: payment.currency };
  // (The two moments are the caller's: where her graph's first day begins and its last day ends, on her clock.)
  const charged = and(eq(payment.status, "charged"), from ? sql`${payment.chargedAt} >= ${from.from.toISOString()}::timestamptz and ${payment.chargedAt} < ${from.before.toISOString()}::timestamptz` : undefined);
  return unionAll(
    db
      .select({ ...numbers, customerId: sql<string>`${schema.calls.customerId}`.as("customer_id") })
      .from(payment)
      .innerJoin(schema.calls, eq(schema.calls.id, payment.callId))
      .where(and(charged, eq(schema.calls.hostId, hostId))),
    db
      .select({ ...numbers, customerId: sql<string>`${schema.memberships.customerId}`.as("customer_id") })
      .from(payment)
      .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, payment.monthId))
      .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .where(and(charged, isNull(payment.callId), eq(schema.memberships.hostId, hostId))),
    db
      .select({ ...numbers, customerId: sql<string>`${schema.contributions.contributorId}`.as("customer_id") })
      .from(payment)
      .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, payment.contributionPaymentId))
      .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(and(charged, isNull(payment.callId), isNull(payment.monthId), eq(schema.contributions.hostId, hostId))),
  ).as("hers");
}

/** Her share of charges that had a refund, each as [charged, refunded, her share at the charge], by the one rule for a share after refunds. (As `currentSplit`: a payment without a charge or a share written down has earned nothing.) */
const afterRefunds = (refunded: [number | null, number, number | null][]): number =>
  refunded.reduce((sum, [chargeCents, refundedCents, shareCents]) => sum + (chargeCents === null || shareCents === null ? 0 : splitAfterRefunds({ chargeCents, refundedCents, originalHostShareCents: shareCents }).hostShareCents), 0);

async function earnedOf(hostId: string, from: { from: Date; before: Date } | null): Promise<{ sums: MoneySum[]; togetherSeconds: number }> {
  const hers = hersOf(hostId, from);
  // One question, so one look at the database: a refund that arrives meanwhile can never have a charge counted
  // both whole and after the refund. One row for each money her payments are in (plans/182, part 12): none for
  // someone who never earned.
  const rows = await db
    .select({
      currency: hers.currency,
      // A charge with no refund: her share is what was written down at the charge, so the database adds them up.
      whole: sql<string>`coalesce(sum(${hers.shareCents}) filter (where ${hers.refundedCents} = 0), 0)`,
      // The few with a refund, each as [charged, refunded, her share at the charge]: worked out by the one rule for a share after refunds.
      refunded: sql<[number | null, number, number | null][]>`coalesce(json_agg(json_build_array(${hers.chargeCents}, ${hers.refundedCents}, ${hers.shareCents})) filter (where ${hers.refundedCents} > 0), '[]'::json)`,
      // The time the two were in the call together, as each charge wrote it down. A refund does not undo a call that took place.
      together: sql<string>`coalesce(sum(${hers.togetherSeconds}), 0)`,
    })
    .from(hers)
    .groupBy(hers.currency);
  return {
    sums: sumByMoney(rows.map((row) => ({ currency: row.currency, cents: Number(row.whole) + afterRefunds(row.refunded) }))),
    // (Time is no money: the seconds of every money's payments are one sum.)
    togetherSeconds: rows.reduce((sum, row) => sum + Number(row.together), 0),
  };
}

/**
 * The same, for each person the money came from (plans/161-post-results.md, part 7): what she earned from them,
 * how long the two were in her calls together, and in how many calls. The sums over everyone are `earnedOnDays`'s.
 * (A call counts when the two were in it: a late cancelling that was charged is money and no call.)
 *
 * What she earned from a person is added up in each money by itself too (plans/182, part 12): the database gives
 * one row for each person and money, and `earnedByPerson` (./earned.ts) puts a person's rows together. The time
 * and the calls are counted once. One call can be paid in two moneys (a member's time of a month bought in her
 * old money, and added time on a card in her new one), so each row names its calls and a call is counted once
 * for the person, in however many of their rows it stands.
 */
export async function earnedByCustomer(hostId: string, from: Date, before: Date): Promise<Array<{ customerId: string; sums: MoneySum[]; togetherSeconds: number; calls: number }>> {
  const hers = hersOf(hostId, { from, before });
  const rows = await db
    .select({
      customerId: hers.customerId,
      currency: hers.currency,
      whole: sql<string>`coalesce(sum(${hers.shareCents}) filter (where ${hers.refundedCents} = 0), 0)`,
      refunded: sql<[number | null, number, number | null][]>`coalesce(json_agg(json_build_array(${hers.chargeCents}, ${hers.refundedCents}, ${hers.shareCents})) filter (where ${hers.refundedCents} > 0), '[]'::json)`,
      together: sql<string>`coalesce(sum(${hers.togetherSeconds}), 0)`,
      callIds: sql<string[]>`coalesce(json_agg(distinct ${hers.callId}) filter (where ${hers.togetherSeconds} > 0 and ${hers.callId} is not null), '[]'::json)`,
    })
    .from(hers)
    .groupBy(hers.customerId, hers.currency);
  return earnedByPerson(rows.map((row) => ({ customerId: row.customerId, currency: row.currency, cents: Number(row.whole) + afterRefunds(row.refunded), togetherSeconds: Number(row.together), callIds: row.callIds })));
}
