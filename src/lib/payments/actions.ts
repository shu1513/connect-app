/**
 * The four actions that move money: charge a held payment, release a hold,
 * refund, and send the host's share. Each is written down first, under one
 * label, so none can happen twice. (A host's share is written down by a
 * collection: see collect.ts.)
 *
 * The "apply…" functions record an outcome. They are also used by jobs.ts
 * when it finds out from Stripe what happened to an unfinished action.
 */
import { supportRefundRefusal } from "@/lib/admin/levels";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueRefundEmail } from "@/lib/refunds/emails";
import type { Payment } from "@/db/schema";
import { keepTypedCardForCall } from "@/lib/membership/cards";
import type Stripe from "stripe";
import { addLedgerEntry, completeMoneyOperation, MoneyError, NotSentError, RECONCILE_AFTER_MS, runMoneyOperation, startMoneyOperation, WithBankError, type OperationPlan, type Tx } from "./operations";
import type { NotSpentTwice } from "./not-spent-twice";
import { cardPayment } from "./own";
import { settleHostSideAfterRefund } from "./host-side";
import { feeTermsOnCard, hostWayFeeCents } from "./pay-way";
import { minChargeOf, splitAfterRefunds, splitCharge } from "./pricing";
import { canMovePayment, COLLECTED_WORDS, decisionDeadline, readyToCollectAt } from "./rules";
import { stripe, stripeErrorMessage } from "./stripe";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { letSetAsideGo } from "./set-aside";

export type FrozenTotals = { hostSeconds: number; customerSeconds: number; togetherSeconds: number };
/**
 * Why a charge is what it is. "customer_ended": the customer ended a booked call with "End call now", and the
 * amount includes the rest of the booking (plans/51-end-call-now.md, decision 13).
 */
export type ChargeReason = "attendance" | "customer_ended" | "late_cancel" | "admin";

const formatCents = moneyText;

/** The host's share and our fee as they stand now, after any refunds. */
export function currentSplit(payment: Payment): { feeCents: number; hostShareCents: number } {
  if (payment.chargedCents === null || payment.originalHostShareCents === null) return { feeCents: 0, hostShareCents: 0 };
  // A payment that carries no money of its own: a member call of a month that was charged in the host's name
  // (membership/months.ts, writeOwnPayment). Its fee and its share are both nothing, whatever time it used.
  if (payment.originalFeeCents === 0 && payment.originalHostShareCents === 0) return { feeCents: 0, hostShareCents: 0 };
  return splitAfterRefunds({
    chargeCents: payment.chargedCents,
    refundedCents: payment.refundedCents,
    originalHostShareCents: payment.originalHostShareCents,
  });
}

// ---------------------------------------------------------------------------
// Charge
// ---------------------------------------------------------------------------

export type CaptureParams = {
  amountCents: number;
  reason: ChargeReason;
  frozen: FrozenTotals | null;
  callEndsAt: string;
  /** The last attendance message known when the amount was worked out. */
  pricedThroughEventId: number | null;
  /** When an answer to a refund request made this charge lower than the call's record gave. */
  lowered?: Lowered;
  /**
   * Only for a payment made in the host's name (plans/78, piece 2c): the fee Stripe is told to give Connect out of
   * this taking. Written down with the amount, so every repeat of the request says the same.
   */
  applicationFeeCents?: number;
};

/** A charge lowered (or dropped) by an answer to a refund request: what the record gave, and who lowered it. */
export type Lowered = { recordCents: number; by: "host" | "admin" };

/**
 * Records a charge Stripe has made. `amountCents` is what Stripe actually
 * received, which is the only number that counts.
 */
export async function applyCaptured(
  payment: Payment,
  params: CaptureParams,
  amountCents: number,
  stripeChargeId: string | null,
  tx: Tx,
): Promise<void> {
  // Only ever a card payment: a membership's payment is "used" by its month, never charged here.
  cardPayment(payment);
  // The terms written on the payment, for the card that paid: from home or not is judged by the payment's own way (plans/78, piece 2a).
  const onCard = feeTermsOnCard(payment);
  const worked = splitCharge(amountCents, onCard.terms, onCard.foreignCard);
  // For a payment made in the host's name the fee is what Stripe was told to give Connect at this taking, so the
  // books and the host's own Stripe account cannot differ. (It is the same sum: both come from `splitCharge`.)
  const feeCents = params.applicationFeeCents !== undefined && params.amountCents === amountCents ? params.applicationFeeCents : worked.feeCents;
  const hostShareCents = amountCents - feeCents;
  // One moment for "charged at" and for the date the host's share becomes ready.
  const chargedAt = new Date();
  // (The host's share is ready a day after the call, with a refund request too: plans/209, part A2. A request
  // that is open holds the charge by itself, rules.ts.)
  await tx
    .update(schema.payments)
    .set({
      status: "charged",
      needsReview: false,
      chargedCents: amountCents,
      chargeReason: params.reason,
      chargedAt,
      stripeChargeId: stripeChargeId ?? payment.stripeChargeId,
      originalFeeCents: feeCents,
      originalHostShareCents: hostShareCents,
      frozenHostSeconds: params.frozen?.hostSeconds ?? null,
      frozenCustomerSeconds: params.frozen?.customerSeconds ?? null,
      frozenTogetherSeconds: params.frozen?.togetherSeconds ?? null,
      pricedThroughEventId: params.pricedThroughEventId ?? null,
      recordCents: params.lowered?.recordCents ?? null,
      loweredBy: params.lowered?.by ?? null,
      transferStatus: hostShareCents > 0 ? "not_due" : "not_owed",
      transferDueAt: hostShareCents > 0 ? readyToCollectAt({ callEndsAt: new Date(params.callEndsAt), chargedAt }) : null,
      updatedAt: chargedAt,
    })
    .where(eq(schema.payments.id, payment.id));
  const ref = stripeChargeId ?? payment.stripeChargeId;
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "customer_charge", amountCents, stripeRef: ref, note: params.reason });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: feeCents, stripeRef: ref });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: hostShareCents, stripeRef: ref });
}

