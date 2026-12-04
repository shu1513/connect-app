/**
 * "Collect earnings" for a host who is paid in the host's own name
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2d, second half).
 *
 * For such a host the money of a call is already in the host's own Stripe account, in the host's
 * own money, from the moment the call was paid. So a collection sends nothing there. It asks
 * Stripe for one payment from that account to the host's bank, for all the shares of the
 * collection together, after the collection charge was taken out of the account.
 *
 * The collection itself is accepted as every collection is (collect.ts): the same locks, the same
 * reasons to wait, one written-down action for each share. Only the sending differs, and it is
 * this file. Its order:
 *
 *   1. A last look at Stripe's balance. If Stripe has not made all of the money available,
 *      nothing is taken and nothing is paid: every share stays ready for a later collection.
 *   2. The collection charge is taken from the share that carries it, in the host's money
 *      (Stripe counts everything about such a payment in the host's money).
 *   3. One payment to the host's bank, for exactly what is the host's of these shares now.
 *   4. Every share is marked as sent.
 *
 * From step 2 on nothing is given up: a step that did not go through is tried again by the
 * helper, and each step first asks Stripe whether it was already done, so nothing is taken or
 * paid twice.
 */
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { applyTransferSent, type TransferParams } from "./actions";
import { failOperation, finishOperation } from "./operations";
import { inOwnMoney } from "./own-money";
import { smallestPayoutOf } from "./pay-way";
import { stripe } from "./stripe";

type Share = { operationId: string; payment: Payment; params: TransferParams };

/** The shares of this collection that are paid from the host's own account and whose action is still open. */
async function openShares(collectionId: string): Promise<Share[]> {
  const rows = await db
    .select({ operation: schema.moneyOperations, payment: schema.payments })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .innerJoin(schema.payments, eq(schema.payments.id, schema.collectionItems.paymentId))
    .where(and(eq(schema.collectionItems.collectionId, collectionId), eq(schema.moneyOperations.status, "started")));
  return rows
    .map(({ operation, payment }) => ({ operationId: operation.id, payment, params: JSON.parse(operation.params) as TransferParams }))
    .filter((share) => share.params.fromOwnAccount === true);
}

/** What Stripe has for one payment made in the host's name: its transfer into the host's account, and the payment as it stands there. */
async function atStripe(payment: Payment) {
  const charge = await stripe().charges.retrieve(payment.stripeChargeId!, { expand: ["transfer", "application_fee"] }, HELD);
  const transfer = charge.transfer && typeof charge.transfer === "object" ? charge.transfer : null;
  const fee = charge.application_fee && typeof charge.application_fee === "object" ? charge.application_fee : null;
  if (!transfer?.destination_payment || !transfer.destination || !fee) throw new Error(`Stripe has no transfer or fee for payment ${payment.id} yet.`);
  const account = typeof transfer.destination === "string" ? transfer.destination : transfer.destination.id;
  const arrivedId = typeof transfer.destination_payment === "string" ? transfer.destination_payment : transfer.destination_payment.id;
  /** What is the host's of this payment now: what arrived after the fee, less everything taken back, plus the fee that came back. */
  const ownNow = async (): Promise<number> => {
    const arrived = await stripe().charges.retrieve(arrivedId, { expand: ["balance_transaction"] }, { stripeAccount: account, ...HELD });
    const line = arrived.balance_transaction && typeof arrived.balance_transaction === "object" ? arrived.balance_transaction : null;
    if (!line) throw new Error(`Stripe has no line in the host's account for payment ${payment.id} yet.`);
    let feeCameBack = 0;
    for await (const back of stripe().applicationFees.listRefunds(fee.id, { limit: 100 }, HELD)) feeCameBack += back.amount;
    return line.net - arrived.amount_refunded + feeCameBack;
  };
  return { transferId: transfer.id, ownNow };
}

/**
 * Whether Stripe could not pay these shares to the bank right now, and why: it has not made all of the money
 * available, or what would be paid after the charge is less than the smallest amount it pays to a bank in the
 * host's country. Null when it can. Asked before anything of a collection has moved.
 */
