/**
 * "Sam supported me with $420.00 in total" (plans/164-we-talked.md, rule 23): what one customer has paid one host, for the page
 * about that person. The founder, 23 December 2026: "Show what he paid", "with tips and membership".
 *
 * What his card was really charged for her: his calls with her that a card paid for (added time and a late
 * cancelling included), his membership months with her, and his tips to her. Less what went back to his card: a
 * refund, a month's money paid back or owed back, and a charge his bank took back after a dispute he won. It is
 * what HE paid, so it is more than what she earned: the fees are in it. A contribution to her project is not in it
 * (not asked for).
 *
 * Each amount is in the money his card was charged in: US dollars, or the host's own money where her price was in
 * it (plans/182-a-hosts-own-currency.md, part 6). Someone who paid her in two moneys (she moved, part 11) has a sum
 * in each, and cents of two moneys are never added (rule 4; plans/182, part 12): "$300.00 + A$120.00".
 *
 * Nothing here decides who may be told: the page asks only for someone on her own list who was her customer.
 */
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { sumByMoney, type MoneySum } from "@/lib/home/money";

const { calls, payments, memberships, membershipMonths, membershipRefunds, contributions, contributionPayments, disputes, hostProfiles } = schema;

/** One charge of his card: what was taken, and what of it went back. Never less than nothing. */
const leftOf = (takenCents: number, backCents: number): number => Math.max(0, takenCents - backCents);

/**
 * What the questions below answer, each line with the money it is counted in (Stripe's three small letters): his
 * charges for calls, for membership months and for tips, and what his bank took back for good.
 */
export type PaidRows = {
  calls: readonly { id: string; currency: string; takenCents: number | null; backCents: number }[];
  months: readonly { id: string; currency: string; takenCents: number | null; paidBackCents: number; toPayBackCents: number; notOwedCents: number }[];
  tips: readonly { id: string; currency: string; takenCents: number | null; backCents: number }[];
  lost: readonly { paymentId: string | null; monthId: string | null; tipId: string | null; amountCents: number; currency: string }[];
};

/**
 * What those lines come to, in each money by itself (plans/182, rule 4; part 12): nothing for a money in which
 * nothing was ever taken, or all of it went back. `first`: the money of the host's price today, which stands first.
 * Without the database, so it can be tried on its own.
 */
export function paidFrom(rows: PaidRows, first?: string | null): MoneySum[] {
  // What his bank took back, by the charge it was taken from. A refund is counted on its own charge, so it is in
  // that charge's money already. A bank's figure need not be: one in another money than its charge is not cents of
  // that charge, so it is taken off nothing here (a person settles it by hand: plans/182, part 10, Astra's point 4).
  const lostBy = (idOf: (row: PaidRows["lost"][number]) => string | null) => {
    const sums = new Map<string, number>();
    for (const row of rows.lost) {
      const id = idOf(row);
      if (!id) continue;
      const key = `${id}|${row.currency.toLowerCase()}`;
      sums.set(key, (sums.get(key) ?? 0) + row.amountCents);
    }
    return (id: string, currency: string): number => sums.get(`${id}|${currency.toLowerCase()}`) ?? 0;
  };
  const lostOfCall = lostBy((row) => row.paymentId);
  const lostOfMonth = lostBy((row) => row.monthId);
  const lostOfTip = lostBy((row) => row.tipId);
  return sumByMoney(
    [
      ...rows.calls.map((row) => ({ currency: row.currency, cents: leftOf(row.takenCents ?? 0, row.backCents + lostOfCall(row.id, row.currency)) })),
      // A month his bank took money back from is frozen, and what is still owed back from it cannot be sent while that
      // money is with his bank: the two are the same money, so the larger of them is taken off, not both.
      ...rows.months.map((row) => ({ currency: row.currency, cents: leftOf(row.takenCents ?? 0, Math.max(0, row.paidBackCents - row.notOwedCents) + Math.max(row.toPayBackCents, lostOfMonth(row.id, row.currency))) })),
      ...rows.tips.map((row) => ({ currency: row.currency, cents: leftOf(row.takenCents ?? 0, row.backCents + lostOfTip(row.id, row.currency)) })),
    ],
    first,
  );
}

/** What this customer has paid this host, in each money by itself. Empty when nothing was ever taken, or all of it went back. */
export async function paidTo(hostId: string, customerId: string): Promise<MoneySum[]> {
  const [callRows, monthRows, tipRows, lost, [profile]] = await Promise.all([
    // His calls with her that a card paid for. (A member's call is paid by his month, counted below.)
    db
      .select({ id: payments.id, currency: payments.currency, takenCents: payments.chargedCents, backCents: payments.refundedCents })
      .from(payments)
      .innerJoin(calls, eq(calls.id, payments.callId))
      .where(and(eq(payments.kind, "card"), eq(payments.status, "charged"), isNotNull(payments.chargedCents), eq(calls.hostId, hostId), eq(calls.customerId, customerId))),
    // His membership months with her whose money was taken. With each, in the same reading: what of its paid-back
    // money the founder closed as "nothing is owed after all" (plans/127), which never reached his card.
    db
      .select({
        id: membershipMonths.id,
        currency: membershipMonths.currency,
        takenCents: membershipMonths.takenCents,
        paidBackCents: membershipMonths.paidBackCents,
        toPayBackCents: membershipMonths.toPayBackCents,
        notOwedCents: sql<number>`coalesce((select sum(${membershipRefunds.amountCents}) from ${membershipRefunds} where ${membershipRefunds.monthId} = ${membershipMonths.id} and ${membershipRefunds.byHand} = 'not_owed'), 0)`.mapWith(Number),
      })
      .from(membershipMonths)
      .innerJoin(memberships, eq(memberships.id, membershipMonths.membershipId))
      .where(and(eq(memberships.hostId, hostId), eq(memberships.customerId, customerId), isNotNull(membershipMonths.takenCents))),
    // His tips to her that were taken.
    db
      .select({ id: contributionPayments.id, currency: contributionPayments.currency, takenCents: contributionPayments.takenCents, backCents: contributionPayments.refundedCents })
      .from(contributionPayments)
      .innerJoin(contributions, eq(contributions.id, contributionPayments.contributionId))
      .where(and(eq(contributions.kind, "tip"), eq(contributions.hostId, hostId), eq(contributions.contributorId, customerId), isNotNull(contributionPayments.takenCents))),
    // What his bank took back from her for good, with the money of the bank's figure.
    db
      .select({ paymentId: disputes.paymentId, monthId: disputes.monthId, tipId: disputes.contributionPaymentId, amountCents: disputes.amountCents, currency: disputes.currency })
      .from(disputes)
      .where(and(eq(disputes.hostId, hostId), eq(disputes.customerId, customerId), eq(disputes.outcome, "lost"))),
    // The money of her price today: the sum in it stands first.
    db.select({ priceCurrency: hostProfiles.priceCurrency }).from(hostProfiles).where(eq(hostProfiles.userId, hostId)),
  ]);
  return paidFrom({ calls: callRows, months: monthRows, tips: tipRows, lost }, profile?.priceCurrency);
}