/**
 * Asks Stripe to charge a held payment. If Stripe says the hold was already
 * charged (an earlier attempt went through without us hearing back), that
 * charge is reported instead, so it is recorded rather than lost.
 */
export async function captureAtStripe(
  intentId: string,
  amountCents: number,
  label: string,
  /** Only for a payment made in the host's name: the fee Stripe gives Connect out of this taking. */
  applicationFeeCents?: number,
): Promise<{ stripeId: string; result: { chargeId: string | null; amountReceived: number } }> {
  let intent;
  try {
    intent = await stripe().paymentIntents.capture(intentId, { amount_to_capture: amountCents, ...(applicationFeeCents !== undefined ? { application_fee_amount: applicationFeeCents } : {}) }, { idempotencyKey: label });
  } catch (error) {
    const current = await stripe().paymentIntents.retrieve(intentId);
    if (current.status !== "succeeded") throw error;
    intent = current;
  }
  const chargeId = typeof intent.latest_charge === "string" ? intent.latest_charge : (intent.latest_charge?.id ?? null);
  return { stripeId: intent.id, result: { chargeId, amountReceived: intent.amount_received } };
}

export type CaptureInput = {
  paymentId: string;
  amountCents: number;
  reason: ChargeReason;
  frozen: FrozenTotals | null;
  callEndsAt: Date;
  pricedThroughEventId?: number | null;
  now?: Date;
  /** The most that may be charged, when less than the booked price (a call stopped for safety). */
  maxCents?: number;
  lowered?: Lowered;
};

/** Charges a held payment once. The unused part of the hold is released by Stripe. */
export function capturePayment(input: CaptureInput) {
  return runMoneyOperation(capturePlan(input));
}

/** The steps of one charge. Used on its own where several charges of a call are written down together (take.ts). */
export function capturePlan(input: CaptureInput): OperationPlan<CaptureParams, { chargeId: string | null; amountReceived: number }> {
  return {
    paymentId: input.paymentId,
    kind: "capture",
    labelBase: `capture:${input.paymentId}`,
    prepare: async (payment, tx) => {
      cardPayment(payment);
      if (!canMovePayment(payment.status as never, "charged")) throw new MoneyError("This payment is not being held.");
      if (!payment.stripePaymentIntentId) throw new MoneyError("This payment has no hold at Stripe.");
      // The payment of a request for more time can only be charged if the host accepted that request.
      // One that was declined or ran out is only ever let go, whoever asks and for whatever reason.
      if (payment.extensionId) {
        const [extension] = await tx.select({ status: schema.callExtensions.status }).from(schema.callExtensions).where(eq(schema.callExtensions.id, payment.extensionId));
        if (extension?.status !== "accepted") throw new MoneyError("This request for more time was not accepted, so it cannot be charged.");
      }
      if (input.reason === "admin") {
        // The founder only decides calls that are waiting for review, and only before the deadline.
        if (!payment.needsReview) throw new MoneyError("This payment is not waiting for review.");
        const deadline = decisionDeadline({ callEndsAt: input.callEndsAt, holdExpiresAt: payment.holdExpiresAt ?? input.callEndsAt });
        if ((input.now ?? new Date()) >= deadline) throw new MoneyError("The deadline for deciding this call has passed.");
        // A review decides what the record supports. It does not undo an answer to a refund request that
        // was accepted for this charge before it came under review: that answer stays the most the customer pays.
        const [answer] = await tx
          .select({ choice: schema.refundRequestAnswers.choice, maxCents: schema.refundRequestAnswers.maxCents })
          .from(schema.refundRequestAnswers)
          .innerJoin(schema.refundRequests, eq(schema.refundRequests.id, schema.refundRequestAnswers.requestId))
          .where(and(eq(schema.refundRequestAnswers.paymentId, payment.id), eq(schema.refundRequests.status, "answered")));
        if (answer?.choice === "nothing") throw new MoneyError("The answer to this call's refund request was \"Full refund\" for this charge. Release the hold instead.");
        if (answer?.choice === "less" && input.amountCents > (answer.maxCents ?? 0)) {
          throw new MoneyError(`The answer to this call's refund request was a partial refund: no more than ${formatCents(answer.maxCents ?? 0, payment.currency)} for this charge. Charge that or less.`);
        }
      } else if (payment.needsReview) {
        // A call waiting for the founder's decision is only ever charged by the founder.
        throw new MoneyError("This payment is waiting for review.");
      }
      if (!Number.isInteger(input.amountCents) || input.amountCents < minChargeOf(payment.currency)) {
        throw new MoneyError("The amount is below the minimum that can be charged.");
      }
      if (input.amountCents > payment.bookedCents) throw new MoneyError("The amount is more than the booked price.");
      if (input.maxCents !== undefined && input.amountCents > input.maxCents) {
        throw new MoneyError("The amount is more than the time before the call was stopped allows.");
      }
      return {
        amountCents: input.amountCents,
        reason: input.reason,
        frozen: input.frozen,
        callEndsAt: input.callEndsAt.toISOString(),
        pricedThroughEventId: input.pricedThroughEventId ?? null,
        ...(input.lowered ? { lowered: input.lowered } : {}),
        ...(payment.sellerCountry ? { applicationFeeCents: hostWayFeeCents(payment, input.amountCents) } : {}),
      };
    },
    execute: async (params, label) => {
      const [payment] = await paymentById(input.paymentId);
      return captureAtStripe(payment.stripePaymentIntentId!, params.amountCents, label, params.applicationFeeCents);
    },
    apply: (payment, params, outcome, tx) =>
      applyCaptured(payment, params, outcome.result.amountReceived, outcome.result.chargeId, tx),
  };
}

