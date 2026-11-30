/**
 * Where a person can read about the dispute over a piece of money (plans/47, part 1).
 */
import { and, desc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dispute, Payment } from "@/db/schema";
import { disputePath } from "./record";

/** Stripe's own ids for disputes, and nothing else: the id goes into a page address, and into the address of the app's screen. */
export const DISPUTE_ID = /^[A-Za-z0-9_]{5,80}$/;

/**
 * A dispute, for someone who may open its page: the host whose money it is about, and the founder
 * (logged in as an admin). For anyone else, and for a dispute that does not exist, null: the page
 * then says "not found" for both, so it gives nothing away. The customer has no page here.
 */
export async function disputeForViewer(disputeId: string, viewer: { id: string }, founder: boolean): Promise<Dispute | null> {
  const [dispute] = await db.select().from(schema.disputes).where(eq(schema.disputes.id, disputeId));
  if (!dispute) return null;
  return dispute.hostId === viewer.id || founder ? dispute : null;
}

/**
 * For each of these shares that has a recorded dispute: the page of the dispute that holds its
 * money, and whether that dispute is lost. A share's money can come from a call's own card payment,
 * from a membership's month, or from a contribution's payment; the dispute is over whichever was
 * charged at Stripe. With several disputes on one charge, the one that holds the money is shown:
 * one that has not ended first, then a lost one, and only then any other (the latest of each).
 */
export async function disputePagesOf(payments: Payment[]): Promise<Map<string, { id: string; path: string; lost: boolean }>> {
  const pages = new Map<string, { id: string; path: string; lost: boolean }>();
  if (payments.length === 0) return pages;
  const ids = (pick: (payment: Payment) => string | null) => [...new Set(payments.flatMap((payment) => pick(payment) ?? []))];
  const own = ids((p) => (p.monthId || p.contributionPaymentId ? null : p.id));
  const months = ids((p) => p.monthId);
  const contributed = ids((p) => p.contributionPaymentId);
  const rows = await db
    .select({ id: schema.disputes.id, paymentId: schema.disputes.paymentId, monthId: schema.disputes.monthId, contributionPaymentId: schema.disputes.contributionPaymentId, outcome: schema.disputes.outcome })
    .from(schema.disputes)
    .where(
      or(
        own.length > 0 ? inArray(schema.disputes.paymentId, own) : undefined,
        months.length > 0 ? inArray(schema.disputes.monthId, months) : undefined,
        contributed.length > 0 ? inArray(schema.disputes.contributionPaymentId, contributed) : undefined,
      ),
    )
    .orderBy(desc(schema.disputes.openedAt));
  // Within each group the latest first (the order above).
  const inOrder = [...rows.filter((row) => !row.outcome), ...rows.filter((row) => row.outcome === "lost"), ...rows.filter((row) => row.outcome && row.outcome !== "lost")];
  for (const payment of payments) {
    const found = inOrder.find((row) => (payment.monthId ? row.monthId === payment.monthId : payment.contributionPaymentId ? row.contributionPaymentId === payment.contributionPaymentId : row.paymentId === payment.id));
    if (found) pages.set(payment.id, { id: found.id, path: disputePath(found.id), lost: found.outcome === "lost" });
  }
  return pages;
}

/**
 * A host's own disputes as a short list, for the phone app's earnings screen
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md): every one that has not ended, the newest
 * first, and then the latest few that have, by the day they ended.
 *
 * `callsAndMonthsOnly`: only disputes over a call's payment or a membership's month. The others
 * are left out by the database itself, before the latest are picked, so that they can never push
 * one of these out of the list.
 */
export async function disputesOfHost(hostId: string, endedShown: number, callsAndMonthsOnly: boolean): Promise<Dispute[]> {
  const mine = and(eq(schema.disputes.hostId, hostId), callsAndMonthsOnly ? isNull(schema.disputes.contributionPaymentId) : undefined);
  const open = await db.select().from(schema.disputes).where(and(mine, isNull(schema.disputes.outcome))).orderBy(desc(schema.disputes.openedAt));
  const ended = await db.select().from(schema.disputes).where(and(mine, isNotNull(schema.disputes.outcome))).orderBy(desc(schema.disputes.endedAt)).limit(endedShown);
  // (One that ended between the two reads is shown once, as ended.)
  const over = new Set(ended.map((row) => row.id));
  return [...open.filter((row) => !over.has(row.id)), ...ended];
}