async function cannotPay(account: string, currency: string, shares: Share[], chargeAmount: number): Promise<string | null> {
  const needed = shares.reduce((sum, share) => sum + share.payment.hostNetAmount!, 0);
  const balance = await stripe().balance.retrieve({}, { stripeAccount: account, ...HELD });
  const available = balance.available.find((line) => line.currency === currency)?.amount ?? 0;
  if (available < needed) return "Stripe had not made all of this money available.";
  const country = shares[0].payment.sellerCountry;
  if (country && needed - chargeAmount < smallestPayoutOf(country)) return "What was ready was less than the smallest amount Stripe pays to a bank in the host's country.";
  return null;
}

/**
 * Pays the shares of one accepted collection from the host's own Stripe account to the host's
 * bank. Safe to run again, by anyone, at any time: it does only what is still to do.
 *
 * One at a time for a collection: the press and the helper, or two helpers, never work on the same
 * collection side by side. Otherwise one of them could look at Stripe's balance just after the
 * other had paid, find it short, and write "nothing was paid" over a payment that was made. Whoever
 * comes takes the collection for a limited time, written on the collection itself (so no database
 * connection is held while Stripe is asked); whoever finds it taken leaves it to that one. The
 * helper comes back in any case, also after a runner that died: its time runs out.
 *
 * A runner that is slow must never work past its time, when the next one may have begun: it gives
 * itself less time than it took the collection for, looks at the clock before every step that
 * changes anything, and stops when that time is over (the helper then goes on from what is
 * written down). And it lets go only of its own taking, never of the next runner's.
 */
export async function sendFromOwnAccount(collectionId: string): Promise<void> {
  const [mine] = await db
    .update(schema.collections)
    .set({ ownSendingUntil: sql`date_trunc('milliseconds', now()) + interval '10 minutes'` })
    .where(and(eq(schema.collections.id, collectionId), or(isNull(schema.collections.ownSendingUntil), lt(schema.collections.ownSendingUntil, sql`now()`))))
    .returning({ until: schema.collections.ownSendingUntil });
  if (!mine?.until) return;
  const stopAt = Date.now() + WORK_FOR_MS;
  const inTime = () => {
    if (Date.now() > stopAt) throw new Error(`Collection ${collectionId}: paying it from the host's own account took too long, so this runner stops; the helper goes on.`);
  };
  try {
    await payFromOwnAccount(collectionId, inTime);
  } finally {
    await db.update(schema.collections).set({ ownSendingUntil: null }).where(and(eq(schema.collections.id, collectionId), eq(schema.collections.ownSendingUntil, mine.until)));
  }
}

/** For how long a runner lets itself work on a collection: well inside the ten minutes it took it for (above). */
const WORK_FOR_MS = 7 * 60_000;

/** A request made while the collection is taken: Stripe gets a limited time to answer. */
const HELD = { timeout: 20_000, maxNetworkRetries: 1 };

