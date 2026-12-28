/**
 * What can be said about a line of "Owed by hand" from the line alone, with no database (owed-by-hand.ts has the
 * rest). Here: which lines are about a member's pay-back that could not go to the card, and the founder's two ways
 * to close such a line (plans/127-paid-by-hand.md).
 */

/**
 * The line id of the member's pay-back a line is about, when it is one whose tries ended for good
 * (membership/payback.ts, stopForGood; the key is written by takeback.ts, tellFoundersRefundStopped, as
 * "refund_failed:pay-back:<line id>:<person id>"). Null for every other line, also for a tip's or a contribution's
 * refund that failed: closing those stays a note and nothing more.
 */
const STOPPED_PAY_BACK = /^refund_failed:pay-back:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):/;
export const stoppedPayBackOf = (item: { reason: string; key: string }): string | null => (item.reason === "refund_failed" ? (STOPPED_PAY_BACK.exec(item.key)?.[1] ?? null) : null);

/**
 * One line as its writer hands it over (owed-by-hand.ts, writeOwedByHand). `currency` is the money the amount is in,
 * by Stripe's three letters: that of the payment, the take-back, the month or the contribution the line comes from.
 */
export type OwedItem = { personId: string; reason: string; amountCents: number; currency: string; event: string; paymentId?: string | null; debtId?: string | null; refundId?: string | null };

/**
 * The row one line is stored as: the amount with its own money beside it, and the key that keeps the same amount on
 * the list once. The money is never left to the column's default, which is US dollars.
 */
export function owedByHandRow<T extends OwedItem>(item: T) {
  return {
    personId: item.personId,
    reason: item.reason as T["reason"],
    amountCents: Math.max(0, item.amountCents),
    currency: item.currency.toLowerCase(),
    paymentId: item.paymentId ?? null,
    debtId: item.debtId ?? null,
    refundId: item.refundId ?? null,
    key: `${item.reason}:${item.event}:${item.personId}`,
  };
}

/** The founder's two ways to close a line about a member's stopped pay-back: Connect paid it another way, or nothing is owed after all. */
export type ClosedHow = "paid" | "not_owed";
export const isClosedHow = (value: unknown): value is ClosedHow => value === "paid" || value === "not_owed";
