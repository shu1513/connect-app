/**
 * The two levels of an admin (plans/178-admin-for-a-support-team.md, part 3): "master" and "support". The names and
 * the two levels are the founder's. A master may do everything. A support person may do everything but the short
 * list in the plan ("Master only"); the rules that can be said without a database are here, so they are tested by
 * themselves. No database, no React.
 */
import { moneyText } from "@/lib/home/money";
import { worthIn } from "@/lib/payments/pricing";

export type AdminRole = "master" | "support";

/** What the column `admins.role` holds, read safely: anything that is not "master" has the smaller level. */
export function roleOf(kept: string | null | undefined): AdminRole {
  return kept === "master" ? "master" : "support";
}

export const ROLE_WORDS: Record<AdminRole, string> = { master: "Master", support: "Support" };

/**
 * The most a support person gives back of one payment, all their refunds of it together. The founder's number (25
 * December 2026). The same number in the payment's own money (plans/182, part 10): 100.00 US dollars of a payment
 * in US dollars, 100.00 Australian dollars of one in Australian dollars.
 */
export const SUPPORT_REFUND_LIMIT_CENTS = 100_00;

/**
 * Why this refund is not a support person's to make, as the sentence they read; null when it is theirs. A master's
 * refund is never refused here.
 *
 * - After the host has collected, a refund is paid from the company's own money and makes the host owe: a master's.
 * - Before that, up to $100 of one payment. What staff or the host gave back of it earlier counts too, so a larger
 *   refund cannot be made in pieces.
 *
 * `currency`: the money of the payment. The two amounts are in it, and the sentences say the limit in it ("Up to
 * A$100.00 of one payment"); US dollars when it is not said.
 */
export function supportRefundRefusal(input: { role: AdminRole; collected: boolean; alreadyRefundedCents: number; amountCents: number; currency?: string }): string | null {
  const dollars = (cents: number) => moneyText(cents, input.currency);
  if (input.role === "master") return null;
  if (input.collected) return "The host has collected this money, so only a master can refund it. Nothing was given back.";
  // (As many times as much in a money whose unit is worth far less than a dollar: 1,000 kronor, 40,000 forints. plans/188.)
  const limit = supportRefundLimitCents(input.currency);
  const left = Math.max(0, limit - Math.max(0, input.alreadyRefundedCents));
  if (input.amountCents > left) {
    return left > 0
      ? `Up to ${dollars(limit)} of one payment can be given back here, and ${dollars(left)} of that is left. A larger refund goes to a master. Nothing was given back.`
      : `${dollars(limit)} of this payment has been given back already. A larger refund goes to a master. Nothing was given back.`;
  }
  return null;
}

/** The most a support person can still give back of a payment, for the form's own limit: in cents of the payment's own money, as what was given back of it is. */
export function supportRefundLeftCents(alreadyRefundedCents: number, currency?: string): number {
  return Math.max(0, supportRefundLimitCents(currency) - Math.max(0, alreadyRefundedCents));
}

/** The limit in the money of a payment: $100.00, A$100.00, 1,000 kronor (plans/188, `worthIn`). */
export function supportRefundLimitCents(currency?: string): number {
  return worthIn(SUPPORT_REFUND_LIMIT_CENTS, currency);
}

/**
 * "Nobody acts on themselves" (the plan's rule for both levels): whether one of the people a step is about is the
 * member of staff who presses it. A step about their own account, or about a call, payment, report or membership
 * they are in, is another member of staff's.
 */
export function isOwn(adminId: string, ...people: Array<string | null | undefined>): boolean {
  return people.some((id) => id === adminId);
}

/** What staff read when a step is about themselves. */
export const OWN_REFUSAL = "This is about your own account, or something you were part of: another member of staff does it. Nothing was changed.";