async function payFromOwnAccount(collectionId: string, inTime: () => void): Promise<void> {
  const shares = await openShares(collectionId);
  if (shares.length === 0) return;
  const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.id, collectionId));
  if (!collection) return;
  const account = shares[0].params.destination;
  const currency = shares[0].payment.hostCurrency;
  if (!currency || shares.some((share) => share.payment.hostNetAmount === null || share.payment.hostCurrency !== currency || share.params.destination !== account)) {
    throw new Error(`Collection ${collectionId}: a share's amount in the host's own money is not written down, so nothing is paid yet.`);
  }

  let payoutId = collection.stripePayoutId;
  if (!payoutId) {
    // Was this collection's payment to the bank already made, and only its answer lost? Stripe is asked, by the
    // collection's own number on the payment. (From a day before it was accepted; a check script's pretended later
    // day counts as now.)
    for await (const made of stripe().payouts.list({ created: { gte: Math.floor(Math.min(collection.acceptedAt.getTime(), Date.now()) / 1000) - 24 * 60 * 60 }, limit: 100 }, { stripeAccount: account, ...HELD })) {
      if (made.metadata?.collectionId === collectionId && made.status !== "failed" && made.status !== "canceled") {
        payoutId = made.id;
        // (What the charge came to is written on the payment at Stripe, for exactly this case.)
        const fee = Number(made.metadata.feeAmount);
        await db
          .update(schema.collections)
          .set({ stripePayoutId: made.id, ownAmount: made.amount, ownCurrency: made.currency, ownFeeAmount: Number.isFinite(fee) ? fee : null })
          .where(and(eq(schema.collections.id, collectionId), isNull(schema.collections.stripePayoutId)));
        break;
      }
    }
  }

  if (!payoutId) {
    // The collection charge: carried by one share (pricing.ts), and taken from the host's account in the host's money.
    const carrier = shares.find((share) => share.params.payoutFeeCents > 0);
    let feeAmount = 0;
    let carrierOwn: number | null = null;
    if (carrier) {
      const seen = await atStripe(carrier.payment);
      let taken: number | null = null;
      for await (const reversal of stripe().transfers.listReversals(seen.transferId, { limit: 100 }, HELD)) {
        if (reversal.metadata?.collectionId === collectionId) taken = reversal.amount;
      }
      if (taken === null) {
        // Nothing of this collection has moved yet. A last look, before the charge is taken: can Stripe pay this?
        const amount = Math.min(inOwnMoney(carrier.params.payoutFeeCents, { chargedCents: carrier.payment.chargedCents!, arrivedAmount: carrier.payment.hostArrivedAmount! }), carrier.payment.hostNetAmount!);
        const no = await cannotPay(account, currency, shares, amount);
        inTime();
        if (no) {
          for (const share of shares) await failOperation(share.operationId, share.payment.id, `${no} Nothing was paid and no charge was taken.`);
          return;
        }
        const reversal = await stripe().transfers.createReversal(seen.transferId, { amount, metadata: { collectionId, paymentId: carrier.payment.id, what: "collection charge" } }, { idempotencyKey: `collectfee:${collectionId}`, ...HELD });
        taken = reversal.amount;
      }
      feeAmount = taken;
      // What is the host's of the carrying share now, after the charge: Stripe's own number, written down anew.
      carrierOwn = await seen.ownNow();
      inTime();
      await db.update(schema.payments).set({ hostNetAmount: carrierOwn, updatedAt: new Date() }).where(eq(schema.payments.id, carrier.payment.id));
    } else {
      // (A collection without the charge, for a closed account.) The same last look.
      const no = await cannotPay(account, currency, shares, 0);
      inTime();
      if (no) {
        for (const share of shares) await failOperation(share.operationId, share.payment.id, `${no} Nothing was paid.`);
        return;
      }
    }
    const amount = shares.reduce((sum, share) => sum + (share === carrier ? carrierOwn! : share.payment.hostNetAmount!), 0);
    inTime();
    if (amount > 0) {
      const payout = await stripe().payouts.create({ amount, currency, metadata: { collectionId, feeAmount: String(feeAmount) } }, { stripeAccount: account, idempotencyKey: `payout:${collectionId}`, ...HELD });
      payoutId = payout.id;
    } else {
      // (The charge took everything there was: nothing goes to the bank.)
      payoutId = "nothing-to-pay";
    }
    await db.update(schema.collections).set({ stripePayoutId: payoutId, ownAmount: amount, ownCurrency: currency, ownFeeAmount: feeAmount }).where(eq(schema.collections.id, collectionId));
  }

  // Every share is marked as sent. (It carries no transfer of Connect's: the books point at Stripe's payment to the bank.)
  const ref = payoutId;
  for (const share of shares) {
    inTime();
    await finishOperation(share.operationId, share.payment.id, ref, (payment, tx) => applyTransferSent(payment, share.params, null, tx, ref));
  }
}