// ---------------------------------------------------------------------------
// Release
// ---------------------------------------------------------------------------

/** `moved`: the hold was let go because its call moved, and the payment waits again (`applyLetGoForMove`); never with `lowered`. */
/** `moved`: a hold let go because its call moved (plans/131, part 2), and `intentId`: that hold at Stripe, named when the step was written down. */
export type ReleaseParams = { note: string; lowered?: Lowered; moved?: true; intentId?: string };

/**
 * A payment was to be closed as "never paid", but under its lock it is no longer the unpaid payment that was
 * looked at: a hold has been recorded on it since, or the customer has started paying anew. Nothing was changed.
 */
export class NoLongerUnpaidError extends MoneyError {}

/**
 * For closing a payment because nothing was paid: the card step at Stripe that was asked about (null when there
 * was none). The answer "unpaid" is only as fresh as that question, so the release goes ahead only if, under
 * the payment's lock, it is still waiting for payment on that same card step. A hold recorded in between (by
 * Stripe's message or by the customer's own page) is not let go here: it is looked at again on the next round,
 * where a hold on a call stopped for safety stays with the person who reviews it.
 */
type OnlyUnpaid = { unpaidWith?: string | null };

function stillUnpaid(payment: Payment, only: OnlyUnpaid): void {
  if (only.unpaidWith === undefined) return;
  if (payment.status !== "awaiting_payment" || (payment.stripePaymentIntentId ?? null) !== only.unpaidWith) {
    throw new NoLongerUnpaidError("This payment is no longer unpaid.");
  }
}

/**
 * The card of a hold that is being let go, when Stripe keeps it for the customer: a card typed in by hand whose
 * hold the bank approved, perhaps before our record heard of it (a host cancels at that moment, say). It is
 * written down with the release (`applyReleased`), so that the booking's clean-up removes it
 * (plans/64-a-card-typed-in-again-is-kept.md). Null for every other hold.
 */
export async function keptCardOf(intent: Stripe.PaymentIntent): Promise<string | null> {
  if (intent.setup_future_usage !== "off_session" || !intent.payment_method) return null;
  const method = typeof intent.payment_method === "string" ? await stripe().paymentMethods.retrieve(intent.payment_method) : intent.payment_method;
  return method.customer ? method.id : null;
}

/** `keptCardId`: see `keptCardOf`. */
export async function applyReleased(payment: Payment, note: string, tx: Tx, lowered?: Lowered, keptCardId?: string | null): Promise<void> {
  if (keptCardId && payment.callId && !payment.extensionId) await keepTypedCardForCall(tx, payment.callId, keptCardId);
  await tx
    .update(schema.payments)
    .set({
      status: "closed_uncharged",
      needsReview: false,
      transferStatus: "not_owed",
      reviewReason: note,
      recordCents: lowered?.recordCents ?? null,
      loweredBy: lowered?.by ?? null,
      updatedAt: new Date(),
    })
    .where(eq(schema.payments.id, payment.id));
}

