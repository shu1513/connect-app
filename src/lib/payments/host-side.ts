/**
 * A payment made in a host's own name
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2c): what its hold
 * tells Stripe, and what arrived in the host's own Stripe account once it was taken.
 *
 * Such a payment is one whose `sellerCountry` is set (pay-way.ts). Maria's card is charged in
 * dollars, in Tom's name; Stripe turns the money into Tom's own and puts it in his Stripe account
 * at the taking, less the fee, which goes to Connect.
 */
import { and, asc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { statementSuffix } from "./host-account";
import { lockPayment, MoneyError } from "./operations";
import { ratePerDollar } from "./own-money";
import { accountOf, type MadeFor } from "./pay-way";
import { splitAfterRefunds } from "./pricing";
import { stripe } from "./stripe";

/** A request made while a payment is held: Stripe gets a short time to answer, and is not asked twice. */
const LOCKED_REQUEST = { timeout: 10_000, maxNetworkRetries: 0 };

/** What a hold in the host's name tells Stripe besides the usual: who the seller is, where the money goes, and the short name. */
export type HostWayHold = { on_behalf_of: string; transfer_data: { destination: string }; statement_descriptor_suffix: string };

/**
 * The extra fields of a hold for this payment: none for Connect's own way. For a payment made in
 * the host's name the Stripe account the payment was made for is the seller and where the money
 * goes: the account written on the payment (place.ts), also when the host has moved since and
 * another account is linked to her. A host without an account cannot be paid this way, so nothing
 * is held (it cannot be booked for money either: a paid booking needs a payout account that is ready).
 */
export async function hostWayHold(payment: MadeFor, hostId: string): Promise<HostWayHold | null> {
  if (!payment.sellerCountry) return null;
  const [host] = await db
    .select({ accountId: schema.hostSettings.stripeAccountId, name: schema.hostProfiles.displayName, country: schema.hostProfiles.country })
    .from(schema.hostProfiles)
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .where(eq(schema.hostProfiles.userId, hostId));
  const account = host ? accountOf(payment, host) : null;
  if (!host || !account) throw new MoneyError("This host cannot take a payment just now.");
  return { on_behalf_of: account, transfer_data: { destination: account }, statement_descriptor_suffix: statementSuffix(host.name) };
}

/** What arrived in the host's own Stripe account for one taking, in the host's own money (its smallest unit). */
export type HostSide = {
  currency: string;
  arrivedAmount: number;
  netAmount: number;
  exchangeRate: string | null;
  /** From when Stripe counts the money as available in the host's account (Stripe gives a day, as its first moment). */
  availableAt: Date;
};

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
  return { currency: line.currency, arrivedAmount: line.amount, netAmount: line.net, exchangeRate: own.exchange_rate != null ? ratePerDollar(own.exchange_rate, line.currency) : null, availableAt: new Date(line.available_on * 1000) };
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
    .set({ hostCurrency: side.currency, hostArrivedAmount: side.arrivedAmount, hostNetAmount: side.netAmount, hostExchangeRate: side.exchangeRate, hostAvailableAt: side.availableAt, updatedAt: new Date() })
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

/**
 * After a refund of a payment made in the host's name: sets the host's own Stripe account right.
 *
 * The refund itself took the host's part of the refunded money back out of the host's account, with
 * the fee still in it. So the fee Connect no longer keeps is given back to the host, to the cent
 * the books say (the fee as it was at the taking, less the fee after the refunds). Then what is
 * the host's of this payment, in the host's own money, is read from Stripe and written anew.
 *
 * It works from totals, never from one refund: "the fee Stripe has given back so far" is asked of
 * Stripe and only what is missing is given back, under a label that names the total. So it can be
 * run any number of times, by anyone, and after any number of refunds. True when the host's side
 * now stands for everything refunded so far.
 */
export async function settleHostSideAfterRefund(paymentId: string): Promise<boolean> {
  const [seen] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!seen?.sellerCountry || seen.status !== "charged" || seen.refundedCents <= (seen.hostSideRefundedCents ?? 0)) return Boolean(seen?.sellerCountry);
  // What arrived at the taking is written down first, with its exchange rate, if the helper has not got to it yet.
  if (seen.hostNetAmount === null && !(await noteHostSide(paymentId))) return false;

  // From here on with the payment held, so that only one of these steps runs for it at a time: two that ran side by
  // side after two refunds could each read "nothing given back yet" and together give back too much. (A refund's own
  // action waits meanwhile; Stripe is given a short time to answer.)
  return db.transaction(async (tx) => {
    const payment = await lockPayment(tx, paymentId);
    if (payment.status !== "charged" || !payment.stripeChargeId || payment.chargedCents === null || payment.originalFeeCents === null || payment.originalHostShareCents === null) return false;
    const refundedCents = payment.refundedCents;
    if (refundedCents <= (payment.hostSideRefundedCents ?? 0)) return true;
    // A share that has left for the host's bank: a refund after that is paid by Connect alone, and the host's part is
    // taken back later, with a notice (disputes/takeback.ts; plans/78, part 3a). Nothing moves in the host's account
    // now, and the fee stays where it is. (A refund from before the collecting was set right before it: a share is
    // not collected while its host's side is open.)
    if (payment.transferStatus === "sent") {
      await tx.update(schema.payments).set({ hostSideRefundedCents: refundedCents, updatedAt: new Date() }).where(eq(schema.payments.id, paymentId));
      return true;
    }
    const feeNow = splitAfterRefunds({ chargeCents: payment.chargedCents, refundedCents, originalHostShareCents: payment.originalHostShareCents }).feeCents;
    const feeBackCents = payment.originalFeeCents - feeNow;

    const charge = await stripe().charges.retrieve(payment.stripeChargeId, { expand: ["application_fee", "transfer"] }, LOCKED_REQUEST);
    const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
    const transfer = charge.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
    if (!fee || !transfer?.destination_payment || !transfer.destination) return false;
    if (fee.amount_refunded < feeBackCents) {
      await stripe().applicationFees.createRefund(fee.id, { amount: feeBackCents - fee.amount_refunded, metadata: { paymentId } }, { idempotencyKey: `feeback:${paymentId}:${feeBackCents}`, ...LOCKED_REQUEST });
    }

    // What is the host's of this payment now, in the host's own money: what arrived after the fee, less what the
    // refunds took back, plus the fee that came back. Each number is Stripe's own.
    const account = typeof transfer.destination === "string" ? transfer.destination : transfer.destination.id;
    const arrivedId = typeof transfer.destination_payment === "string" ? transfer.destination_payment : transfer.destination_payment.id;
    const arrived = await stripe().charges.retrieve(arrivedId, { expand: ["balance_transaction"] }, { stripeAccount: account, ...LOCKED_REQUEST });
    const line = arrived.balance_transaction && typeof arrived.balance_transaction === "object" ? arrived.balance_transaction : null;
    if (!line) return false;
    let feeCameBack = 0;
    for await (const back of stripe().applicationFees.listRefunds(fee.id, { limit: 100 }, LOCKED_REQUEST)) feeCameBack += back.amount;
    await tx
      .update(schema.payments)
      .set({ hostNetAmount: line.net - arrived.amount_refunded + feeCameBack, hostSideRefundedCents: refundedCents, updatedAt: new Date() })
      .where(eq(schema.payments.id, paymentId));
    return true;
  });
}

/** The helper's step: every refunded payment made in a host's name whose host's side is not set right yet. */
export async function settleHostSidesAfterRefunds(log: (message: string, error?: unknown) => void = console.error): Promise<void> {
  const waiting = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(and(isNotNull(schema.payments.sellerCountry), eq(schema.payments.status, "charged"), sql`${schema.payments.refundedCents} > coalesce(${schema.payments.hostSideRefundedCents}, 0)`))
    .orderBy(asc(schema.payments.updatedAt))
    .limit(50);
  for (const { id } of waiting) {
    await settleHostSideAfterRefund(id).catch((error) => log(`could not set the host's side of payment ${id} right after a refund; will retry`, error));
  }
}
