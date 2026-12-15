/**
 * A call now that is paid for after the call (plans/85-call-now-pay-after.md, decision 5): what the helper does
 * with a stretch of such a call that is over and whose price is not held.
 *
 * It waits for the call's final record, as every charge does. Then:
 *   - nothing is owed for the stretch (nobody was there, or under the smallest charge): the payment is closed;
 *   - the bank was never asked for it (the call ended before this stretch's turn came): it is asked now, on the
 *     saved card, for exactly what the record gives, and once;
 *   - the bank was asked and said no: the customer owes it from this moment (`unpaidAt`). The helper then leaves
 *     the payment alone; it is paid by hand.
 * A stretch that is held is not this file's: its money is taken like every call's, about a day later (take.ts).
 */
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { queueOwedEmails } from "@/lib/booking/emails";
import { standInReferenceOf } from "@/lib/safety/stand-in-words";
import { NoLongerUnpaidError, releasePayment } from "./actions";
import { placeHoldWithSavedCard } from "./hold";
import { OutcomeUnknownError } from "./operations";
import { owedFor } from "./owed";
import { stripe } from "./stripe";

function log(message: string) {
  console.log(`[pay after] ${message}`);
}

/**
 * Writes down that the customer owes this payment, if it still waits, and tells him and the host. Once; the first
 * moment stands.
 *
 * `owedCents`: what the record gives for this part, when it gives an amount. That is what he owes, and what he is
 * asked for when he pays by hand: if the bank was asked for more (the whole part, during the call), what was made
 * at Stripe for it is cancelled first, so that a new one is made for the right amount.
 */
async function markUnpaid(payment: Payment, call: Call, now: Date, owedCents: number | null): Promise<void> {
  let cents = payment.bookedCents;
  if (owedCents !== null && owedCents !== payment.bookedCents) {
    let free = !payment.stripePaymentIntentId;
    if (payment.stripePaymentIntentId) {
      const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId);
      // The bank has it after all (an answer that came late): not owed. The helper's own step writes that down.
      if (["requires_capture", "processing", "succeeded"].includes(intent.status)) return;
      if (intent.status !== "canceled") await stripe().paymentIntents.cancel(intent.id);
      free = true;
    }
    if (free) cents = owedCents;
  }
  await db.transaction(async (tx) => {
    const [marked] = await tx
      .update(schema.payments)
      .set({ unpaidAt: now, bookedCents: cents, updatedAt: new Date() })
      // Only while what stands at Stripe for it is what this step looked at: if something was made for it meanwhile
      // (he pressed "pay" in this very moment), nothing is marked now, and the helper's next round reads it afresh.
      .where(
        and(
          eq(schema.payments.id, payment.id),
          eq(schema.payments.status, "awaiting_payment"),
          isNull(schema.payments.unpaidAt),
          // (Never for a part that a report has made wait meanwhile: see settleUnheldPayAfter.)
          eq(schema.payments.needsReview, false),
          payment.stripePaymentIntentId ? eq(schema.payments.stripePaymentIntentId, payment.stripePaymentIntentId) : isNull(schema.payments.stripePaymentIntentId),
        ),
      )
      .returning({ id: schema.payments.id });
    if (!marked) return;
    const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    if (booking) await queueOwedEmails(tx, booking, cents);
  });
}

/** For one waiting payment of a finished "paid for afterwards" call. Safe to run again and again. */
export async function settleUnheldPayAfter(payment: Payment, call: Call, now: Date): Promise<void> {
  if (!payment.payAfter || payment.status !== "awaiting_payment" || payment.unpaidAt) return;
  // The customer reported that someone else took this call (plans/62-stand-in-hosts.md, part 1, decision 3): the
  // money waits. His bank is not asked and nothing is written down as owed until staff have decided; then the part
  // is closed, or its mark comes off and this step goes on as for every call (stand-in.ts).
  if (payment.needsReview && standInReferenceOf(payment.reviewReason) !== null) return;
  const tries = await db.select({ status: schema.moneyOperations.status }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.kind, "hold")));
  // A try whose answer is not known yet: the helper's first job finds out, and this payment is looked at again.
  if (tries.some((one) => one.status === "started")) return;

  const owed = await owedFor(call, payment, now);
  if (owed.is === "not_final") return;
  if (owed.is === "amount" && owed.cents === 0) {
    try {
      await releasePayment({ paymentId: payment.id, note: "Nothing was owed for this part of the call.", unpaidWith: payment.stripePaymentIntentId ?? null });
      log(`closed payment ${payment.id}: nothing owed`);
    } catch (error) {
      if (!(error instanceof NoLongerUnpaidError)) throw error;
    }
    return;
  }
  if (tries.length > 0) {
    // The bank was asked (during the call, or by the step below) and no yes is written down.
    await markUnpaid(payment, call, now, owed.is === "amount" ? owed.cents : null);
    log(`payment ${payment.id} of call ${call.id} is owed by the customer: the bank said no`);
    return;
  }

  // The bank was never asked for this stretch. Once, on the saved card.
  const [booking] = await db.select({ card: schema.bookings.stripePaymentMethodId }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
  if (!booking?.card) {
    await markUnpaid(payment, call, now, owed.is === "amount" ? owed.cents : null);
    log(`payment ${payment.id} of call ${call.id} is owed by the customer: no saved card is left to ask`);
    return;
  }
  let asking = payment;
  // (If something was made at Stripe for it already and no try is written down, a helper stopped in between: the
  // bank is asked for the amount as it stands. What is taken is what the record gives, never more.)
  if (owed.is === "amount" && !payment.stripePaymentIntentId) {
    // Exactly what the record gives, in place of the whole stretch (only while nothing is made at Stripe for it).
    // When the record is incomplete, the whole stretch is asked for and the founder decides, as for any call.
    const [exact] = await db
      .update(schema.payments)
      .set({ bookedCents: owed.cents, updatedAt: new Date() })
      .where(and(eq(schema.payments.id, payment.id), eq(schema.payments.status, "awaiting_payment"), isNull(schema.payments.stripePaymentIntentId)))
      .returning();
    if (!exact) return;
    asking = exact;
  }
  const [customer] = await db.select().from(schema.user).where(eq(schema.user.id, call.customerId));
  try {
    const result = await placeHoldWithSavedCard({ payment: asking, call, customer, paymentMethodId: booking.card, now });
    if (result === "held") log(`the bank said yes to payment ${payment.id} of call ${call.id}, asked after the call`);
    else {
      // (Read again: the asking has just made something at Stripe for it, and the marking goes by the payment as it stands.)
      const [asked] = await db.select().from(schema.payments).where(eq(schema.payments.id, payment.id));
      await markUnpaid(asked ?? asking, call, now, owed.is === "amount" ? owed.cents : null);
      log(`payment ${payment.id} of call ${call.id} is owed by the customer: the bank said no after the call`);
    }
  } catch (error) {
    if (!(error instanceof OutcomeUnknownError)) throw error;
    log(`the bank's answer for payment ${payment.id} is not known yet; the helper finds out`);
  }
}
