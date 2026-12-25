/**
 * A customer who owes for a call that is paid for afterwards (plans/85-call-now-pay-after.md, decisions 8 and 10).
 *
 * He owes when the bank said no to a part of such a call: its payment still waits and carries the moment it became
 * owed (`payments.unpaid_at`, written in ./pay-after.ts). While he owes:
 *   - he cannot ask for or book any new call, with any host, paid or free or from a membership;
 *   - the card that owes cannot be used for a call now on any other account either (Stripe's mark of the card
 *     number, written on the request at the card step).
 * He pays on the call's page, by hand (./steps.ts). The moment the money is held he owes nothing: nothing is stored
 * on the person, it is read from the payments each time, so the stop lifts by itself and no person at Connect is
 * involved. It is not the app's safety pause: calls he had already booked stay, and his memberships run on.
 */
import { and, eq, isNotNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { APP_NAME } from "@/lib/home/app-name";

type Reader = Pick<typeof db, "select">;

/**
 * Said to a customer who owes, wherever he tries to ask for or book a call. The sentence is written among what
 * booking refuses with, so that a refusal thrown with it is said in the reader's language (plans/171, piece 2h).
 */
export const OWES = BOOKING_REFUSALS.owes;
/** How a request for a call now ends whose card still owes on some account. Read after "Your request ended:". */
export const CARD_OWES = `this card still owes for an earlier call now on ${APP_NAME}, so it cannot be used for another one until that is paid`;

/**
 * What stops him: a part that is owed (the bank said no, the call's record is final, and what he owes is written
 * down), and also a part the bank said no to during a call whose record is not final
 * yet (a few minutes after the call). Without the second, he could ask the next host in those minutes, with the
 * card that has just failed. If the record then gives nothing to pay, that payment is closed and stops nobody.
 * (Read with the payment's call joined.)
 */
const stops = () =>
  and(eq(schema.payments.payAfter, true), eq(schema.payments.status, "awaiting_payment"), or(isNotNull(schema.payments.unpaidAt), eq(schema.calls.payAfterStop, "bank_no")));

/** Why this person cannot ask for or book a new call right now, in words for them, or null if they owe nothing. */
export async function whyOwes(reader: Reader, customerId: string): Promise<string | null> {
  const [one] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(stops(), eq(schema.calls.customerId, customerId)))
    .limit(1);
  return one ? OWES : null;
}

/** Whether a card with this mark (Stripe's, the same on every account) still owes for a call now, on any account. */
export async function cardOwes(reader: Reader, fingerprint: string): Promise<boolean> {
  const [one] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .innerJoin(schema.bookings, eq(schema.bookings.callId, schema.payments.callId))
    .where(and(stops(), eq(schema.bookings.cardFingerprint, fingerprint)))
    .limit(1);
  return Boolean(one);
}

/**
 * The payment of this call that its customer owes or owed: the one he pays by hand (there is never more than one,
 * since the call got no more time after the bank's no). Still given once it is held or taken, so that the page he
 * paid on is told the truth about that payment, and not about another part of the call.
 */
export async function owedPaymentOf(callId: string, reader: Reader = db): Promise<Payment | null> {
  const [payment] = await reader.select().from(schema.payments).where(and(eq(schema.payments.payAfter, true), isNotNull(schema.payments.unpaidAt), eq(schema.payments.callId, callId))).limit(1);
  return payment ?? null;
}
