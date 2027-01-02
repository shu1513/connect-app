/**
 * A host gives a refund after she was paid for the call, out of her earnings that have not been sent yet
 * (plans/210-a-hosts-refund-after-she-was-paid.md).
 *
 * Hana was paid $40.00 for Sam's call last Tuesday and has $95.00 ready now. She refunds Sam his $42.38: $40.00 of
 * her $95.00 is set aside in the books, in the same step that writes the refund down, and only then is Stripe
 * asked. Her next payment is $40.00 smaller (collect.ts takes what is set aside first). With $39.99 ready nothing
 * happens: no request goes to Stripe.
 *
 * Only for a call paid by card through Connect's own account (a host in the United States or Hungary), until 30
 * days after the call ended. A payment made in the host's own name is never refunded this way: Stripe pays such a
 * refund also when her account is empty, and Connect would carry it.
 *
 * The order of locks is the one of a collection: her person's row (shared), her collection row, then the payment.
 * (A refund before she was paid takes the payment alone.) So a press on "Collect earnings", the weekly payment and this step never
 * judge the same earnings at once.
 */
import { and, eq, like, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { currentSplit, refundPlan, type RefundInput } from "./actions";
import { formatMoney } from "./access";
import { countPairsOf, disputeMessageWaiting, lockReadyShares, unansweredCollectionsOf, unsentEarnings } from "./collect";
import { placeKeyOf } from "./collect-place";
import { placeOf } from "./place";
import { EARNINGS_REFUSALS } from "./collect-refusals";
import { AT_CONNECT } from "./collect-place";
import { getHostSettings } from "./hosts";
import { completeMoneyOperation, MoneyError, startMoneyOperation, type Tx } from "./operations";
import { splitAfterRefunds } from "./pricing";
import { COLLECTED_WORDS } from "./rules";
import { openSetAsides, setAsideIn } from "./set-aside";

/** How long after the call ended she can still give such a refund. The founder's, 1 January 2027. */
export const REFUND_FROM_EARNINGS_DAYS = 30;

/**
 * When a call ended, for the 30 days: the end it was booked to have (with the time added during it), or the moment
 * one of the two ended it for both, when that came first. Not when its room was cleared away, which can be later.
 */
export const callEndedAt = (call: { safetyEndedAt: Date | null; endsAt: Date }): Date => (call.safetyEndedAt && call.safetyEndedAt.getTime() < call.endsAt.getTime() ? call.safetyEndedAt : call.endsAt);

/** Whether the 30 days after the call's end are not over. */
export const withinRefundWindow = (endedAt: Date, now: Date): boolean => now.getTime() <= endedAt.getTime() + REFUND_FROM_EARNINGS_DAYS * 24 * 3_600_000;

/**
 * Whether a payment is of the kind a host can refund after she was paid for it: a call paid by card, through
 * Connect's own account, charged, her share sent, not disputed, and its call ended no more than 30 days ago. The
 * screens ask this to decide whether the line "Refund" is shown; the step itself asks it again under its locks.
 */
export function refundableFromEarnings(payment: Payment, call: { safetyEndedAt: Date | null; endsAt: Date } | null, now: Date): boolean {
  return (
    payment.kind === "card" &&
    payment.callId !== null &&
    call !== null &&
    payment.sellerCountry === null &&
    payment.status === "charged" &&
    payment.chargedCents !== null &&
    payment.transferStatus === "sent" &&
    !payment.disputeOpen &&
    withinRefundWindow(callEndedAt(call), now)
  );
}

/** What her share of the call loses by a refund of this much: from the totals, so a cent of rounding is never taken twice. */
export function shareLossOf(payment: Payment, amountCents: number): number {
  const before = currentSplit(payment).hostShareCents;
  const after = splitAfterRefunds({ chargeCents: payment.chargedCents!, refundedCents: payment.refundedCents + amountCents, originalHostShareCents: payment.originalHostShareCents! }).hostShareCents;
  return Math.max(0, before - after);
}

/**
 * Her earnings that are ready in the place this payment's refund is taken from (what Connect holds for her, in the
 * payment's money), less what is already set aside there: "ready" is what a collection would take at this moment
 * (rule 7). `reader`: the step's own, so that what is set aside is read with her row held.
 */
export async function readyForRefund(hostId: string, currency: string, now: Date, reader: Pick<Tx, "select"> = db, notAsked?: ReadonlySet<string>): Promise<number> {
  // What a collection would take: nothing while a bank's dispute message waits to be handled (it may be about one
  // of these very earnings), and nothing while a collection of hers has a transfer without its answer (a share
  // that is being sent must not be counted as ready in the instant its transfer goes through).
  if (await disputeMessageWaiting(reader)) throw new MoneyError(EARNINGS_REFUSALS.disputeWaiting);
  if ((await unansweredCollectionsOf(reader, hostId)).length > 0) throw new MoneyError(EARNINGS_REFUSALS.earlierUnfinished);
  const ready = (await unsentEarnings(now, hostId, { reader, notAsked })).filter((share) => share.heldBack === null && share.place === AT_CONNECT && share.payment.currency === currency);
  const total = ready.reduce((sum, share) => sum + share.shareCents, 0);
  return Math.max(0, total - setAsideIn(await openSetAsides(reader, hostId), AT_CONNECT, currency));
}

/** The two amounts of the question: "$40.00 will come from your earnings. Your current earnings will have $55.00 left." */
export type FromEarnings = { fromEarningsCents: number; leftCents: number };

/**
 * What the question would say for a refund of this much, or the refusal. Nothing is changed by it. The host is the
 * call's own (the caller has checked that).
 */
export async function fromEarningsQuestion(input: { paymentId: string; hostId: string; amountCents: number; now?: Date }): Promise<FromEarnings> {
  const now = input.now ?? new Date();
  const [row] = await db.select({ payment: schema.payments, call: schema.calls }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, input.paymentId));
  if (!row || row.call.hostId !== input.hostId) throw new MoneyError(REFUND_REFUSALS.paymentNotFound);
  // (As a collection begins: the $1,000 rule's count for her contribution shares, which can move a share's date.)
  const notAsked = await countPairsOf(input.hostId, now);
  // (A look: the step of the confirmation judges again, with every one of these earnings locked.)
  return judge(row.payment, row.call, input.hostId, input.amountCents, now, db, null, (currency) => readyForRefund(input.hostId, currency, now, db, notAsked));
}