/** The steps of letting a hold at Stripe go. Used on its own where several payments of a call are written down together (take.ts). */
export function releasePlan(input: { paymentId: string; note: string; lowered?: Lowered } & OnlyUnpaid): OperationPlan<ReleaseParams, string | null> {
  return {
    paymentId: input.paymentId,
    kind: "release",
    labelBase: `release:${input.paymentId}`,
    prepare: async (payment) => {
      cardPayment(payment);
      // First: a payment that was charged or closed meanwhile is "no longer unpaid" for that caller too.
      stillUnpaid(payment, input);
      if (!canMovePayment(payment.status as never, "closed_uncharged")) {
        throw new MoneyError("This payment has already been charged or closed.");
      }
      return { note: input.note, ...(input.lowered ? { lowered: input.lowered } : {}) };
    },
    execute: async (_params, label) => {
      const [payment] = await paymentById(input.paymentId);
      const intentId = payment.stripePaymentIntentId!;
      let intent: Stripe.PaymentIntent;
      try {
        intent = await stripe().paymentIntents.cancel(intentId, {}, { idempotencyKey: label });
      } catch (error) {
        // Stripe refuses to cancel something already cancelled (for example a hold that ran out). That is fine.
        intent = await stripe().paymentIntents.retrieve(intentId);
        if (intent.status !== "canceled") throw error;
      }
      // The hold is gone. A card Stripe keeps from it is written down with the release, so that it is removed.
      return { stripeId: intentId, result: await keptCardOf(intent) };
    },
    apply: (payment, params, outcome, tx) => applyReleased(payment, params.note, tx, params.lowered, outcome.result),
  };
}

/**
 * Lets a hold go without charging anything. Also closes a payment that was never paid; with `unpaidWith` only
 * if it is still unpaid under its lock (see OnlyUnpaid), and otherwise NoLongerUnpaidError and nothing changed.
 */
export async function releasePayment(input: { paymentId: string; note: string } & OnlyUnpaid): Promise<void> {
  const [before] = await paymentById(input.paymentId);
  if (!before) throw new MoneyError("Payment not found.");
  cardPayment(before);

  // Nothing at Stripe to cancel: the customer never started paying.
  if (!before.stripePaymentIntentId) {
    const { db } = await import("@/db");
    await db.transaction(async (tx) => {
      const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.id, input.paymentId)).for("update");
      // First, so that a caller closing it as unpaid is told when somebody else got there before it.
      stillUnpaid(payment, input);
      if (payment.stripePaymentIntentId || !canMovePayment(payment.status as never, "closed_uncharged")) return;
      await applyReleased(payment, input.note, tx);
    });
    const [after] = await paymentById(input.paymentId);
    if (!after.stripePaymentIntentId) return;
  }

  const done = await runMoneyOperation(releasePlan(input));
  // Somebody else let this payment go before this step got to it: for a caller closing it as unpaid, that is
  // "no longer unpaid" too, so it never takes the other one's doing for its own.
  if (done === "already_done" && input.unpaidWith !== undefined) throw new NoLongerUnpaidError("This payment is no longer unpaid.");
}

// ---------------------------------------------------------------------------
// A hold let go because its call moved (plans/131-propose-all-free-times.md, part 2)
// ---------------------------------------------------------------------------

/**
 * The hold is gone at Stripe, and the payment waits again as it did before anything was held: the usual helper
 * places a new hold 2 days before the call's new start, on a new hold at Stripe (`holdIntentFor` makes a fresh one
 * when it finds the old one cancelled). The booking's one try with the saved card is given back with it, and so is
 * "the card failed". This is the only step that takes a payment from "held" back to "waiting": letting a hold go
 * the usual way closes the payment for good (`applyReleased`), and a moved call would then never be paid for.
 */
export async function applyLetGoForMove(payment: Payment, tx: Tx): Promise<void> {
  // Only a payment that is held: anything else was settled another way meanwhile, and is left as it is.
  if (payment.status !== "held" || payment.kind !== "card") return;
  await tx.update(schema.payments).set({ status: "awaiting_payment", heldAt: null, holdExpiresAt: null, stripeChargeId: null, cardCountry: null, updatedAt: new Date() }).where(eq(schema.payments.id, payment.id));
  if (payment.callId && !payment.extensionId) await tx.update(schema.bookings).set({ holdTriedAt: null, holdFailedAt: null }).where(eq(schema.bookings.callId, payment.callId));
}

/**
 * The steps of letting a hold go because its call moved. Written down inside the step that moves the call
 * (`startMoneyOperation`), so the two can never come apart; Stripe is asked once that step is saved.
 * `round`: how many times the call had moved before this move, so each move has its own label.
 */
export function letGoForMovePlan(input: { paymentId: string; round: number }): OperationPlan<ReleaseParams, null> {
  return {
    paymentId: input.paymentId,
    kind: "release",
    labelBase: `letgo-moved:${input.paymentId}:r${input.round}`,
    prepare: async (payment) => {
      cardPayment(payment);
      if (payment.status !== "held" || payment.extensionId !== null || !payment.stripePaymentIntentId) throw new MoneyError("This payment has no hold to let go.");
      // The hold is named here, with the payment locked: whoever finishes this step, and whenever, cancels this one
      // and never a hold that was placed for the call's new time afterwards.
      return { note: "The call moved to another time.", moved: true, intentId: payment.stripePaymentIntentId };
    },
    execute: async (params, label) => {
      const intentId = params.intentId!;
      try {
        await stripe().paymentIntents.cancel(intentId, {}, { idempotencyKey: label });
      } catch (error) {
        // Stripe refuses to cancel something already cancelled (a hold that ran out). That is fine. Anything else is
        // never taken as a clear "no": the call has moved already, and its payment must not stay "held" on a hold
        // that cannot serve the new time. The step stays unanswered, and the helper lets the hold go (jobs.ts).
        const status = await stripe()
          .paymentIntents.retrieve(intentId)
          .then((intent) => intent.status)
          .catch(() => null);
        if (status !== "canceled") throw new Error(`The hold of payment ${input.paymentId} could not be let go yet: ${stripeErrorMessage(error)}`);
      }
      return { stripeId: intentId, result: null };
    },
    apply: (payment, _params, _outcome, tx) => applyLetGoForMove(payment, tx),
  };
}

