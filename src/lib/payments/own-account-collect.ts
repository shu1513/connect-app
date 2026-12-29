/**
 * "Collect earnings" for a host who is paid in the host's own name
 * (plans/78-six-more-host-countries/02-a-call-paid-the-second-way.md, piece 2d, second half).
 *
 * For such a host the money of a call is already in the host's own Stripe account, in the host's
 * own money, from the moment the call was paid. So a collection sends nothing there. It asks
 * Stripe for one payment from that account to the host's bank, for all the shares of the
 * collection together, after the payout fee was taken out of the account.
 *
 * The collection itself is accepted as every collection is (collect.ts): the same locks, the same
 * reasons to wait, one written-down action for each share. Only the sending differs, and it is
 * this file. Its order:
 *
 *   1. A last look at Stripe's balance. If Stripe has not made all of the money available,
 *      nothing is taken and nothing is paid: every share stays ready for a later collection.
 *   2. The payout fee is taken from the share that carries it, in the host's money
 *      (Stripe counts everything about such a payment in the host's money). For payments in the
 *      host's own money (plans/182) it can be carried by several shares, a part each.
 *   3. One payment to the host's bank, for exactly what is the host's of these shares now.
 *   4. Every share is marked as sent.
 *
 * From step 2 on nothing is given up: a step that did not go through is tried again by the
 * helper, and each step first asks Stripe whether it was already done, so nothing is taken or
 * paid twice.
 */
