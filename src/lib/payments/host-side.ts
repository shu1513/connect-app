/**
 * A payment made in a host's own name
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2c): what its hold
 * tells Stripe, and what arrived in the host's own Stripe account once it was taken.
 *
 * Such a payment is one whose `sellerCountry` is set (pay-way.ts). Maria's card is charged in
 * dollars, in Tom's name; Stripe turns the money into Tom's own and puts it in his Stripe account
 * at the taking, less the fee, which goes to Connect.
 */
import { and, asc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { statementSuffix } from "./host-account";
import { MoneyError } from "./operations";
import { stripe } from "./stripe";

/** What a hold in the host's name tells Stripe besides the usual: who the seller is, where the money goes, and the short name. */
export type HostWayHold = { on_behalf_of: string; transfer_data: { destination: string }; statement_descriptor_suffix: string };

/**
 * The extra fields of a hold for this payment: none for Connect's own way. For a payment made in
 * the host's name the host's Stripe account is the seller and where the money goes. A host
 * without an account cannot be paid this way, so nothing is held (it cannot be booked for money
 * either: a paid booking needs a payout account that is ready).
 */
export async function hostWayHold(payment: Pick<Payment, "sellerCountry">, hostId: string): Promise<HostWayHold | null> {
  if (!payment.sellerCountry) return null;
  const [host] = await db
    .select({ accountId: schema.hostSettings.stripeAccountId, name: schema.hostProfiles.displayName })
    .from(schema.hostProfiles)
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .where(eq(schema.hostProfiles.userId, hostId));
  if (!host?.accountId) throw new MoneyError("This host cannot take a payment just now.");
  return { on_behalf_of: host.accountId, transfer_data: { destination: host.accountId }, statement_descriptor_suffix: statementSuffix(host.name) };
}

/** What arrived in the host's own Stripe account for one taking, in the host's own money (its smallest unit). */
export type HostSide = { currency: string; arrivedAmount: number; netAmount: number; exchangeRate: string | null };

/**
 * Asks Stripe what a charge made in a host's name became in the host's account: the whole payment
 * as it arrived, what is the host's after the fee, and how many units of the host's money a
 * dollar became. Null while Stripe has not written all of it yet (in test mode it had after two seconds).
 */
export async function readHostSide(chargeId: string): Promise<HostSide | null> {
  const charge = await stripe().charges.retrieve(chargeId, { expand: ["transfer", "balance_transaction"] });
  const transfer = charge.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
  if (!transfer?.destination_payment || !transfer.destination) return null;
  const account = typeof transfer.destination === "string" ? transfer.destination : transfer.destination.id;
  const arrivedId = typeof transfer.destination_payment === "string" ? transfer.destination_payment : transfer.destination_payment.id;
  const arrived = await stripe().charges.retrieve(arrivedId, { expand: ["balance_transaction"] }, { stripeAccount: account });
  const line = arrived.balance_transaction && typeof arrived.balance_transaction === "object" ? arrived.balance_transaction : null;
  if (!line) return null;
  // The exchange rate is on Connect's own line of the charge. Until Stripe has written that too, nothing is
  // reported: what arrived is written down once, whole.
  const own = charge.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
  if (!own) return null;
  return { currency: line.currency, arrivedAmount: line.amount, netAmount: line.net, exchangeRate: own.exchange_rate != null ? String(own.exchange_rate) : null };
}

/**
 * Writes down what arrived in the host's account for a payment that was taken in the host's name,
 * once: a payment that has it already, or was not made that way, is left alone. True when it is
 * written down now.
 */
export async function noteHostSide(paymentId: string): Promise<boolean> {
  const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!payment?.sellerCountry || payment.status !== "charged" || payment.hostNetAmount !== null || !payment.stripeChargeId) return false;
  const side = await readHostSide(payment.stripeChargeId);
  if (!side) return false;
  const written = await db
    .update(schema.payments)
    .set({ hostCurrency: side.currency, hostArrivedAmount: side.arrivedAmount, hostNetAmount: side.netAmount, hostExchangeRate: side.exchangeRate, updatedAt: new Date() })
    .where(and(eq(schema.payments.id, paymentId), eq(schema.payments.status, "charged"), isNull(schema.payments.hostNetAmount)))
    .returning({ id: schema.payments.id });
  return written.length > 0;
}

/** For how long after a taking the helper keeps asking Stripe what arrived. After that a person has to look. */
const ASK_FOR_MS = 7 * 24 * 3_600_000;
/** From when a missing answer is said aloud on every round, so that the person who has to look hears of it in time. */
const SAY_AFTER_MS = 24 * 3_600_000;

/**
 * The helper's step: every payment taken in a host's name whose arrival is not written down yet is
 * asked about. One that Stripe cannot answer for yet is asked about again on the next pass.
 */
export async function noteHostSides(now: Date, log: (message: string, error?: unknown) => void = console.error): Promise<void> {
  const waiting = await db
    .select({ id: schema.payments.id, chargedAt: schema.payments.chargedAt })
    .from(schema.payments)
    .where(and(isNotNull(schema.payments.sellerCountry), eq(schema.payments.status, "charged"), isNull(schema.payments.hostNetAmount), gt(schema.payments.chargedAt, new Date(now.getTime() - ASK_FOR_MS))))
    .orderBy(asc(schema.payments.chargedAt))
    .limit(50);
  for (const { id, chargedAt } of waiting) {
    const noted = await noteHostSide(id).catch((error) => {
      log(`could not read what arrived in the host's account for payment ${id}; will retry`, error);
      return null;
    });
    if (noted === false && chargedAt && now.getTime() - chargedAt.getTime() > SAY_AFTER_MS) {
      log(`Stripe still does not say what arrived in the host's account for payment ${id}, taken on ${chargedAt.toISOString()}. It is asked for 7 days in all; look at it in Stripe.`);
    }
  }
}
