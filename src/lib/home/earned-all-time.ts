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
 */
import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { splitAfterRefunds } from "@/lib/payments/pricing";

export async function earnedAllTime(hostId: string): Promise<number> {
  const payment = schema.payments;
  const numbers = { chargeCents: payment.chargedCents, refundedCents: payment.refundedCents, shareCents: payment.originalHostShareCents };
  const charged = eq(payment.status, "charged");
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
    })
    .from(hers);
  if (!row) return 0;
  // (As `currentSplit`: a payment without a charge or a share written down has earned nothing.)
  const afterRefunds = row.refunded.reduce((sum, [chargeCents, refundedCents, shareCents]) => sum + (chargeCents === null || shareCents === null ? 0 : splitAfterRefunds({ chargeCents, refundedCents, originalHostShareCents: shareCents }).hostShareCents), 0);
  return Number(row.whole) + afterRefunds;
}
