/**
 * "Sam paid $420.00 in total" (plans/164-we-talked.md, rule 23): what one customer has paid one host, for the page
 * about that person. The founder, 23 December 2026: "Show what he paid", "with tips and membership".
 *
 * What his card was really charged for her: his calls with her that a card paid for (added time and a late
 * cancelling included), his membership months with her, and his tips to her. Less what went back to his card: a
 * refund, a month's money paid back or owed back, and a charge his bank took back after a dispute he won. It is
 * what HE paid, so it is more than what she earned: the fees are in it. Always in US dollars, the money every card
 * is charged in. A contribution to her project is not in it (not asked for).
 *
 * Nothing here decides who may be told: the page asks only for someone on her own list who was her customer.
 */
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";

const { calls, payments, memberships, membershipMonths, membershipRefunds, contributions, contributionPayments, disputes } = schema;

/** One charge of his card: what was taken, and what of it went back. Never less than nothing. */
const leftOf = (takenCents: number, backCents: number): number => Math.max(0, takenCents - backCents);

/** What this customer has paid this host, in cents. 0 when nothing was ever taken, or all of it went back. */
export async function paidTo(hostId: string, customerId: string): Promise<number> {
  const [callRows, monthRows, tipRows, lost] = await Promise.all([
    // His calls with her that a card paid for. (A member's call is paid by his month, counted below.)
    db
      .select({ id: payments.id, takenCents: payments.chargedCents, backCents: payments.refundedCents })
      .from(payments)
      .innerJoin(calls, eq(calls.id, payments.callId))
      .where(and(eq(payments.kind, "card"), eq(payments.status, "charged"), isNotNull(payments.chargedCents), eq(calls.hostId, hostId), eq(calls.customerId, customerId))),
    // His membership months with her whose money was taken.
    db
      .select({ id: membershipMonths.id, takenCents: membershipMonths.takenCents, paidBackCents: membershipMonths.paidBackCents, toPayBackCents: membershipMonths.toPayBackCents })
      .from(membershipMonths)
      .innerJoin(memberships, eq(memberships.id, membershipMonths.membershipId))
      .where(and(eq(memberships.hostId, hostId), eq(memberships.customerId, customerId), isNotNull(membershipMonths.takenCents))),
    // His tips to her that were taken.
    db
      .select({ id: contributionPayments.id, takenCents: contributionPayments.takenCents, backCents: contributionPayments.refundedCents })
      .from(contributionPayments)
      .innerJoin(contributions, eq(contributions.id, contributionPayments.contributionId))
      .where(and(eq(contributions.kind, "tip"), eq(contributions.hostId, hostId), eq(contributions.contributorId, customerId), isNotNull(contributionPayments.takenCents))),
    // What his bank took back from her for good.
    db
      .select({ paymentId: disputes.paymentId, monthId: disputes.monthId, tipId: disputes.contributionPaymentId, amountCents: disputes.amountCents })
      .from(disputes)
      .where(and(eq(disputes.hostId, hostId), eq(disputes.customerId, customerId), eq(disputes.outcome, "lost"))),
  ]);
  // A month's pay-back the founder closed as "nothing is owed after all" never reached his card (plans/127).
  const monthIds = monthRows.map((row) => row.id);
  const notOwed =
    monthIds.length > 0
      ? await db
          .select({ monthId: membershipRefunds.monthId, amountCents: membershipRefunds.amountCents })
          .from(membershipRefunds)
          .where(and(inArray(membershipRefunds.monthId, monthIds), eq(membershipRefunds.byHand, "not_owed")))
      : [];
  const sumBy = <T>(rows: T[], idOf: (row: T) => string | null, centsOf: (row: T) => number) => {
    const sums = new Map<string, number>();
    for (const row of rows) {
      const id = idOf(row);
      if (id) sums.set(id, (sums.get(id) ?? 0) + centsOf(row));
    }
    return sums;
  };
  const lostOfCall = sumBy(lost, (row) => row.paymentId, (row) => row.amountCents);
  const lostOfMonth = sumBy(lost, (row) => row.monthId, (row) => row.amountCents);
  const lostOfTip = sumBy(lost, (row) => row.tipId, (row) => row.amountCents);
  const notOwedOfMonth = sumBy(notOwed, (row) => row.monthId, (row) => row.amountCents);
  let total = 0;
  for (const row of callRows) total += leftOf(row.takenCents ?? 0, row.backCents + (lostOfCall.get(row.id) ?? 0));
  // A month his bank took money back from is frozen, and what is still owed back from it cannot be sent while that
  // money is with his bank: the two are the same money, so the larger of them is taken off, not both.
  for (const row of monthRows) total += leftOf(row.takenCents ?? 0, Math.max(0, row.paidBackCents - (notOwedOfMonth.get(row.id) ?? 0)) + Math.max(row.toPayBackCents, lostOfMonth.get(row.id) ?? 0));
  for (const row of tipRows) total += leftOf(row.takenCents ?? 0, row.backCents + (lostOfTip.get(row.id) ?? 0));
  return total;
}