// ---------------------------------------------------------------------------
// Refund
// ---------------------------------------------------------------------------

/** `sendByMs`: the last moment the request may first be sent to Stripe by the one who wrote it down (see refundPlan). */
export type RefundParams = {
  refundId: string;
  amountCents: number;
  sendByMs?: number;
  /** The charge's PaymentIntent at Stripe, kept with the action so that sending needs no further look into the database. */
  intentId?: string;
  /**
   * Only for a payment made in the host's name (plans/78, piece 2c): Stripe is also told to take the host's part
   * back out of the host's own Stripe account. Written down with the action, so every repeat says the same.
   */
  fromHostsAccount?: true;
};
type RefundResult = { status: string | null; failure?: string | null };
export type RefundInput = {
  paymentId: string;
  amountCents: number;
  /** Who decided it; null when the app decided it by itself, by a rule (plans/179, part 1). */
  decidedBy: string | null;
  decidedAs: "host" | "admin";
  reason: string | null;
  /** The founder's refund after the host collected. Never set for a host's own refund. */
  afterCollection?: boolean;
  /** Set when a support person decides it: the refund's own step then keeps their limit (src/lib/admin/levels.ts). */
  bySupport?: boolean;
  /**
   * One ID per refund request, made when the form is shown. Sending the same
   * request again (a double click, a retry after a lost answer) cannot refund twice.
   */
  requestId?: string;
  /**
   * The host's own refund after she was paid for the call, out of her earnings not yet sent
   * (plans/210-a-hosts-refund-after-she-was-paid.md). Only refund-from-earnings.ts sets it, and it holds her
   * collection row while this refund is written down. `setAside` runs with the payment held, after the refund's
   * own line is written: it refuses (MoneyError) or sets the amount aside.
   */
  fromEarnings?: { setAside: (payment: Payment, tx: Tx) => Promise<void> };
  /**
   * A refund the host gives of her own free will on a payment she was not paid for yet: the guard of plans/210,
   * rule 6 (not-spent-twice.ts). Her collection row is then held before the payment, and the refund is refused
   * when it would spend earnings that are set aside. Not passed for her answer to a guest's refund request.
   */
  notSpentTwice?: NotSpentTwice;
};

/** Records a refund that Stripe has confirmed, and shrinks the host's share and our fee to match. */
export async function applyRefundDone(payment: Payment, refundId: string, stripeRefundId: string, tx: Tx): Promise<void> {
  const [refund] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, refundId)).for("update");
  // Only a refund that is still on its way is confirmed. One that is done stays done, and one that was marked failed
  // is never brought back by an answer that was read earlier: a refund Stripe confirmed can fail afterwards, and a
  // success read before that failure must not undo the undoing (plans/46-part-3-money-owed.md).
  if (!refund || refund.status !== "in_progress") {
    if (refund && refund.status === "failed") console.error(`[payments] refund ${refundId} is recorded as failed and Stripe refund ${stripeRefundId} was reported as paid: not changed. Look at it in Stripe.`);
    return;
  }

  const before = currentSplit(payment);
  const refundedCents = payment.refundedCents + refund.amountCents;
  const after = splitAfterRefunds({
    chargeCents: payment.chargedCents!,
    refundedCents,
    originalHostShareCents: payment.originalHostShareCents!,
  });

  const nothingOwedNow = after.hostShareCents === 0 && payment.transferStatus !== "sent";
  // Its place among this payment's refunds after the sending. The payment is held here, so two confirmations can
  // never get the same number or swap places.
  const [last] = refund.afterCollection
    ? await tx.select({ no: sql<number>`coalesce(max(${schema.refunds.afterCollectionNo}), 0)::int` }).from(schema.refunds).where(eq(schema.refunds.paymentId, payment.id))
    : [{ no: 0 }];
  await tx
    .update(schema.refunds)
    // A refund given after the host had collected (plans/46-part-3-money-owed.md, decision 3): what her share was
    // before and after, and what it lost, are written here, at the moment Stripe confirms the refund. The helper
    // writes her take-back from these numbers; they are never read back from that take-back.
    .set({
      status: "done",
      stripeRefundId,
      finishedAt: new Date(),
      ...(refund.afterCollection
        ? { shareBeforeCents: before.hostShareCents, shareAfterCents: after.hostShareCents, feeBeforeCents: before.feeCents, feeAfterCents: after.feeCents, hostOwesCents: Math.max(0, before.hostShareCents - after.hostShareCents), afterCollectionNo: last.no + 1 }
        : {}),
    })
    .where(eq(schema.refunds.id, refundId));
  await tx
    .update(schema.payments)
    .set({ refundedCents, transferStatus: nothingOwedNow ? "not_owed" : payment.transferStatus, updatedAt: new Date() })
    .where(eq(schema.payments.id, payment.id));
  // The customer is told in the same step that records the refund, with the message that came with it.
  await queueRefundEmail(tx, refund);
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "customer_refund", amountCents: -refund.amountCents, stripeRef: stripeRefundId });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: after.feeCents - before.feeCents, stripeRef: stripeRefundId });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: after.hostShareCents - before.hostShareCents, stripeRef: stripeRefundId });
}

