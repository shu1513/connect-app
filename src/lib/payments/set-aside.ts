/**
 * Earnings set aside for a refund a host gave after she had been paid for that call
 * (plans/210-a-hosts-refund-after-she-was-paid.md).
 *
 * Hana was paid $40.00 for Sam's call last Tuesday and has $95.00 ready now. She refunds Sam: $40.00 of her
 * $95.00 is set aside, in the books only, before Stripe is asked. Her next payment takes it first: it sends her
 * $55.00. The $40.00 never left Connect, so nothing has to come back from her bank.
 *
 * One amount for a refund, in one place of her earnings and one money (`earnings_set_asides`). What her payments
 * took of it is the sum of its lines in `set_aside_takes` whose transfer went through; a line whose transfer has
 * no answer yet counts as on its way, and one Stripe refused counts for nothing. Both are read in ONE statement,
 * so a transfer that is confirmed between two reads is never counted twice or not at all.
 */
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { schema } from "@/db";
import type { Tx } from "./operations";

type Reader = Pick<Tx, "select">;

/** A set-aside with something left to take. */
export type OpenSetAside = { id: string; place: string; currency: string; leftCents: number };

/**
 * What is still set aside for this host, oldest first: each amount less what was taken of it and what is on its
 * way. Read with her collection row locked wherever something is decided from it (a collection, a refund).
 */
export async function openSetAsides(reader: Reader, hostId: string): Promise<OpenSetAside[]> {
  // (Every column is named with its table: a query on one table writes its columns bare, and a bare "id" inside
  // the inner query would be the action's.)
  const used = sql<number>`coalesce((
    select sum("set_aside_takes"."cents")
    from "set_aside_takes"
    inner join "money_operations" on "money_operations"."id" = "set_aside_takes"."operation_id"
    where "set_aside_takes"."set_aside_id" = "earnings_set_asides"."id" and "money_operations"."status" in ('started', 'succeeded')
  ), 0)::int`;
  const rows = await reader
    .select({ id: schema.earningsSetAsides.id, place: schema.earningsSetAsides.place, currency: schema.earningsSetAsides.currency, amountCents: schema.earningsSetAsides.amountCents, used })
    .from(schema.earningsSetAsides)
    .where(and(eq(schema.earningsSetAsides.hostId, hostId), eq(schema.earningsSetAsides.status, "set_aside")))
    .orderBy(schema.earningsSetAsides.createdAt, schema.earningsSetAsides.id);
  return rows.map((row) => ({ id: row.id, place: row.place, currency: row.currency, leftCents: row.amountCents - row.used })).filter((row) => row.leftCents > 0);
}

/** How much is still set aside in one place and money. */
export const setAsideIn = (open: readonly OpenSetAside[], place: string, currency: string): number =>
  open.reduce((sum, one) => (one.place === place && one.currency === currency ? sum + one.leftCents : sum), 0);

/**
 * Which set-aside each carried cent goes to: the oldest is filled first. `carried` is what each share carries, in
 * the order of the shares; the answer is in the same order.
 */
export function takesOf(open: readonly OpenSetAside[], place: string, currency: string, carried: readonly number[]): Array<Array<{ setAsideId: string; cents: number }>> {
  const left = open.filter((one) => one.place === place && one.currency === currency).map((one) => ({ ...one }));
  return carried.map((cents) => {
    const parts: Array<{ setAsideId: string; cents: number }> = [];
    let toPlace = cents;
    for (const one of left) {
      if (toPlace === 0) break;
      const part = Math.min(toPlace, one.leftCents);
      if (part === 0) continue;
      parts.push({ setAsideId: one.id, cents: part });
      one.leftCents -= part;
      toPlace -= part;
    }
    // Cannot happen: what is carried is never more than what is set aside.
    if (toPlace !== 0) throw new Error("More was carried for a refund than is set aside.");
    return parts;
  });
}

/**
 * Whether Stripe's answer to a refund she gave out of her earnings is not known yet. While it is not, no collection
 * of hers is made (rule 4): a collection could take the amount, Stripe could then say no, and letting the set-aside
 * go would not give her the money back.
 */
export async function setAsideAnswerUnknown(reader: Reader, hostId: string): Promise<boolean> {
  // (Asked of the refund's own line, not of the amount set aside: a refund that takes nothing from her share, a
  // cent of Connect's own fee, sets nothing aside and is waited for all the same. Such a refund is always of a
  // call's own payment.)
  const [one] = await reader
    .select({ id: schema.refunds.id })
    .from(schema.refunds)
    .innerJoin(schema.payments, eq(schema.payments.id, schema.refunds.paymentId))
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(schema.calls.hostId, hostId), eq(schema.refunds.fromEarnings, true), eq(schema.refunds.status, "in_progress")))
    .limit(1);
  return one !== undefined;
}

/** Stripe clearly said no to the refund: nothing is kept back for it any more. Run in the step that records the no. */
export async function letSetAsideGo(tx: Tx, refundId: string): Promise<void> {
  await tx.update(schema.earningsSetAsides).set({ status: "let_go", letGoAt: new Date() }).where(and(eq(schema.earningsSetAsides.id, refundId), eq(schema.earningsSetAsides.status, "set_aside")));
}

/**
 * What the app counts as refunded of this payment although Stripe no longer does: refunds the host gave out of her
 * earnings after she was paid (plans/210) that Stripe confirmed and then reported as failed. Such a refund stands in
 * the books (the guest is still owed it, by hand, and her earnings stay used for it), while at Stripe the money is
 * back on the charge. So wherever the app's total of refunds is held against Stripe's, this much is taken off first.
 */
export async function cameBackCents(reader: Reader, paymentId: string): Promise<number> {
  const [row] = await reader
    .select({ total: sql<number>`coalesce(sum(${schema.refunds.amountCents}), 0)::int` })
    .from(schema.refunds)
    .where(and(eq(schema.refunds.paymentId, paymentId), eq(schema.refunds.fromEarnings, true), eq(schema.refunds.status, "done"), isNotNull(schema.refunds.failedLateAt)));
  return row?.total ?? 0;
}