import { and, eq, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { applyTransferSent, type TransferParams } from "./actions";
import { failOperation, finishOperation } from "./operations";
import { inOwnMoney } from "./own-money";
import { smallestPayoutOf } from "./pay-way";
import { placeOf } from "./place";
import { stripe } from "./stripe";
import { bankAmountOf } from "./pricing";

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

/** A host's shares that are not collected yet, with their host. (The same joins collect.ts reads them with.) */
const hostOfPayment = sql<string>`coalesce(${schema.calls.hostId}, ${schema.memberships.hostId}, ${schema.contributions.hostId})`;

/**
 * What is missing in a host's own Stripe account (plans/78, part 3a): how much less it holds than the earnings in
 * it that the host has not collected yet. As a rule nothing is: every unit in that account belongs to a share that
 * is not collected. After a take-back (disputes/takeback.ts) took money out of the account, it holds less, and the
 * next collection fills that first. It is worked out at this moment, from Stripe's balance and the books, and never
 * kept as a number of the app's own: if the account is made whole in another way, nothing is missing any more.
 * Each account is judged by itself: the balance of this account against the shares that were paid into this account.
 *
 * Null when it cannot be judged at this moment, because the books are behind Stripe for one of these shares: its
 * arrival is not written down yet, or a refund of it is with Stripe, or a refund's part in the host's account is
 * not written down yet, or its bank dispute is lost and the host's part of it is still to be taken out of the
 * account and written down (part 3b, disputes/takeback.ts), or a tip's refund is with Stripe or its request is unanswered (part 4). Money that such a step took out of the account would
 * otherwise be read as a take-back, and kept back from other earnings for good. The collection then waits; these
 * are written down within minutes.
 */
async function missingInOwnAccount(hostId: string, account: string, currency: string, alsoThere = 0): Promise<{ missing: number | null; available: number }> {
  // The books are read before and after Stripe is asked: a share that is written down, sent or changed while Stripe
  // answers would be counted against a balance from another moment. Then nothing is judged, and it is asked again.
  const before = await ownSharesInBooks(hostId, account);
  const balance = await stripe().balance.retrieve({}, { stripeAccount: account, ...HELD });
  const after = await ownSharesInBooks(hostId, account);
  const of = (lines: Array<{ amount: number; currency: string }>) => lines.filter((line) => line.currency === currency).reduce((sum, line) => sum + line.amount, 0);
  const available = of(balance.available);
  if (before.unknown > 0 || after.unknown > 0 || before.total !== after.total || before.count !== after.count) return { missing: null, available };
  // (`alsoThere`: money that should be in the account besides these shares, see goneOfReturned below.)
  return { missing: Math.max(0, after.total + alsoThere - available - of(balance.pending)), available };
}

/**
 * The books' side of that: what the host's uncollected shares in this account come to in the host's money, and how
 * many of them cannot be judged yet. Counted for one account (plan 83, part 3, piece 3b): a host who moved from
 * Sydney to Singapore has two accounts of her own, and each holds only the payments that were made for it. A
 * payment from before its account was written down is in the linked account, while that is in the payment's country.
 */
async function ownSharesInBooks(hostId: string, account: string): Promise<{ total: number; count: number; unknown: number }> {
  const here = await placeOf(db, hostId);
  const inThisAccount = or(eq(schema.payments.sellerAccountId, account), here.accountId === account && here.country !== null ? and(isNull(schema.payments.sellerAccountId), eq(schema.payments.sellerCountry, here.country)) : undefined);
  // The shares the host has not collected, and besides them every payment whose refund is not set right in the
  // host's account yet (also one that is refunded in full or already collected: its money may be on the move).
  const uncollected = sql`${schema.payments.transferStatus} in ('not_due', 'due')`;
  const unsettled = sql`${schema.payments.refundedCents} > coalesce(${schema.payments.hostSideRefundedCents}, 0)`;
  // (A tip's refund counts while its request to Stripe is written down and unanswered, or Stripe has it and has
  // not finished it: only then can money be on the move. A refund that is merely owed has moved nothing, and one
  // that cannot be sent because the tip is disputed must not make a collection wait for ever.)
  // (A membership month's own payment counts while a try to pay back from the month is written down and
  // unanswered: Stripe may have taken it out of the host's account already. Once Stripe has answered, the payment
  // says what was refunded, and "unsettled" above covers it until the host's side is set right.)
  const behind = sql`${schema.payments.hostNetAmount} is null or ${schema.payments.refundedCents} > coalesce(${schema.payments.hostSideRefundedCents}, 0) or exists (select 1 from ${schema.refunds} where ${schema.refunds.paymentId} = ${schema.payments.id} and ${schema.refunds.status} = 'in_progress') or (${schema.payments.hostNetAmount} > 0 and exists (select 1 from ${schema.disputes} where (${schema.disputes.paymentId} = ${schema.payments.id} or ${schema.disputes.contributionPaymentId} = ${schema.payments.contributionPaymentId} or (${schema.payments.kind} = 'member_month' and ${schema.disputes.monthId} = ${schema.payments.monthId})) and ${schema.disputes.outcome} = 'lost' and not exists (select 1 from ${schema.hostDebts} where ${schema.hostDebts.disputeId} = ${schema.disputes.id} and ${schema.hostDebts.paymentId} = ${schema.payments.id}))) or exists (select 1 from ${schema.contributionRefunds} where ${schema.contributionRefunds.contributionPaymentId} = ${schema.payments.contributionPaymentId} and ${schema.contributionRefunds.status} = 'at_stripe') or exists (select 1 from ${schema.moneyOperations} where ${schema.moneyOperations.contributionPaymentId} = ${schema.payments.contributionPaymentId} and ${schema.moneyOperations.kind} = 'refund' and ${schema.moneyOperations.status} = 'started') or (${schema.payments.kind} = 'member_month' and exists (select 1 from ${schema.moneyOperations} where ${schema.moneyOperations.monthId} = ${schema.payments.monthId} and ${schema.moneyOperations.kind} = 'refund' and ${schema.moneyOperations.status} = 'started'))`;
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.payments.hostNetAmount}) filter (where ${uncollected}), 0)::int`, count: sql<number>`count(*)::int`, unknown: sql<number>`(count(*) filter (where ${behind}))::int` })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(sql`${hostOfPayment} = ${hostId}`, eq(schema.payments.status, "charged"), isNotNull(schema.payments.sellerCountry), inThisAccount, or(uncollected, unsettled)));
  return row ?? { total: 0, count: 0, unknown: 0 };
}

/**
 * For a payment to the host's bank that came back (piece 3c, own-account-came-back.ts): how much of the returned
 * money is no longer in the host's account, because something was taken back out of the account since. The account
 * should hold the uncollected shares and the returned money; what is missing of that, up to the returned amount.
 * Null when it cannot be judged at this moment (see missingInOwnAccount).
 */
export async function goneOfReturned(input: { hostId: string; account: string; currency: string; returned: number }): Promise<number | null> {
  const { missing } = await missingInOwnAccount(input.hostId, input.account, input.currency, input.returned);
  return missing === null ? null : Math.min(input.returned, missing);
}

/**
 * A look at a host's own Stripe account before a collection: can Stripe pay these earnings to the bank right now?
 * No, when it has not made all of this money available, or when what would go to the bank is less than the
 * smallest amount it pays to a bank in the host's country. `own` is what the shares come to in the host's money,
 * `charge` the payout fee in it. What is missing in the account (above) is filled first: only the rest goes
 * to the bank, and when everything fills it, nothing does. And no, for the moment, while what is missing cannot be
 * judged ("not_settled").
 */
export async function lookAtOwnAccount(input: { hostId: string; account: string; currency: string; country: string | null; own: number; charge: number }): Promise<{ no: "not_available" | "below_minimum" | "not_settled" | null; missing: number }> {
  const { missing, available } = await missingInOwnAccount(input.hostId, input.account, input.currency);
  if (missing === null) return { no: "not_settled", missing: 0 };
  // (With money missing, the account may stand below zero: these shares' money is there when it fills that much.)
  if (available + missing < input.own - input.charge) return { no: "not_available", missing };
  const toBank = Math.max(0, input.own - input.charge - missing);
  if (toBank > 0 && input.country && toBank < smallestPayoutOf(input.country)) return { no: "below_minimum", missing };
  return { no: null, missing };
}

/** What a share's action says when the last look refused the collection. */
const REFUSED = {
  not_available: "Stripe had not made all of this money available.",
  below_minimum: "What was ready was less than the smallest amount Stripe pays to a bank in the host's country.",
  not_settled: "A payment or a refund in the host's Stripe account was not written down yet.",
  short_share: "A share had less left in the host's Stripe account than its part of the payout fee.",
} as const;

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
 * itself less time than it took the collection for. Before every step that changes anything it
 * looks at the clock and asks the database whether the turn is still its own, and stops if not
 * (the helper then goes on from what is written down). And it lets go only of its own taking,
 * never of the next runner's.
 */
export async function sendFromOwnAccount(collectionId: string): Promise<void> {
  await withTurn(collectionId, (inTime, stillMine) => payFromOwnAccount(collectionId, inTime, stillMine));
}

/**
 * One runner at a time for a collection that is paid from the host's own Stripe account: the paying itself, and the
 * helper's later look at what became of the payment (own-account-came-back.ts). False when somebody else is at it.
 */
export async function withTurn(collectionId: string, work: (inTime: () => Promise<void>, stillMine: SQL) => Promise<void>): Promise<boolean> {
  const [mine] = await db
    .update(schema.collections)
    .set({ ownSendingUntil: sql`date_trunc('milliseconds', now()) + interval '10 minutes'` })
    .where(and(eq(schema.collections.id, collectionId), or(isNull(schema.collections.ownSendingUntil), lt(schema.collections.ownSendingUntil, sql`now()`))))
    .returning({ until: schema.collections.ownSendingUntil });
  if (!mine?.until) return false;
  const stopAt = Date.now() + WORK_FOR_MS;
  const until = mine.until.getTime();
  const inTime = async () => {
    if (Date.now() > stopAt) throw new Error(`Collection ${collectionId}: paying it from the host's own account took too long, so this runner stops; the helper goes on.`);
    // And the turn is still this runner's own, as the database has it now (not taken over by the next one).
    const [now] = await db.select({ until: schema.collections.ownSendingUntil }).from(schema.collections).where(eq(schema.collections.id, collectionId));
    if (now?.until?.getTime() !== until) throw new Error(`Collection ${collectionId}: another runner has taken it over, so this one stops.`);
  };
  try {
    await work(inTime, eq(schema.collections.ownSendingUntil, mine.until));
  } finally {
    await db.update(schema.collections).set({ ownSendingUntil: null }).where(and(eq(schema.collections.id, collectionId), eq(schema.collections.ownSendingUntil, mine.until)));
  }
  return true;
}