export async function markRefundFailed(refundId: string, tx: Tx, failure: string | null = null): Promise<void> {
  const failed = await tx
    .update(schema.refunds)
    .set({ status: "failed", finishedAt: new Date(), ...(failure ? { failure: failure.slice(0, 500) } : {}) })
    .where(and(eq(schema.refunds.id, refundId), eq(schema.refunds.status, "in_progress")))
    .returning({ fromEarnings: schema.refunds.fromEarnings });
  // A refund the host gave out of her earnings (plans/210, rule 4): Stripe has clearly said no, so what was set
  // aside for it is let go, in the step that records the no. No collection of hers was made meanwhile, so
  // nothing was taken for it.
  if (failed.some((one) => one.fromEarnings)) await letSetAsideGo(tx, refundId);
}

/**
 * Gives money back to the customer. Our fee shrinks in the same proportion, so a full refund is truly full.
 *
 * Until the host's share has been sent, the host or the founder can do it. After that only the founder can
 * (`afterCollection`, set by the founder's own refund page and nowhere else), with a reason: the customer is then
 * paid back from Connect's money, and the host owes what her share shrank by (plans/46-part-3-money-owed.md).
 */
export async function refundPayment(input: RefundInput): Promise<void> {
  const refundId = input.requestId ?? randomUUID();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(refundId)) {
    throw new MoneyError("This refund request is not valid. Reload the page and try again.");
  }
  const plan = refundPlan(input, refundId);
  if (input.notSpentTwice) {
    // A host's own refund (plans/210, rule 6): her collection row is held before the payment is.
    const guard = input.notSpentTwice;
    const started = await db.transaction(async (tx) => {
      await guard.hold(tx);
      return startMoneyOperation(tx, plan);
    });
    if (started !== "already_done") await completeMoneyOperation(started, plan);
  } else {
    await runMoneyOperation(plan);
  }
  // A payment made in the host's name: the fee is given back to the cent and the host's own money written anew,
  // at once where that works. The helper does it otherwise (host-side.ts): the refund itself is already made.
  await settleHostSideAfterRefund(input.paymentId).catch((error) => console.error(`[payments] the host's side of payment ${input.paymentId} could not be set right after a refund yet; the helper tries again`, error));
}

/**
 * The steps of one refund, as a money action: written down, asked of Stripe, recorded. (Exported so that a check can
 * stop between the steps, as a helper that dies does.)
 *
 * The one who writes it down sends it to Stripe at once. The request is begun no later than REFUND_SEND_WITHIN_MS
 * after the action was written down, counted from the same moment the helper counts from (the database's time for
 * the step that wrote it, so a wait for the payment's lock is inside it), and the clock is read as the very last thing
 * before the request leaves. Each try is given up after REFUND_SEND_TIMEOUT_MS; the Stripe library can try a broken
 * connection once more by itself, so two tries are allowed for. All of it together (30 + 10 + 10 seconds) is shorter
 * than the time before the helper first looks. So when the helper looks, the writer's request has either reached
 * Stripe or will never be sent: a clear "no" to the helper's own repeat, with Stripe's complete list of the charge's
 * refunds showing nothing, then really means that it did not happen. (A writer that is too late leaves the action to
 * the helper, which sends it under the same label.)
 */
/**
 * What Stripe is asked for one refund: by the one who writes it down and, word for word, by the helper's repeat
 * (jobs.ts), both from what was written down with the action. For a payment made in the host's name (plans/78,
 * piece 2c) the money is in the host's own Stripe account, so Stripe is also told to take the host's part of it back
 * from there. (The fee is given back to the cent in a step of its own, host-side.ts.)
 */
export function refundRequest(paymentId: string, refund: Pick<RefundParams, "amountCents" | "refundId" | "fromHostsAccount"> & { intentId: string }) {
  return {
    payment_intent: refund.intentId,
    amount: refund.amountCents,
    metadata: { paymentId, refundId: refund.refundId },
    ...(refund.fromHostsAccount ? { reverse_transfer: true } : {}),
  };
}