/** The judgement, the same for the question and for the step: is it allowed, what does it take, what is left. */
async function judge(payment: Payment, call: { hostId: string; safetyEndedAt: Date | null; endsAt: Date }, hostId: string, amountCents: number, now: Date, reader: Pick<Tx, "select">, itself: string | null, readyOf: (currency: string) => Promise<number>): Promise<FromEarnings> {
  if (call.hostId !== hostId) throw new MoneyError(REFUND_REFUSALS.onlyHostRefunds);
  // Not one she can still refund: a payment made in her own name, or the 30 days are over. The line "Refund" is
  // not shown then, so this is reached by an old page or an old app only.
  if (!refundableFromEarnings(payment, call, now)) throw new MoneyError(COLLECTED_WORDS.card);
  if (!Number.isInteger(amountCents) || amountCents < 1) throw new MoneyError(REFUND_REFUSALS.enterAmount);
  if (amountCents > payment.chargedCents! - payment.refundedCents) throw new MoneyError(REFUND_REFUSALS.moreThanLeftRefund);
  // One refund of a payment at a time: what her share loses is worked out from what was refunded so far.
  // (`itself`: the step's own line, which is written before this is asked.)
  const [onItsWay] = await reader.select({ id: schema.refunds.id }).from(schema.refunds).where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.status, "in_progress"), itself ? ne(schema.refunds.id, itself) : undefined)).limit(1);
  if (onItsWay) throw new MoneyError(REFUND_REFUSALS.onItsWay);
  const loss = shareLossOf(payment, amountCents);
  const have = await readyOf(payment.currency);
  // Rule 3: the whole of what her share loses, in earnings that are ready and not already set aside.
  if (loss > have) throw new MoneyError(REFUND_REFUSALS.needEarnings, { need: formatMoney(loss, payment.currency), have: formatMoney(have, payment.currency) });
  return { fromEarningsCents: loss, leftCents: have - loss };
}

export type RefundFromEarningsInput = Pick<RefundInput, "paymentId" | "amountCents" | "reason"> & {
  /** The id of this confirmation, made by the screen that asks (a UUID). */
  requestId: string;
  /** The host herself. */
  hostId: string;
  /** The two amounts she confirmed. If either is no longer so, nothing is done and she is asked again. */
  saw: FromEarnings;
  now?: Date;
  /** For the check scripts only: stop after the refund was written down, as a server that stops before Stripe is asked. */
  onlyWriteDown?: boolean;
};

/**
 * The refund itself. Throws MoneyError when nothing was begun (with `noLongerSo` when the amounts she confirmed
 * have changed: the screen then asks again with the new ones).
 */