/** For how long a runner lets itself work on a collection: well inside the ten minutes it took it for (above). */
const WORK_FOR_MS = 7 * 60_000;

/** A request made while the collection is taken: Stripe gets a limited time to answer. */
export const HELD = { timeout: 20_000, maxNetworkRetries: 1 };

/**
 * A share's part of the payout fee in the host's own money, as it is taken from the host's Stripe account.
 * A payment in the host's own money (plans/182): the part itself, to the cent. A payment in US dollars: the cents
 * at the rate that payment's dollars became the host's money. Never more than is the host's of that share.
 */
function chargeInOwnMoney(share: Share): number {
  const { payment, params } = share;
  const amount = payment.currency === payment.hostCurrency ? params.payoutFeeCents : inOwnMoney(params.payoutFeeCents, { chargedCents: payment.chargedCents!, arrivedAmount: payment.hostArrivedAmount! });
  return Math.min(amount, payment.hostNetAmount!);
}

/**
 * A share in the host's own money (plans/182) that has less left in her Stripe account than its part of the
 * payout fee: the books can be ahead of the account after a refund that was given and then failed. The
 * charge is Stripe's own price and Connect pays none of it (decision 9), so such a collection is not made.
 * (A payment in US dollars keeps its old way: the charge is taken as far as the share reaches.)
 */
