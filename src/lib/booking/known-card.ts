/**
 * A known card (plans/152-one-payment-for-a-call-now.md, part 3).
 *
 * In a call now that is paid for after the call, the bank is asked for the first time shortly before the first 15
 * minutes are over: a test of whether the card works at all. A card that has already paid for calls now is spared
 * that test: its first stretch is 75 minutes (`PAY_AFTER.knownFirstMinutes`), so a call that ends before then is
 * one payment, asked for after the call.
 *
 * It is the card that is known, not the customer (the founder, 20 December 2026). A card is known when all of this
 * holds, at the moment the host accepts:
 *   - what it has paid for earlier calls now, with any host, adds up to at least the price of the 75 minutes it is
 *     now trusted for. One call is enough if it alone comes to that much. Only money that was really charged
 *     counts, in the money of this call, and only from a call nothing of which was refunded, lowered, owed or
 *     held back for staff;
 *   - neither the card nor the customer has ever owed for such a call, also not a part that was paid afterwards,
 *     and no bank has ever said no to either during such a call;
 *   - no such call of the card or of the customer is still waiting to be charged (so a second call on the same day
 *     is tested again, and nobody can line up several untested calls);
 *   - no payment of the card or of the customer was ever disputed at a bank, however the dispute ended.
 *
 * "Earlier calls" are calls now that were paid for after the call: only for those is Stripe's mark of the card
 * number kept (`bookings.cardFingerprint`).
 *
 * Nothing is stored about a card being known: it is read from the payments each time. The rule itself, on what was
 * read, is in ./known-card-rules.ts.
 */
import { and, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { knownFrom, knownNeedsCents, type EarlierPart } from "./known-card-rules";

type Reader = Pick<typeof db, "select">;

/** The money every call is charged in today (`payments.currency`): what a card paid in other money would not count. */
const CALL_CURRENCY = "usd";

/**
 * Whether this card is known, for a call now with this customer at this price. Asked in the step that fixes the
 * call, with the request's own card mark.
 */
export async function cardIsKnown(reader: Reader, input: { customerId: string; fingerprint: string; pricePer15Cents: number }): Promise<boolean> {
  const rows = await reader
    .select({
      id: schema.payments.id,
      callId: schema.calls.id,
      fingerprint: schema.bookings.cardFingerprint,
      currency: schema.payments.currency,
      status: schema.payments.status,
      chargedCents: schema.payments.chargedCents,
      refundedCents: schema.payments.refundedCents,
      loweredBy: schema.payments.loweredBy,
      needsReview: schema.payments.needsReview,
      unpaidAt: schema.payments.unpaidAt,
      payAfterStop: schema.calls.payAfterStop,
    })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .innerJoin(schema.bookings, eq(schema.bookings.callId, schema.calls.id))
    .where(and(eq(schema.payments.payAfter, true), or(eq(schema.calls.customerId, input.customerId), eq(schema.bookings.cardFingerprint, input.fingerprint))));
  const parts: EarlierPart[] = rows.map((row) => ({
    callId: row.callId,
    sameCard: row.fingerprint === input.fingerprint,
    currency: row.currency,
    status: row.status,
    chargedCents: row.chargedCents,
    refundedCents: row.refundedCents,
    lowered: row.loweredBy !== null,
    needsReview: row.needsReview,
    owed: row.unpaidAt !== null,
    bankSaidNo: row.payAfterStop === "bank_no",
  }));
  if (!knownFrom(parts, { currency: CALL_CURRENCY, neededCents: knownNeedsCents(input.pricePer15Cents) })) return false;
  // Ever disputed, however it ended: any payment of the customer's (a call, a membership, a contribution), and
  // any payment that was made with this card on another account.
  const ofTheCard = rows.filter((row) => row.fingerprint === input.fingerprint).map((row) => row.id);
  const [disputed] = await reader
    .select({ id: schema.disputes.id })
    .from(schema.disputes)
    .where(ofTheCard.length > 0 ? or(eq(schema.disputes.customerId, input.customerId), inArray(schema.disputes.paymentId, ofTheCard)) : eq(schema.disputes.customerId, input.customerId))
    .limit(1);
  return !disputed;
}