export const REFUND_SEND_WITHIN_MS = RECONCILE_AFTER_MS / 2;
export const REFUND_SEND_TIMEOUT_MS = RECONCILE_AFTER_MS / 6;
export function refundPlan(input: RefundInput, refundId: string): OperationPlan<RefundParams, RefundResult> {
  return {
    paymentId: input.paymentId,
    kind: "refund",
    labelBase: `refund:${refundId}`,
    prepare: async (payment, tx) => {
      cardPayment(payment);
      if (payment.status !== "charged" || payment.chargedCents === null) throw new MoneyError("Nothing has been charged for this call.");
      const collected = payment.transferStatus === "sent";
      // (A payment made in the host's name whose share has left for the host's bank is refunded as every collected
      // payment is: by Connect alone, and the host's part is taken back later, with a notice, in the host's own
      // money. plans/78, part 3a; disputes/takeback.ts.)
      // The host's own refund after she was paid, out of her earnings (plans/210): judged below, by `setAside`.
      // (A confirmation of such a refund for a payment that was not sent: nothing of it is as her screen showed.
      // Without this, the checks of `setAside` would be passed by, and it would be an ordinary refund.)
      if (input.fromEarnings && !collected) throw new MoneyError(REFUND_REFUSALS.noLongerSo);
      const fromEarnings = collected && input.decidedAs === "host" && input.fromEarnings ? input.fromEarnings : null;
      if (collected && !fromEarnings) {
        if (!(input.afterCollection && input.decidedAs === "admin")) throw new MoneyError(COLLECTED_WORDS.card);
        if (!input.reason?.trim()) throw new MoneyError(`Say why ${APP_NAME} refunds this in the host's place: the host is told the reason.`);
      }
      // (Never while the share is on its way to the host: a payment has one money action in flight at a time, so a
      // refund is not even begun while a sending is unanswered. scripts/owed-check.ts keeps watch over that.)
      if (payment.disputeOpen) throw new WithBankError("The guest's bank has disputed this charge, so it cannot be refunded as well.");
      const [pending] = await tx
        .select({ total: sql<number>`coalesce(sum(${schema.refunds.amountCents}), 0)::int` })
        .from(schema.refunds)
        .where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.status, "in_progress")));
      const available = payment.chargedCents - payment.refundedCents - pending.total;
      // One such refund of a payment at a time: what her share loses is worked out from what was refunded so far.
      if (fromEarnings && pending.total > 0) throw new MoneyError(REFUND_REFUSALS.onItsWay);
      // And no other refund of the payment, by anyone, while one of hers is on its way: what was set aside for it
      // was worked out from what was refunded then, and a refund confirmed before it would make it a cent more.
      const [hers] = await tx.select({ id: schema.refunds.id }).from(schema.refunds).where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.status, "in_progress"), eq(schema.refunds.fromEarnings, true))).limit(1);
      if (hers) throw new MoneyError(REFUND_REFUSALS.onItsWay);
      if (!Number.isInteger(input.amountCents) || input.amountCents < 1) throw new MoneyError("Enter an amount to refund.");
      if (input.amountCents > available) throw new MoneyError(REFUND_REFUSALS.moreThanLeftRefund);
      const [seen] = await tx.select({ id: schema.refunds.id }).from(schema.refunds).where(eq(schema.refunds.id, refundId));
      if (seen) throw new MoneyError("This refund request did not go through. Reload the page to try again.");
      // A support person's refund (plans/178-admin-for-a-support-team.md, part 3; src/lib/admin/levels.ts): never after the host has collected, and at most $100 of one payment, counting what was given back of it and what is on its way. Looked at here, with the payment held, so that two presses at once cannot pass it together.
      // (The same number in the payment's own money: 100.00 of it. plans/182, part 10.)
      const supportNo = input.bySupport ? supportRefundRefusal({ role: "support", collected, alreadyRefundedCents: payment.refundedCents + pending.total, amountCents: input.amountCents, currency: payment.currency }) : null;
      if (supportNo) throw new MoneyError(supportNo);
      // A host's own refund of a payment she was not paid for yet (plans/210, rule 6): not when it would spend
      // earnings that are set aside for a refund she gave after she was paid.
      if (input.notSpentTwice && !collected && payment.originalHostShareCents !== null) {
        const lossCents = Math.max(0, currentSplit(payment).hostShareCents - splitAfterRefunds({ chargeCents: payment.chargedCents, refundedCents: payment.refundedCents + input.amountCents, originalHostShareCents: payment.originalHostShareCents }).hostShareCents);
        await input.notSpentTwice.check(tx, payment, lossCents, pending.total > 0);
      }
      await tx.insert(schema.refunds).values({
        id: refundId,
        paymentId: payment.id,
        amountCents: input.amountCents,
        decidedBy: input.decidedBy,
        decidedAs: input.decidedAs,
        reason: input.reason,
        afterCollection: collected,
        fromEarnings: fromEarnings !== null,
      });
      if (!payment.stripePaymentIntentId) throw new MoneyError("This payment has nothing to refund from.");
      // Set aside first, then Stripe (plans/210, rule 4): in this same step, or nothing is written at all.
      if (fromEarnings) await fromEarnings.setAside(payment, tx);
      // The database's time for this step: the very moment the action's own line will carry as "written down at".
      const [{ writtenAt }] = await tx.select({ writtenAt: sql<string>`(extract(epoch from now()) * 1000)::bigint` }).from(schema.payments).where(eq(schema.payments.id, payment.id));
      return { refundId, amountCents: input.amountCents, sendByMs: Number(writtenAt) + REFUND_SEND_WITHIN_MS, intentId: payment.stripePaymentIntentId, ...(payment.sellerCountry && !collected ? { fromHostsAccount: true as const } : {}) };
    },
    execute: async (params, label) => {
      // (An action written down before the PaymentIntent was kept with it is looked up, before the clock is read.)
      const intentId = params.intentId ?? (await paymentById(input.paymentId))[0].stripePaymentIntentId!;
      if (params.sendByMs !== undefined && Date.now() > params.sendByMs) throw new NotSentError("The refund was not sent to Stripe in time, so it was not sent. Nothing was given back; please try again.");
      const refund = await stripe().refunds.create(
        refundRequest(input.paymentId, { ...params, intentId }),
        // One try, with a limit of time: it never goes out a second time later, after the helper has begun to look.
        { idempotencyKey: label, maxNetworkRetries: 0, timeout: REFUND_SEND_TIMEOUT_MS },
      );
      return { stripeId: refund.id, result: { status: refund.status, failure: refund.failure_reason ?? null } };
    },
    apply: async (payment, params, outcome, tx) => {
      if (outcome.result.status === "succeeded") {
        await applyRefundDone(payment, params.refundId, outcome.stripeId, tx);
      } else if (outcome.result.status === "failed" || outcome.result.status === "canceled") {
        await markRefundFailed(params.refundId, tx, outcome.result.failure ?? `Stripe says: ${outcome.result.status}`);
      } else {
        // Still on its way. reconcile.ts finishes it once Stripe confirms.
        await tx.update(schema.refunds).set({ stripeRefundId: outcome.stripeId }).where(eq(schema.refunds.id, params.refundId));
      }
    },
    onRefused: (_payment, params, message, tx) => markRefundFailed(params.refundId, tx, message),
  };
}

