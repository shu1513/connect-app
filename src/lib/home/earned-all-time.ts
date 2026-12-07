/**
 * "All time" in the line over the calendar (plans/95-calendar-week-line.md): what a person earned from every call
 * she hosted, in cents. Her share of every charge for those calls, after Connect's fee and after any refund that has
 * gone through: the same rule as what one call earned (`currentSplit`), over all her calls, a late cancellation
 * that was charged included.
 *
 * Calls only: no tip, no contribution to a project and no membership month's own payment is tied to a call, so none
 * is counted. The Earnings page is the place for everything she earned and can collect.
 */
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { splitAfterRefunds } from "@/lib/payments/pricing";

export async function earnedFromCalls(hostId: string): Promise<number> {
  const payment = schema.payments;
  // One question, so one look at the database: a refund that arrives meanwhile can never have a charge counted
  // both whole and after the refund.
  const [row] = await db
    .select({
      // A charge with no refund: her share is what was written down at the charge, so the database adds them up.
      whole: sql<string>`coalesce(sum(${payment.originalHostShareCents}) filter (where ${payment.refundedCents} = 0), 0)`,
      // The few with a refund, each as [charged, refunded, her share at the charge]: worked out below by the one rule for a share after refunds.
      refunded: sql<[number | null, number, number | null][]>`coalesce(json_agg(json_build_array(${payment.chargedCents}, ${payment.refundedCents}, ${payment.originalHostShareCents})) filter (where ${payment.refundedCents} > 0), '[]'::json)`,
    })
    .from(payment)
    .innerJoin(schema.calls, eq(schema.calls.id, payment.callId))
    .where(and(eq(schema.calls.hostId, hostId), eq(payment.status, "charged")));
  if (!row) return 0;
  // (As `currentSplit`: a payment without a charge or a share written down has earned nothing.)
  const afterRefunds = row.refunded.reduce((sum, [chargeCents, refundedCents, originalHostShareCents]) => sum + (chargeCents === null || originalHostShareCents === null ? 0 : splitAfterRefunds({ chargeCents, refundedCents, originalHostShareCents }).hostShareCents), 0);
  return Number(row.whole) + afterRefunds;
}
