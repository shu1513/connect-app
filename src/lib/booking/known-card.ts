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
 *   - no payment of the customer, or of anyone else who paid for a call now with this card, was ever disputed at a
 *     bank, whatever the payment was for and however the dispute ended. (A dispute about a booked call, a membership
 *     or a contribution that someone else paid with this card, without ever using it for a call now, is not seen:
 *     the card's mark is kept for calls now only.)
 *
 * "Earlier calls" are calls now that were paid for after the call: only for those is Stripe's mark of the card
 * number kept (`bookings.cardFingerprint`).
 *
 * Nothing is stored about a card being known: it is read from the payments each time. The rule itself, on what was
 * read, is in ./known-card-rules.ts.
 */
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { knownFrom, knownNeedsCents, type EarlierPart } from "./known-card-rules";

type Reader = Pick<typeof db, "select">;

/**
 * Whether this card is known, for a call now with this customer at this price, in the money of that call
 * (plans/182, part 6): what the card paid in other money does not count, so Sam's calls in US dollars do not make
 * his card known for a call in Australian dollars. Asked in the step that fixes the
 * call, with the request's own card mark, and with the card locked (`accept` in bookings.ts): two calls with one
 * card are fixed one after the other, so the second sees the first still waiting to be charged.
 */
export async function cardIsKnown(reader: Reader, input: { customerId: string; fingerprint: string; pricePer15Cents: number; currency: string }): Promise<boolean> {
  // The calls now this card paid for, on any account; and this customer's, with any card. Each by its own index.
  const ofCard = await reader
    .select({ callId: schema.bookings.callId, customerId: schema.bookings.customerId })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.cardFingerprint, input.fingerprint), eq(schema.bookings.payAfter, true), isNotNull(schema.bookings.callId)));
  if (ofCard.length === 0) return false;
  const ofCustomer = await reader.select({ id: schema.calls.id }).from(schema.calls).where(and(eq(schema.calls.customerId, input.customerId), eq(schema.calls.payAfter, true)));
  const cardCalls = new Set(ofCard.map((row) => row.callId!));
  const rows = await reader
    .select({
      callId: schema.calls.id,
      currency: schema.payments.currency,
      status: schema.payments.status,
      chargedCents: schema.payments.chargedCents,
      chargeReason: schema.payments.chargeReason,
      refundedCents: schema.payments.refundedCents,
      loweredBy: schema.payments.loweredBy,
      needsReview: schema.payments.needsReview,
      unpaidAt: schema.payments.unpaidAt,
      disputeOpen: schema.payments.disputeOpen,
      payAfterStop: schema.calls.payAfterStop,
    })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(eq(schema.payments.payAfter, true), inArray(schema.payments.callId, [...new Set([...cardCalls, ...ofCustomer.map((row) => row.id)])])));
  const parts: EarlierPart[] = rows.map((row) => ({
    callId: row.callId,
    sameCard: cardCalls.has(row.callId),
    currency: row.currency,
    status: row.status,
    chargedCents: row.chargedCents,
    refundedCents: row.refundedCents,
    lowered: row.loweredBy !== null,
    needsReview: row.needsReview,
    owed: row.unpaidAt !== null,
    disputed: row.disputeOpen,
    byStaff: row.chargeReason === "admin",
    bankSaidNo: row.payAfterStop === "bank_no",
  }));
  if (!knownFrom(parts, { currency: input.currency, neededCents: knownNeedsCents(input.pricePer15Cents) })) return false;
  // Ever disputed, however it ended: any payment (a call, a membership, a contribution) of the customer, or of
  // anyone else who paid for a call now with this card.
  const people = [...new Set([input.customerId, ...ofCard.map((row) => row.customerId)])];
  const [disputed] = await reader.select({ id: schema.disputes.id }).from(schema.disputes).where(inArray(schema.disputes.customerId, people)).limit(1);
  if (disputed) return false;
  // And a dispute that is open on a payment for any call of theirs, booked ones too: the payment is marked before
  // the dispute's own record is written, and that record can come late.
  const [marked] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(inArray(schema.calls.customerId, people), eq(schema.payments.disputeOpen, true)))
    .limit(1);
  return !marked;
}
