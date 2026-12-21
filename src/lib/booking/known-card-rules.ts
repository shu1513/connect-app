/**
 * Which card is known (plans/152-one-payment-for-a-call-now.md, part 3): the rule itself, on what ./known-card.ts
 * has read. Plain logic, so it can be tested without a database.
 */
import { bookedTotalCents } from "@/lib/payments/pricing";
import { PAY_AFTER } from "./now-rules";

/** One earlier payment of a call now that was paid for after the call, of this card or of this customer. */
export type EarlierPart = {
  callId: string;
  /** Whether the call was paid with the card that is asked about (and not only a call of the same customer with another card). */
  sameCard: boolean;
  currency: string;
  status: string;
  chargedCents: number | null;
  refundedCents: number;
  lowered: boolean;
  needsReview: boolean;
  /** He owes it, or owed it: the mark stays once it is paid. */
  owed: boolean;
  /** A bank is disputing it at this moment (the payment's own mark, set before the dispute's record is written). */
  disputed: boolean;
  /** What was charged was set by a person at Connect, after a review. */
  byStaff: boolean;
  /** The bank said no during this call. */
  bankSaidNo: boolean;
};

/** What a card must have paid before it is trusted with a first stretch at this price: the price of that whole stretch. */
export function knownNeedsCents(pricePer15Cents: number): number {
  return bookedTotalCents(pricePer15Cents, PAY_AFTER.knownFirstMinutes * 60);
}

/**
 * The rule itself, on what was read: no mark against in any part, nothing still waiting, and enough paid with this
 * card in this money. (Disputes are looked at apart: they also come from payments that are not calls.)
 */
export function knownFrom(parts: EarlierPart[], input: { currency: string; neededCents: number }): boolean {
  if (parts.some((part) => part.owed || part.bankSaidNo || part.disputed)) return false;
  if (parts.some((part) => part.status === "awaiting_payment" || part.status === "held")) return false;
  // A call counts by what was charged for it, and only when nothing of it was given back, lowered, held back for
  // staff or charged by staff after a review.
  const spoiled = new Set(parts.filter((part) => part.refundedCents > 0 || part.lowered || part.needsReview || part.byStaff).map((part) => part.callId));
  const paidCents = parts
    .filter((part) => part.sameCard && part.status === "charged" && part.currency === input.currency && !spoiled.has(part.callId))
    .reduce((sum, part) => sum + (part.chargedCents ?? 0), 0);
  return input.neededCents > 0 && paidCents >= input.neededCents;
}