// ---------------------------------------------------------------------------
// Send the host's share
// ---------------------------------------------------------------------------

/**
 * `group` is the group the transfer belongs to at Stripe: the call's id for a card payment, the
 * month's id for a payment that belongs to a membership's month (the same group the month's own
 * PaymentIntent carries). A transfer written down before memberships existed has only `callId`.
 */
export type TransferParams = {
  amountCents: number;
  payoutFeeCents: number;
  /**
   * The part of this share that goes to a refund the host gave after she had been paid for another call
   * (plans/210-a-hosts-refund-after-she-was-paid.md): kept by Connect, as the payout fee is. Not there for a
   * transfer written down before that plan, or for a share that carries nothing.
   */
  refundCarriedCents?: number;
  destination: string;
  /**
   * Only for a payment made in the host's name (plans/78, piece 2d): the share is already in the host's own Stripe
   * account, so nothing is sent there. It is paid from that account to the host's bank, with the other such shares
   * of its collection, in one payment (own-account-collect.ts).
   */
  fromOwnAccount?: true;
} & ({ group: string; callId?: string } | { group?: undefined; callId: string });

/** The group a transfer belongs to at Stripe, whichever way it was written down. */
export const transferGroup = (params: { group: string } | { group?: undefined; callId: string }): string => params.group ?? params.callId;

/**
 * `stripeRef` is what the books point at. It is the transfer itself, except for a share paid from the host's own
 * Stripe account (plans/78, piece 2d): that one has no transfer of Connect's, and the books point at Stripe's
 * payment to the host's bank.
 */
export async function applyTransferSent(payment: Payment, params: TransferParams, stripeTransferId: string | null, tx: Tx, stripeRef: string | null = stripeTransferId): Promise<void> {
  await tx
    .update(schema.payments)
    .set({
      transferStatus: "sent",
      transferCents: params.amountCents,
      payoutFeeCents: params.payoutFeeCents,
      // What this share carried of a refund she gave after she was paid: written here, where the share is marked
      // as sent, and nowhere else. It counts as sent to her.
      refundCarriedCents: params.refundCarriedCents ?? 0,
      stripeTransferId,
      transferredAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.payments.id, payment.id));
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_transfer", amountCents: -params.amountCents, stripeRef });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "payout_fee", amountCents: params.payoutFeeCents, stripeRef });
  await addLedgerEntry(tx, { paymentId: payment.id, kind: "refund_carried", amountCents: params.refundCarriedCents ?? 0, stripeRef });
}

/** Asks Stripe to send a host's share. Nothing is asked when there is nothing to send. */
export async function transferAtStripe(payment: Payment, params: TransferParams, label: string): Promise<string | null> {
  if (params.amountCents < 1) return null;
  const transfer = await stripe().transfers.create(
    {
      amount: params.amountCents,
      currency: payment.currency,
      destination: params.destination,
      source_transaction: payment.stripeChargeId!,
      transfer_group: transferGroup(params),
      metadata: { paymentId: payment.id },
    },
    { idempotencyKey: label },
  );
  return transfer.id;
}

/**
 * Asking Stripe to send a share that a collection wrote down, and recording
 * the answer. The checks and the amounts were fixed when it was written down.
 */
export function transferSteps(paymentId: string) {
  return {
    paymentId,
    execute: async (params: TransferParams, label: string) => {
      const [payment] = await paymentById(paymentId);
      const transferId = await transferAtStripe(payment, params, label);
      return { stripeId: transferId ?? "nothing-to-send", result: null };
    },
    apply: (payment: Payment, params: TransferParams, outcome: { stripeId: string }, tx: Tx) =>
      applyTransferSent(payment, params, params.amountCents < 1 ? null : outcome.stripeId, tx),
  };
}

async function paymentById(paymentId: string): Promise<Payment[]> {
  const { db } = await import("@/db");
  return db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
}