export async function refundFromEarnings(input: RefundFromEarningsInput): Promise<void> {
  // The id the screen made for this confirmation: a second sending of the same press (a lost answer) is the same
  // refund, never a second one. So it must be given.
  const refundId = input.requestId;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(refundId)) throw new MoneyError("This refund request is not valid. Reload the page and try again.");
  // Whose call it is never changes, so it is read before any lock: a confirmation that names another host's
  // payment takes no lock at all. (Otherwise two hosts who each named the other's payment at the same moment
  // would each hold their own earnings and wait for the other's. Astra.)
  const [owner] = await db.select({ hostId: schema.calls.hostId }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, input.paymentId));
  if (!owner || owner.hostId !== input.hostId) throw new MoneyError(REFUND_REFUSALS.paymentNotFound);
  // Her collection row is made on first use; it is the lock.
  await getHostSettings(input.hostId);
  // (As a collection begins: the $1,000 rule's count for her contribution shares, in steps of its own, before any
  // lock of this step is taken.)
  const notAsked = await countPairsOf(input.hostId, input.now ?? new Date());
  // Set by the step below before the plan's own part runs: its moment, and her ready earnings at Connect by money.
  let now = input.now ?? new Date();
  const lockedReady = new Map<string, number>();
  const plan = refundPlan(
    {
      paymentId: input.paymentId,
      amountCents: input.amountCents,
      decidedBy: input.hostId,
      decidedAs: "host",
      reason: input.reason,
      requestId: refundId,
      fromEarnings: {
        setAside: async (payment, tx) => {
          const [call] = await tx.select({ hostId: schema.calls.hostId, safetyEndedAt: schema.calls.safetyEndedAt, endsAt: schema.calls.endsAt }).from(schema.calls).where(eq(schema.calls.id, payment.callId!));
          if (!call) throw new MoneyError(REFUND_REFUSALS.paymentNotFound);
          // What is ready: the earnings this step locked and judged as a collection does (below), less what is
          // set aside, read now.
          const would = await judge(payment, call, input.hostId, input.amountCents, now, tx, refundId, async (currency) =>
            Math.max(0, (lockedReady.get(currency) ?? 0) - setAsideIn(await openSetAsides(tx, input.hostId), AT_CONNECT, currency)),
          );
          if (would.fromEarningsCents !== input.saw.fromEarningsCents || would.leftCents !== input.saw.leftCents) throw new MoneyError(REFUND_REFUSALS.noLongerSo);
          // Set aside first, then Stripe (rule 4). A refund that takes nothing from her share (a cent of our own
          // fee) sets nothing aside.
          if (would.fromEarningsCents > 0) {
            await tx.insert(schema.earningsSetAsides).values({ id: refundId, hostId: input.hostId, place: AT_CONNECT, currency: payment.currency, amountCents: would.fromEarningsCents });
          }
        },
      },
    },
    refundId,
  );
  const started = await db.transaction(async (tx) => {
    // The order of locks of a collection: her person's row first (held shared: the refund's line points at it, and a
    // change of country holds it while it waits for her collection row), then her collection row.
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, input.hostId)).for("share");
    await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, input.hostId)).for("update");
    // The same confirmation sent again after it went through (its answer was lost on the way): it is done, and is
    // said so, before anything is asked that only a new refund must pass. (CodeRabbit: otherwise a bank's dispute
    // message that came in between would have answered a finished refund with a refusal.)
    const [finished] = await tx
      .select({ id: schema.moneyOperations.id })
      .from(schema.moneyOperations)
      .where(and(eq(schema.moneyOperations.paymentId, input.paymentId), like(schema.moneyOperations.label, `refund:${refundId}:%`), eq(schema.moneyOperations.status, "succeeded")))
      .limit(1);
    if (finished) return "already_done" as const;
    // The moment is read here, with her row held, not when the press arrived.
    now = input.now ?? new Date();
    // As a collection: nothing while a bank's dispute message waits to be handled, and nothing while a collection
    // of hers has a transfer without its answer.
    if (await disputeMessageWaiting(tx)) throw new MoneyError(EARNINGS_REFUSALS.disputeWaiting);
    if ((await unansweredCollectionsOf(tx, input.hostId)).length > 0) throw new MoneyError(EARNINGS_REFUSALS.earlierUnfinished);
    // The earnings that pay for it are locked and judged here exactly as a collection locks and judges them
    // (`lockReadyShares`): a refund of one of them, a bank dispute or the $1,000 rule's count either is seen
    // here or waits until this step has ended. Before the refunded payment itself is locked: payments come
    // last in the one order of locks.
    const here = await placeOf(tx, input.hostId);
    for (const share of await lockReadyShares(tx, input.hostId, now, notAsked)) {
      if (placeKeyOf(share.payment, here) !== AT_CONNECT) continue;
      lockedReady.set(share.payment.currency, (lockedReady.get(share.payment.currency) ?? 0) + share.shareCents);
    }
    return startMoneyOperation(tx, plan);
  });
  if (started === "already_done") return;
  // (Only a check script stops here: the refund is written down and set aside, and Stripe was never asked.)
  if (input.onlyWriteDown) return;
  await completeMoneyOperation(started, plan);
}
