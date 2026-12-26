/**
 * A refund that staff began on "Refund a call", written into the record of staff actions
 * (plans/178-admin-for-a-support-team.md, part 1). Before, such a refund stood only on the refund itself: the
 * record of what staff did, and the history on the customer's page, did not have it.
 */
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatMoney } from "@/lib/payments/access";
import { recordAdminAction } from "@/lib/safety/audit";

/** What the record calls it. "Asked for": the line is written when the refund is begun, whatever Stripe makes of it. */
export const REFUND_ACTION = "refund of a call asked for";

/**
 * One line for one refund. A refund's number is its form's number, so a form that is sent twice finds its line
 * there and writes no second one. The line is about the customer of the call. True when a line was written.
 */
export async function recordRefundAction(input: { adminId: string; refundId: string; paymentId: string; amountCents: number }): Promise<boolean> {
  const [written] = await db
    .select({ id: schema.adminActions.id })
    .from(schema.adminActions)
    .where(and(eq(schema.adminActions.action, REFUND_ACTION), eq(schema.adminActions.targetId, input.refundId)));
  if (written) return false;
  const [call] = await db.select({ customerId: schema.calls.customerId }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, input.paymentId));
  await recordAdminAction({ adminId: input.adminId, action: REFUND_ACTION, targetUserId: call?.customerId ?? null, targetId: input.refundId, detail: formatMoney(input.amountCents) });
  return true;
}
