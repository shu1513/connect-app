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
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentSplit } from "@/lib/payments/actions";

export async function earnedFromCalls(hostId: string): Promise<number> {
  const hers = and(eq(schema.calls.hostId, hostId), eq(schema.payments.status, "charged"));
  const [[whole], refunded] = await Promise.all([
    // A charge with no refund: her share is what was written down at the charge, so the database adds them up.
    db
      .select({ cents: sql<string>`coalesce(sum(${schema.payments.originalHostShareCents}), 0)` })
      .from(schema.payments)
      .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
      .where(and(hers, eq(schema.payments.refundedCents, 0))),
    // The few with a refund: each by the one rule for a share after refunds.
    db
      .select({ payment: schema.payments })
      .from(schema.payments)
      .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
      .where(and(hers, gt(schema.payments.refundedCents, 0))),
  ]);
  return Number(whole?.cents ?? 0) + refunded.reduce((sum, row) => sum + currentSplit(row.payment).hostShareCents, 0);
}