const tooShort = (share: Share): boolean => share.payment.currency === share.payment.hostCurrency && share.params.payoutFeeCents > share.payment.hostNetAmount!;

/**
 * The words an earlier run refused this collection with, when it marked a share as not done and stopped before
 * it had marked them all. Null when no share of it is marked so.
 */
async function refusedBefore(collectionId: string): Promise<string | null> {
  const rows = await db
    .select({ error: schema.moneyOperations.error, params: schema.moneyOperations.params })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(and(eq(schema.collectionItems.collectionId, collectionId), eq(schema.moneyOperations.status, "failed")));
  const refused = rows.find((row) => (JSON.parse(row.params) as TransferParams).fromOwnAccount === true);
  return refused ? (refused.error ?? "An earlier run refused this collection. Nothing was paid and no payout fee was taken.") : null;
}

async function payFromOwnAccount(collectionId: string, inTime: () => Promise<void>, stillMine: SQL): Promise<void> {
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
        const kept = Number(made.metadata.keptAmount);
        await inTime();
        const recovered = await db
          .update(schema.collections)
          .set({ stripePayoutId: made.id, ownAmount: made.amount, ownCurrency: made.currency, ownFeeAmount: Number.isFinite(fee) ? fee : null, ownKeptAmount: Number.isFinite(kept) ? kept : null })
          .where(and(eq(schema.collections.id, collectionId), isNull(schema.collections.stripePayoutId), stillMine))
          .returning({ id: schema.collections.id });
        if (recovered.length === 0) throw new Error(`Collection ${collectionId}: another runner has taken it over, so this one writes nothing; the helper goes on.`);
        break;
      }
    }
  }

  if (!payoutId) {
    // The payout fee, taken from the host's account in the host's money. In US dollars one share carries it
    // (pricing.ts). In the host's own money (plans/182, decision 9) it grows with the amount, and what the largest
    // share cannot carry is taken from the next largest: then several shares carry a part each.
    const carriers = shares.filter((share) => share.params.payoutFeeCents > 0);
    /** What is the host's of each share now, in the host's money: as written down, and Stripe's own number once a part of the charge was taken from it. */
    const own = new Map(shares.map((share) => [share.payment.id, share.payment.hostNetAmount!]));
    const ownTotal = () => [...own.values()].reduce((sum, amount) => sum + amount, 0);
    const look = (charge: number) => lookAtOwnAccount({ hostId: collection.hostId, account, currency, country: shares[0].payment.sellerCountry, own: ownTotal(), charge });
    /** A "no" of the last look, while nothing of this collection has moved: every share stays ready for a later collection. */
    const refuse = async (no: keyof typeof REFUSED, tail: string): Promise<void> => {
      if (no === "not_settled") throw new Error(`Collection ${collectionId}: ${REFUSED.not_settled} Nothing has moved; the helper goes on later.`);
      for (const share of shares) {
        await inTime();
        await failOperation(share.operationId, share.payment.id, `${REFUSED[no]} ${tail}`);
      }
    };
    // What is missing in the account (after a take-back): known from the last look when this run made it.
    let missing: number | null = null;
    let feeAmount = 0;
    // Each carrying share: its transfer at Stripe, and whether its part of the charge was taken already.
    const seen: Array<{ share: Share; at: Awaited<ReturnType<typeof atStripe>>; taken: number | null }> = [];
    for (const share of carriers) {
      const at = await atStripe(share.payment);
      let taken: number | null = null;
      for await (const reversal of stripe().transfers.listReversals(at.transferId, { limit: 100 }, HELD)) {
        if (reversal.metadata?.collectionId === collectionId) taken = reversal.amount;
      }
      seen.push({ share, at, taken });
    }
    if (seen.every((one) => one.taken === null)) {
      // Nothing of this collection has moved yet.
      // An earlier run began to refuse it and stopped before every share was marked: the refusal is finished, with
      // its own words. (The shares it had not reached would otherwise be paid without the charge, or without the
      // part of it, that a refused share carried.)
      const before = await refusedBefore(collectionId);
      if (before !== null) {
        for (const share of shares) {
          await inTime();
          await failOperation(share.operationId, share.payment.id, before);
        }
        return;
      }
      if (seen.some((one) => tooShort(one.share))) {
        await refuse("short_share", "Nothing was paid and no payout fee was taken.");
        return;
      }
      // A last look, before the charge is taken: can Stripe pay this?
      // (The same look for a collection without the charge, for a closed account.)
      const seenNow = await look(seen.reduce((sum, one) => sum + chargeInOwnMoney(one.share), 0));
      await inTime();
      if (seenNow.no) {
        await refuse(seenNow.no, carriers.length > 0 ? "Nothing was paid and no payout fee was taken." : "Nothing was paid.");
        return;
      }
      // (The charge takes the same amount out of the account and off the carrying shares: what is missing stays the same.)
      missing = seenNow.missing;
    }
    for (const one of seen) {
      if (one.taken === null) {
        const amount = chargeInOwnMoney(one.share);
        // (Nothing is left of the carrying share in her account, or, in her own money, less than its part: Stripe
        // takes no charge of zero, and the run stops here as it always did. A person looks.)
        if (amount <= 0 || tooShort(one.share)) throw new Error(`Collection ${collectionId}: the share ${one.share.payment.id} that carries the payout fee has too little left in the host's Stripe account. Nothing more was moved; a person must look.`);
        {
          await inTime();
          // (One carrying share: the label a collection always had. Several: one label for each, so each part is taken once.)
          // The mark sent to Stripe keeps the fee's old name ("collection charge"; people read "payout fee" since 28 December 2026): nobody reads it on a screen,
          // and a request sent again under the same key must be the same request, word for word, or Stripe refuses it.
          const reversal = await stripe().transfers.createReversal(one.at.transferId, { amount, metadata: { collectionId, paymentId: one.share.payment.id, what: "collection charge" } }, { idempotencyKey: seen.length === 1 ? `collectfee:${collectionId}` : `collectfee:${collectionId}:${one.share.payment.id}`, ...HELD });
          one.taken = reversal.amount;
        }
      }
      feeAmount += one.taken;
      // What is the host's of the carrying share now, after the charge: Stripe's own number, written down anew.
      const now = await one.at.ownNow();
      await inTime();
      await db.update(schema.payments).set({ hostNetAmount: now, updatedAt: new Date() }).where(eq(schema.payments.id, one.share.payment.id));
      own.set(one.share.payment.id, now);
    }
    const total = ownTotal();
    // (A run that only goes on after the charge was taken looks at the account now.)
    // The same look as the first one, on what is left after the charge. Any "no" stops this run with the charge
    // written down; the next run looks again.
    if (missing === null) {
      const seenNow = await lookAtOwnAccount({ hostId: collection.hostId, account, currency, country: shares[0].payment.sellerCountry, own: total, charge: 0 });
      if (seenNow.no) throw new Error(`Collection ${collectionId}: ${REFUSED[seenNow.no]} The helper goes on later.`);
      missing = seenNow.missing;
    }
    // What is missing in the account is filled first, out of these earnings; the rest goes to the bank.
    // (Only what a bank can be paid: of forints the part of a forint stays in the account too, `bankAmountOf`.)
    const amount = bankAmountOf(total - Math.min(missing, total), currency);
    const kept = total - amount;
    await inTime();
    if (amount > 0) {
      const payout = await stripe().payouts.create({ amount, currency, metadata: { collectionId, feeAmount: String(feeAmount), keptAmount: String(kept) } }, { stripeAccount: account, idempotencyKey: `payout:${collectionId}`, ...HELD });
      payoutId = payout.id;
    } else {
      // (The charge, or what was missing in the account, took everything there was: nothing goes to the bank.)
      payoutId = "nothing-to-pay";
    }
    // Written only by the runner whose turn it still is, and only where nothing is written: a runner that stood
    // still here must never write "nothing was paid" over the payment the next runner made.
    const written = await db
      .update(schema.collections)
      .set({ stripePayoutId: payoutId, ownAmount: amount, ownCurrency: currency, ownFeeAmount: feeAmount, ownKeptAmount: kept })
      .where(and(eq(schema.collections.id, collectionId), isNull(schema.collections.stripePayoutId), stillMine))
      .returning({ id: schema.collections.id });
    if (written.length === 0) throw new Error(`Collection ${collectionId}: another runner has taken it over, so this one writes nothing; the helper goes on.`);
  }

  // Every share is marked as sent. (It carries no transfer of Connect's: the books point at Stripe's payment to the bank.)
  const ref = payoutId;
  for (const share of shares) {
    await inTime();
    await finishOperation(share.operationId, share.payment.id, ref, (payment, tx) => applyTransferSent(payment, share.params, null, tx, ref));
  }
}
