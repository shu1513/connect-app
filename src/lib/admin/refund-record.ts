/**
 * A refund that staff began on "Refund a call", written into the record of staff actions
 * (plans/178-admin-for-a-support-team.md, part 1). Before, such a refund stood only on the refund itself: the
 * record of what staff did, and the history on the customer's page, did not have it.
 */
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatMoney } from "@/lib/payments/access";
import { recordAdminAction } from "@/lib/safety/audit";

/** What the record calls it. "Asked for": the line is written when the refund is begun, whatever Stripe makes of it. */
export const REFUND_ACTION = "refund of a call asked for";
export const CONTRIBUTION_REFUND_ACTION = "refund of a contribution or tip asked for";

/**
 * The same for a refund of a contribution or of a tip (records say "tip", screens "thank-you"), begun on "Projects"
 * (part 3), read from the refund's own line, which is held while this runs: one line for one refund, only for a
 * refund this member of staff decided, with the amount the refund itself says. The line is about the person who
 * gave the money. True when a line was written.
 */
export async function recordContributionRefund(input: { adminId: string; refundId: string }): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local lock_timeout = '3s'`);
    const [refund] = await tx.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, input.refundId)).for("update");
    // Only a refund this member of staff decided: a form that names somebody else's refund writes nothing.
    if (!refund || refund.decidedBy !== "founder" || refund.deciderId !== input.adminId) return false;
    const [written] = await tx
      .select({ id: schema.adminActions.id })
      .from(schema.adminActions)
      .where(and(eq(schema.adminActions.action, CONTRIBUTION_REFUND_ACTION), eq(schema.adminActions.targetId, refund.id)));
    if (written) return false;
    const [gave] = await tx
      // (The money of the payment too: a tip is given back in the money of its call, plans/182, part 8.)
      .select({ contributorId: schema.contributions.contributorId, currency: schema.contributionPayments.currency })
      .from(schema.contributionPayments)
      .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(eq(schema.contributionPayments.id, refund.contributionPaymentId));
    await recordAdminAction({ adminId: input.adminId, action: CONTRIBUTION_REFUND_ACTION, targetUserId: gave?.contributorId ?? null, targetId: refund.id, detail: formatMoney(refund.amountCents, gave?.currency) }, tx);
    return true;
  });
}

/**
 * One line for one refund, read from the refund's own line: only a refund that is there, and that this admin
 * decided as an admin, is written down, with the amount the refund itself says. So a form that names a refund
 * somebody else made (a host's own, another admin's) writes nothing. The refund's line is held while this runs,
 * so a form sent twice at the same moment writes one line, not two. The line is about the customer of the call.
 * True when a line was written.
 */
export async function recordRefundAction(input: { adminId: string; refundId: string }): Promise<boolean> {
  return db.transaction(async (tx) => {
    // The admin's answer waits on this, so it does not wait long for a refund's line that another step holds.
    await tx.execute(sql`set local lock_timeout = '3s'`);
    const [refund] = await tx
      .select({ id: schema.refunds.id, paymentId: schema.refunds.paymentId, amountCents: schema.refunds.amountCents, decidedBy: schema.refunds.decidedBy, decidedAs: schema.refunds.decidedAs })
      .from(schema.refunds)
      .where(eq(schema.refunds.id, input.refundId))
      .for("update");
    if (!refund || refund.decidedAs !== "admin" || refund.decidedBy !== input.adminId) return false;
    const [written] = await tx
      .select({ id: schema.adminActions.id })
      .from(schema.adminActions)
      .where(and(eq(schema.adminActions.action, REFUND_ACTION), eq(schema.adminActions.targetId, refund.id)));
    if (written) return false;
    // (The money of the payment too: a refund's line names none of its own. plans/182, part 10.)
    const [call] = await tx.select({ customerId: schema.calls.customerId, currency: schema.payments.currency }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, refund.paymentId));
    await recordAdminAction({ adminId: input.adminId, action: REFUND_ACTION, targetUserId: call?.customerId ?? null, targetId: refund.id, detail: formatMoney(refund.amountCents, call?.currency) }, tx);
    return true;
  });
}
