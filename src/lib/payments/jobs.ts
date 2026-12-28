/**
 * The work the always-on helper does for payments, every few seconds:
 *   - check with Stripe on any action whose outcome is not known,
 *   - handle saved Stripe messages that could not be handled when they arrived,
 *   - finish the money side of cancelled calls,
 *   - close what a finished call leaves behind (an unpaid payment, nothing owed, a record that needs review),
 *     and take the money for its ordinary charges when it is time: about a day after the call (take.ts),
 *   - release holds nobody decided on in time,
 *   - flag calls whose record changed after they were charged.
 *
 * The helper never starts paying a host: that only happens when the host
 * presses "Collect earnings" (collect.ts). What it does do, in the first job,
 * is finish every transfer a collection wrote down that is not confirmed yet.
 *
 * Each job is safe to run again and again, and safe to run on two helpers at once.
 */
import { and, eq, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Payment } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { settleCancelledMemberCall, settleMemberOne } from "@/lib/membership/calls";
import {
  applyCaptured,
  applyRefundDone,
  applyLetGoForMove,
  applyReleased,
  keptCardOf,
  applyTransferSent,
  captureAtStripe,
  markRefundFailed,
  NoLongerUnpaidError,
  refundRequest,
  releasePayment,
  transferAtStripe,
  transferGroup,
  type TransferParams,
} from "./actions";
import { settleCancelledCall } from "./cancel";
import { settleEmptyShare } from "./collect";
import { noteHostSides, settleHostSidesAfterRefunds } from "./host-side";
import { lookAtOwnPayouts } from "./own-account-came-back";
import { sendFromOwnAccount } from "./own-account-collect";
import { failOperation, failOwnedOperation, finishOperation, lockPayment, MoneyError, OutcomeUnknownError, RECONCILE_AFTER_MS, refusedRecently, SEARCH_WITHIN_MS, SETTLED_AFTER_MS } from "./operations";
import { owedFor } from "./owed";
import { settleUnheldPayAfter } from "./pay-after";
import { countedSeconds } from "./pricing";
import { formatMoney } from "./access";
import { repeatFromFreshLook, sayIfRefundNotInBooks, WHY_NOT_REPEATED } from "./refund-tries";
import { confirmWithSavedCard, syncHold } from "./hold";
import { decisionDeadline } from "./rules";
import { settleOrdinaryCharges } from "./take";
import { isDefiniteRefusal, lookUp, stripe, stripeErrorMessage } from "./stripe";
import { handleStripeEvent } from "./stripe-events";
import { APP_NAME } from "@/lib/home/app-name";

/**
 * Stripe remembers an action's label for at least 24 hours. Inside this
 * window, sending the same request again is safe: Stripe returns the original
 * result, or does it now if it never arrived.
 */
const LABEL_SAFE_MS = 23 * 3_600_000;
/**
 * A charge attempt we wrote off as refused can still have gone through at
 * Stripe. Before anything else is decided about a held payment with such an
 * attempt, ask Stripe and record what it really shows. Returns the payment as
 * it stands afterwards.
 */
async function afterCheckingRefusedCharge(payment: Payment, now: Date): Promise<Payment> {
  if (payment.status !== "held") return payment;
  const [refused] = await db
    .select({ id: schema.moneyOperations.id })
    .from(schema.moneyOperations)
    .where(
      and(
        eq(schema.moneyOperations.paymentId, payment.id),
        eq(schema.moneyOperations.kind, "capture"),
        eq(schema.moneyOperations.status, "failed"),
      ),
    )
    .limit(1);
  return refused ? syncHold(payment.id, now) : payment;
}

function log(message: string, error?: unknown) {
  // Expected refusals (already done, waiting, not allowed) are not errors.
  if (error instanceof MoneyError || error instanceof OutcomeUnknownError) {
    console.log(`[payments] ${message}: ${error.message}`);
  } else if (error) {
    console.error(`[payments] ${message}`, error);
  } else {
    console.log(`[payments] ${message}`);
  }
}

// ---------------------------------------------------------------------------
// 1. Find out what happened to unfinished actions
// ---------------------------------------------------------------------------

/** For check scripts: only these unfinished actions and these pending refunds, so a check never acts on another run's money. */
export type OnlyThese = { operationIds: string[]; refundIds?: string[] };

/**
 * The transfer Stripe has for this payment's share, or undefined when its list shows none. Every page: a
 * membership's month can have many transfers in its group.
 *
 * A look, not the action: a "no" to the look itself proves nothing and is thrown as "could not look" (`lookUp`).
 * So is a search that took too long, each page and the whole of it: a search that did not finish is never "not
 * there". Whoever calls this leaves the transfer open then, and it is looked at again.
 */
async function transferMadeFor(paymentId: string, params: TransferParams): Promise<string | undefined> {
  const until = Date.now() + SEARCH_WITHIN_MS;
  return lookUp(async () => {
    for await (const transfer of stripe().transfers.list({ transfer_group: transferGroup(params), limit: 100 }, { timeout: SEARCH_WITHIN_MS })) {
      if (transfer.metadata?.paymentId === paymentId) return transfer.id;
      if (Date.now() > until) throw new Error("the search through this group's transfers took too long");
    }
    // (Also when the last page came late and held nothing: a search that ran past its time proves nothing.)
    if (Date.now() > until) throw new Error("the search through this group's transfers took too long");
    return undefined;
  });
}

/**
 * A transfer that stays open although Stripe said "no" to it, or although Stripe's list does not show it, waits
 * until no request can still be on its way (up to 24 hours after it was written down). In that time it is not
 * asked about again on every pass: once in this long. Kept in this helper's own memory; after a restart it is
 * simply looked at once more.
 */
const REFUSED_LOOK_EVERY_MS = 10 * 60_000;
const lookAgainAt = new Map<string, number>();

export async function reconcileOperations(now: Date, only?: OnlyThese): Promise<void> {
  const stuck = await db
    .select()
    .from(schema.moneyOperations)
    .where(
      and(
        eq(schema.moneyOperations.status, "started"),
        lte(schema.moneyOperations.createdAt, new Date(now.getTime() - RECONCILE_AFTER_MS)),
        only ? inArray(schema.moneyOperations.id, only.operationIds) : undefined,
      ),
    );

  for (const operation of stuck) {
    // By owner. An action owned by a membership's month is checked by the membership code, with the month's own
    // locks; one owned by a contribution's payment by the contribution code; everything else is a payment's.
    if (operation.monthId) {
      try {
        const { recoverMonthOperation } = await import("@/lib/membership/recover");
        await recoverMonthOperation(operation, now);
      } catch (error) {
        log(`could not check unfinished ${operation.kind} on month ${operation.monthId}; will retry`, error);
      }
      continue;
    }
    if (operation.contributionPaymentId) {
      try {
        const { recoverContributionOperation } = await import("@/lib/contributions/recover");
        await recoverContributionOperation(operation, now);
      } catch (error) {
        log(`could not check unfinished ${operation.kind} on contribution payment ${operation.contributionPaymentId}; will retry`, error);
      }
      continue;
    }
    if (!operation.paymentId) continue;
    const paymentId = operation.paymentId;
    try {
      const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
      const params = JSON.parse(operation.params);
      // Measured on the real clock, right before acting, so a slow pass can never repeat a request too late.
      const canRepeat = () => Date.now() - operation.createdAt.getTime() < LABEL_SAFE_MS;
      const giveUp = (why: string) => failOperation(operation.id, payment.id, why);

      if (operation.kind === "capture") {
        if (canRepeat() && Number.isInteger(params.amountCents)) {
          // The original request may still be on its way, so "not charged yet" proves nothing.
          // Sending it again under the same label is the only safe way to find out.
          const outcome = await captureAtStripe(payment.stripePaymentIntentId!, params.amountCents, operation.label, params.applicationFeeCents);
          await finishOperation(operation.id, payment.id, outcome.stripeId, (p, tx) =>
            applyCaptured(p, params, outcome.result.amountReceived, outcome.result.chargeId, tx),
          );
        } else {
          // Too old to repeat safely. By now the hold's own state at Stripe is settled.
          const intent = await stripe().paymentIntents.retrieve(payment.stripePaymentIntentId!);
          const chargeId = typeof intent.latest_charge === "string" ? intent.latest_charge : (intent.latest_charge?.id ?? null);
          if (intent.status === "succeeded") {
            await finishOperation(operation.id, payment.id, intent.id, (p, tx) => applyCaptured(p, params, intent.amount_received, chargeId, tx));
          } else if (intent.status === "canceled") {
            await finishOperation(operation.id, payment.id, intent.id, (p, tx) =>
              applyReleased(p, "The hold ended at Stripe before a charge was made.", tx),
            );
          } else {
            await giveUp("Stripe shows this charge did not happen.");
          }
        }
      } else if (operation.kind === "hold") {
        // The automatic try with a saved card. Asking Stripe how the hold stands is always safe.
        let current = await syncHold(payment.id, now);
        if (current.status !== "held" && canRepeat()) {
          // The first request may never have arrived, or may still be on its way. Sending the same
          // request under the same label is the only safe way to find out: Stripe returns the first
          // answer, or does it now. A clear "no" is thrown and handled below.
          await confirmWithSavedCard({ intentId: params.intentId, paymentMethodId: params.paymentMethodId }, operation.label);
          current = await syncHold(payment.id, now);
        }
        if (current.status === "held") {
          await finishOperation(operation.id, payment.id, params.intentId, async () => undefined);
        } else {
          const intent = await stripe().paymentIntents.retrieve(params.intentId);
          if (intent.status === "processing") continue; // not settled yet: look again next pass
          if (intent.status === "requires_capture") {
            // Authorised, but too late to count (after the booking's payment deadline). The try is over;
            // the unpaid-at-the-cut-off job cancels the call and lets this hold go.
            await finishOperation(operation.id, payment.id, params.intentId, async () => undefined);
            continue;
          }
          await giveUp("The saved card could not be used.");
        }
      } else if (operation.kind === "release") {
        // (A hold let go because its call moved names the hold itself: by now the payment may name a newer one.)
        const intentId = (params.moved && params.intentId) || payment.stripePaymentIntentId!;
        let intent = await stripe().paymentIntents.retrieve(intentId);
        if (intent.status !== "canceled" && intent.status !== "succeeded") {
          // Letting a hold go is always safe to do again.
          intent = await stripe().paymentIntents.cancel(intentId);
        }
        if (intent.status === "canceled" && params.moved) {
          // Let go because the call moved (plans/131, part 2): the payment waits again, it is not closed.
          await finishOperation(operation.id, payment.id, intent.id, (p, tx) => applyLetGoForMove(p, tx));
        } else if (intent.status === "canceled") {
          const keptCardId = await keptCardOf(intent);
          await finishOperation(operation.id, payment.id, intent.id, (p, tx) =>
            applyReleased(p, params.note ?? "The hold was released.", tx, params.lowered, keptCardId),
          );
        } else {
          await giveUp("This payment was charged, so the hold could not be released.");
        }
      } else if (operation.kind === "refund") {
        let refund: { id: string; status: string | null; failure_reason?: string | null } | undefined;
        let refusal: string | null = null;
        let settled = false;
        // Looked at once more right before a repeat goes out: another helper may have ended this action since it
        // was picked up here (it found the refund, or a clear "no"). Then nothing is sent from this older look.
        const [stillOpen] = await db.select({ status: schema.moneyOperations.status }).from(schema.moneyOperations).where(eq(schema.moneyOperations.id, operation.id));
        if (stillOpen?.status !== "started") continue;
        // For this refund, alive at Stripe: if its line does not carry it once the action has an outcome (the
        // action was written down as "not made" meanwhile), nothing is changed and the founders are told.
        const sayIfNotInBooks = (alive: { id: string; status: string | null }) =>
          sayIfRefundNotInBooks({
            operationId: operation.id,
            refund: alive,
            booked: async () => (await db.select({ stripeRefundId: schema.refunds.stripeRefundId }).from(schema.refunds).where(eq(schema.refunds.id, params.refundId)))[0]?.stripeRefundId ?? null,
            about: `a call's refund of ${formatMoney(params.amountCents, payment.currency)} to the customer's card (refund ${params.refundId}, payment ${payment.id})`,
            next: `nothing. ${APP_NAME} shows this refund as failed, and the host's share was not lowered for it. Do not refund the same amount again before you have looked.`,
          });
        if (canRepeat()) {
          try {
            // Sent only from a look at the action that is a moment old, with a limit of time and no later repeats
            // (refund-tries.ts, repeatFromFreshLook): a helper that stood still sends nothing.
            const repeat = await repeatFromFreshLook(operation.id, canRepeat, (how) =>
              stripe().refunds.create(refundRequest(payment.id, { ...params, intentId: params.intentId ?? payment.stripePaymentIntentId! }), { idempotencyKey: operation.label, ...how }),
            );
            if (!repeat.sent && repeat.why !== "too_late") {
              log(`unfinished refund on payment ${operation.paymentId}: not repeated (${WHY_NOT_REPEATED[repeat.why]})`);
              continue;
            }
            if (repeat.sent) {
              // Under the same label Stripe gives the FIRST answer back, as it was then. What the refund is now is
              // asked by its own number: one that was paid at first can have failed since. (If that asking fails,
              // the action may not be looked at again, so a refund the books do not have is said at once, from the
              // answer.)
              const answer = repeat.answer;
              refund = await lookUp(() => stripe().refunds.retrieve(answer.id)).catch(async (error) => {
                await sayIfNotInBooks(answer);
                throw error;
              });
            }
          } catch (error) {
            // A clear "no" to the repeat proves nothing about the first request (it may have gone through before,
            // say, a permission was taken away): Stripe's own list of this charge's refunds settles it, below.
            if (!isDefiniteRefusal(error)) throw error;
            refusal = stripeErrorMessage(error);
          }
        }
        if (!refund) {
          // Every page: a refund that really happened is never called failed because newer ones stand before it.
          // And within a limit of time: a search that is not finished by then proves nothing, and is made again on the
          // next pass, so one long list never holds every other action up.
          // Whether "not found" may be final is decided BEFORE the search begins: only a search that began after the
          // last repeat could no longer be on its way can say that the refund does not exist.
          settled = Date.now() - operation.createdAt.getTime() >= SETTLED_AFTER_MS;
          const until = Date.now() + SEARCH_WITHIN_MS;
          await lookUp(async () => {
            // (Each page has its own limit of time too: a page that does not come is not waited for.)
            for await (const one of stripe().refunds.list({ payment_intent: payment.stripePaymentIntentId!, limit: 100 }, { timeout: SEARCH_WITHIN_MS })) {
              if (one.metadata?.refundId === params.refundId) {
                refund = one;
                break;
              }
              if (Date.now() > until) throw new Error("the search through this charge's refunds took too long");
            }
            // (Also when the last page came late and held nothing: a search that ran past its time proves nothing.)
            if (!refund && Date.now() > until) throw new Error("the search through this charge's refunds took too long");
          });
        }
        // Nothing found, and no "no" to a repeat of this look's own: that is only final once no repeat can still be
        // on its way. Another helper may have sent one just before the last moment for repeats; until that one has
        // had its time, the action stays open and is looked at again.
        if (!refund && refusal === null && !settled) {
          log(`unfinished refund on payment ${operation.paymentId}: not found at Stripe yet, and a repeat may still be on its way; looked at again`);
          continue;
        }
        if (!refund || refund.status === "failed" || refund.status === "canceled") {
          // The refund's line and its action end in one step, with the payment held: never one without the other.
          const why = refund ? (refund.failure_reason ?? `Stripe says: ${refund.status}`) : (refusal ?? "Stripe shows this refund did not happen.");
          await failOwnedOperation(operation.id, { column: "paymentId", id: payment.id, lock: (tx) => lockPayment(tx, payment.id) }, why, async (_payment, tx) => {
            const [line] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, params.refundId));
            await markRefundFailed(params.refundId, tx, why);
            // A refund Stripe had accepted and that failed since: the founders are told, as when Stripe's own message
            // says so (whichever comes first; the email has one key). Not for a request Stripe never took: nothing was on its way.
            if (refund && line?.status === "in_progress") {
              const { tellFoundersRefundNeverArrived } = await import("@/lib/disputes/takeback");
              await tellFoundersRefundNeverArrived(tx, line, why);
            }
          });
        } else if (refund.status === "succeeded") {
          const found = refund;
          await finishOperation(operation.id, payment.id, found.id, (p, tx) => applyRefundDone(p, params.refundId, found.id, tx));
        } else {
          const found = refund;
          await finishOperation(operation.id, payment.id, found.id, async (_p, tx) => {
            await tx.update(schema.refunds).set({ stripeRefundId: found.id }).where(eq(schema.refunds.id, params.refundId));
          });
        }
        // (If another helper ended this action meanwhile, the write above changed nothing.)
        if (refund) await sayIfNotInBooks(refund);
      } else if (operation.kind === "transfer") {
        // A share a host's collection wrote down. Whether Stripe's answer was lost or the request
        // never left, the same request under the same label finishes it without the host pressing again
        // (unless it is too old to repeat: see below).
        if (params.fromOwnAccount) {
          // A share that is in the host's own Stripe account already (plans/78, piece 2d): its collection is paid from
          // there to the host's bank in one payment, by a step that does only what is still to do. A "no" from Stripe
          // ends nothing here: the collection charge may be taken already, so the step is tried again next pass.
          const [item] = await db.select({ collectionId: schema.collectionItems.collectionId }).from(schema.collectionItems).where(eq(schema.collectionItems.operationId, operation.id));
          if (item) await sendFromOwnAccount(item.collectionId).catch((error) => log(`collection ${item.collectionId}: could not be paid from the host's own Stripe account yet; tried again next pass`, error));
          continue;
        }
        if (params.amountCents < 1) {
          // Nothing goes to Stripe for this one; it follows the rest of its collection.
          if (!(await settleEmptyShare({ id: operation.id, paymentId }, params))) continue; // the rest is not known yet: look again next pass
        } else {
          // Stripe said "no" to it a moment ago and it stays open for now: not asked again on every pass.
          if ((lookAgainAt.get(operation.id) ?? 0) > Date.now()) continue;
          lookAgainAt.delete(operation.id);
          let transferId: string | undefined;
          // Whether "not found" may be final is decided BEFORE the search begins, as for a refund above: another
          // helper may have sent a repeat just before the last moment for repeats, and until that one has had its
          // time, a search that finds nothing proves nothing.
          let settled = true;
          if (canRepeat()) {
            transferId = (await transferAtStripe(payment, params, operation.label)) ?? undefined;
          } else {
            settled = Date.now() - operation.createdAt.getTime() >= SETTLED_AFTER_MS;
            transferId = await transferMadeFor(payment.id, params);
          }
          if (transferId === undefined && !settled) {
            lookAgainAt.set(operation.id, Date.now() + REFUSED_LOOK_EVERY_MS);
            log(`unfinished transfer on payment ${operation.paymentId}: not found at Stripe yet, and a repeat may still be on its way; looked at again in a while`);
            continue;
          }
          if (transferId === undefined) {
            // The share was never sent. It is simply ready again for a later collection.
            await giveUp("Stripe shows this transfer did not happen.");
          } else {
            const found = transferId;
            await finishOperation(operation.id, payment.id, found, (p, tx) => applyTransferSent(p, params, found, tx));
          }
        }
      } else if (operation.kind === "take_back") {
        // A share being taken back from a host after a lost bank dispute. Found out by its own code, which also puts
        // its row back when it did not happen.
        const { recoverTakeback } = await import("@/lib/disputes/takeback");
        await recoverTakeback(operation, params, canRepeat());
      }
      log(`checked unfinished ${operation.kind} on payment ${operation.paymentId}`);
    } catch (error) {
      // A hold that is let go because its call moved (plans/131, part 2) is never written off as "not done": the call
      // has moved already, and its payment must not stay "held" on a hold that cannot serve the new time. It stays
      // open and is tried again, whatever Stripe answered.
      if (operation.kind === "release" && (JSON.parse(operation.params) as { moved?: true }).moved) {
        log(`could not let go the hold of moved payment ${operation.paymentId} yet; will retry`, error);
        continue;
      }
      if (isDefiniteRefusal(error)) {
        // Writing down what the "no" means can fail too (the database, say). That must not end this pass: the pending
        // refunds below and the rest of this round's money work still have to run. The action stays as it is and is
        // looked at again.
        try {
          // Stripe gave a clear "no" to the repeated request, so it definitely did not happen.
          const params = JSON.parse(operation.params);
          if (operation.kind === "take_back") {
            // The action and its take-back's row are settled in one step, so the row never stays "being taken".
            const { refuseTakeback } = await import("@/lib/disputes/takeback");
            await refuseTakeback(operation, params, stripeErrorMessage(error));
          } else if (operation.kind === "refund") {
            // (The repeat's own "no" is settled above by Stripe's list; this is any other clear "no".) The refund's
            // line and its action end in one step.
            const why = stripeErrorMessage(error);
            await failOwnedOperation(operation.id, { column: "paymentId", id: paymentId, lock: (tx) => lockPayment(tx, paymentId) }, why, (_payment, tx) => markRefundFailed(params.refundId, tx, why));
          } else if (operation.kind === "transfer") {
            // A "no" here (to this repeat, or to the look at Stripe's list) does not undo an earlier request that went
            // through, and another sender's request may still be on its way. So the one rule of every search holds
            // here too: a transfer that is on Stripe's list is recorded; "not there" lets the share go only when the
            // search began 24 hours after the action was written down. Until then the action stays open. That costs
            // the host only this share's wait: it stays "being sent" and is left out of her next collections until then
            // (she can collect her other earnings meanwhile: no 24 hours between two collections since 28 December 2026).
            const settled = Date.now() - operation.createdAt.getTime() >= SETTLED_AFTER_MS;
            const made = await transferMadeFor(paymentId, params).catch(() => null);
            if (made === null) {
              lookAgainAt.set(operation.id, Date.now() + REFUSED_LOOK_EVERY_MS);
              log(`unfinished transfer on payment ${paymentId} was refused by Stripe, and Stripe's list could not be read; looked at again in a while`);
              continue;
            }
            if (made !== undefined) {
              await finishOperation(operation.id, paymentId, made, (p, tx) => applyTransferSent(p, params, made, tx));
              log(`unfinished transfer on payment ${paymentId}: Stripe said "no" to the repeat, and its list shows the transfer was made; recorded`);
              continue;
            }
            if (!settled) {
              lookAgainAt.set(operation.id, Date.now() + REFUSED_LOOK_EVERY_MS);
              log(`unfinished transfer on payment ${paymentId} was refused by Stripe and is not on Stripe's list; it stays open until no request can still be on its way`);
              continue;
            }
            await failOperation(operation.id, paymentId, stripeErrorMessage(error));
          } else await failOperation(operation.id, paymentId, stripeErrorMessage(error));
          // A refused charge usually means the hold is gone. Record the hold's real state.
          if (operation.kind === "capture") await syncHold(paymentId, now).catch(() => undefined);
          log(`unfinished ${operation.kind} on payment ${paymentId} was refused by Stripe`);
        } catch (settleError) {
          log(`could not write down what Stripe's "no" to unfinished ${operation.kind} on payment ${paymentId} means; will retry`, settleError);
        }
      } else {
        log(`could not check unfinished ${operation.kind} on payment ${operation.paymentId}; will retry`, error);
      }
    }
  }

  // Refunds Stripe accepted but had not finished.
  const pendingRefunds = await db
    .select()
    .from(schema.refunds)
    .where(and(eq(schema.refunds.status, "in_progress"), isNotNull(schema.refunds.stripeRefundId), only ? inArray(schema.refunds.id, only.refundIds ?? []) : undefined));
  for (const refund of pendingRefunds) {
    try {
      const latest = await stripe().refunds.retrieve(refund.stripeRefundId!);
      if (latest.status === "succeeded") {
        await db.transaction(async (tx) => {
          const payment = await lockPayment(tx, refund.paymentId);
          await applyRefundDone(payment, refund.id, latest.id, tx);
        });
      } else if (latest.status === "failed" || latest.status === "canceled") {
        // With the payment held, by what the refund's line says at that moment (it may have been confirmed
        // meanwhile by another look that read "paid" a moment earlier: then it is undone, not left as paid).
        const { refundFailedAtStripe } = await import("@/lib/disputes/takeback");
        await refundFailedAtStripe(refund.id, latest.failure_reason ?? `Stripe says: ${latest.status}`, now);
      }
    } catch (error) {
      log(`could not check refund ${refund.id}; will retry`, error);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Handle saved Stripe messages that could not be handled when they arrived
// ---------------------------------------------------------------------------

export async function retrySavedStripeEvents(now: Date): Promise<void> {
  const waiting = await db
    .select()
    .from(schema.stripeEvents)
    .where(and(isNull(schema.stripeEvents.processedAt), lte(schema.stripeEvents.receivedAt, new Date(now.getTime() - RECONCILE_AFTER_MS))))
    .orderBy(schema.stripeEvents.receivedAt)
    .limit(50);
  for (const saved of waiting) {
    try {
      await handleStripeEvent(JSON.parse(saved.payload));
      // Its text goes in the same write that marks it handled (plans/45-phone-apps/19c): its number and kind stay, so a repeat is still recognised.
      await db.update(schema.stripeEvents).set({ processedAt: new Date(), payload: "" }).where(eq(schema.stripeEvents.id, saved.id));
    } catch (error) {
      log(`could not handle saved Stripe message ${saved.id}; will retry`, error);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Finish the money side of cancelled calls
// ---------------------------------------------------------------------------

export async function settleCancelledCalls(now: Date = new Date()): Promise<void> {
  const open = await db
    .select({ payment: schema.payments, call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(and(inArray(schema.payments.status, ["awaiting_payment", "held"]), isNotNull(schema.calls.cancelledAt)));
  for (const { payment, call } of open) {
    try {
      if (payment.kind === "member_call") {
        // Money set aside in a membership: nothing to ask Stripe. It was settled when the call was cancelled,
        // unless its month was frozen by a dispute then; a frozen month is passed over here too.
        await settleCancelledMemberCall(call.id, now);
        continue;
      }
      const current = await afterCheckingRefusedCharge(payment, now);
      // Stripe refused the late-cancellation charge a short while ago: wait before trying again.
      if (current.status === "held" && call.cancelledLate && (await refusedRecently(payment.id, "capture", now))) continue;
      await settleCancelledCall(call, current);
      log(`settled cancelled call ${call.id}`);
    } catch (error) {
      log(`could not settle cancelled call ${call.id}; will retry`, error);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Charge finished calls, or queue them for review
// ---------------------------------------------------------------------------

export async function settleFinishedCalls(now: Date, /** For the check scripts: only this call's payments. */ onlyCallId?: string): Promise<void> {
  const due = await db
    .select({ payment: schema.payments, call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.callExtensions, eq(schema.callExtensions.id, schema.payments.extensionId))
    .where(
      and(
        inArray(schema.payments.status, ["awaiting_payment", "held"]),
        lte(schema.calls.endsAt, now),
        isNull(schema.calls.cancelledAt),
        // The call's own payment, and the payment of each request for more time the host accepted.
        // A request that was not accepted is never settled here: its hold is only ever let go
        // (see closeFinishedExtensions in src/lib/extend/extend.ts).
        or(isNull(schema.payments.extensionId), eq(schema.callExtensions.status, "accepted")),
        // Not a payment the customer owes after the bank's no (plans/85-call-now-pay-after.md): it is paid by hand,
        // and there is nothing for the helper to do with it until it is held.
        or(isNull(schema.payments.unpaidAt), eq(schema.payments.status, "held")),
        // Nor the unpaid payment of a booked call (plans/101-booking-on-short-notice.md, rule 3): its time to pay by
        // can be the call's own start, and the booking work cancels such a call as unpaid and tells both people
        // (`cancelUnpaidAtCutoff`, src/lib/booking/jobs.ts). Closed here first (the helper stood still, and a card
        // try was still being asked about when that job looked), the call would stay "accepted" with nobody told.
        // (A call ended with "End call now" is never cancelled: its unpaid payment is closed here, as before.)
        or(
          ne(schema.payments.status, "awaiting_payment"),
          isNotNull(schema.payments.extensionId),
          isNotNull(schema.calls.safetyEndedAt),
          sql`not exists (select 1 from ${schema.bookings} booked where booked.call_id = ${schema.calls.id} and booked.stage = 'accepted' and booked.source = 'customer' and booked.pay_by is not null)`,
        ),
        onlyCallId ? eq(schema.calls.id, onlyCallId) : undefined,
      ),
    );

  // Calls with an ordinary charge on hold. Their money is taken per call, at the moment the timing rule gives.
  const ordinary = new Set<string>();
  for (const { payment, call } of due) {
    try {
      if ((await settleOne(payment, call, now)) === "ordinary") ordinary.add(call.id);
    } catch (error) {
      log(`could not settle payment ${payment.id}; will retry`, error);
    }
  }
  for (const callId of ordinary) {
    try {
      await settleOrdinaryCharges(callId, now);
    } catch (error) {
      log(`could not take the money for call ${callId}; will retry`, error);
    }
  }
}

/** Gives back "ordinary" for a payment on hold whose record is final and gives an amount: its money is taken by the timing rule, not here. */
async function settleOne(found: Payment, call: Call, now: Date): Promise<"ordinary" | void> {
  // Money set aside in a membership has no hold at Stripe: its own rules, with the month's locks.
  if (found.kind === "member_call") return settleMemberOne(found, call, now);
  // If Stripe made a charge we had written off, it is recorded here and there is nothing left to settle.
  const payment = await afterCheckingRefusedCharge(found, now);
  if (payment.status !== "awaiting_payment" && payment.status !== "held") return;

  // A call that is paid for afterwards (plans/85-call-now-pay-after.md): a payment of it that is not held is not
  // "unpaid" at the call's end. The bank is asked now, or was asked and said no (pay-after.ts).
  if (payment.status === "awaiting_payment" && payment.payAfter) return settleUnheldPayAfter(payment, call, now);

  if (payment.status === "awaiting_payment") {
    // The customer may have paid in the last moments: ask Stripe before closing. (A card still being confirmed at
    // the bank is not "unpaid": that throws here, and this payment is looked at again on the next round.)
    const synced = await syncHold(payment.id, now, { closing: true });
    if (synced.status !== "awaiting_payment") return;
    // "Unpaid" was Stripe's answer a moment ago. The payment is closed only if, under its lock, it is still
    // waiting on the card step that was asked about: a hold recorded since then is not let go here (on a call
    // stopped for safety it belongs to the review), and is looked at again on the next round.
    try {
      await releasePayment({ paymentId: payment.id, note: "The call ended without a payment.", unpaidWith: synced.stripePaymentIntentId ?? null });
    } catch (error) {
      if (error instanceof NoLongerUnpaidError) return;
      throw error;
    }
    log(`closed unpaid payment ${payment.id}`);
    return;
  }

  // A hold that has run out can no longer be charged. Close it, so the payment is never left hanging.
  if (payment.holdExpiresAt && payment.holdExpiresAt <= now) {
    await releasePayment({ paymentId: payment.id, note: "The hold ran out before a charge could be made." });
    log(`released payment ${payment.id}: the hold ran out`);
    return;
  }

  const deadline = decisionDeadline({ callEndsAt: call.endsAt, holdExpiresAt: payment.holdExpiresAt ?? call.endsAt });

  if (payment.needsReview) {
    if (now >= deadline) {
      await releasePayment({ paymentId: payment.id, note: "No decision was made in time, so the hold was released." });
      log(`released undecided payment ${payment.id}`);
    }
    return;
  }

  // What the record gives for the stretch of the call this payment pays for, by the one rule every step asks (owed.ts).
  const owed = await owedFor(call, payment, now);
  // Charge only once the room is confirmed closed and late messages have had time to arrive.
  if (owed.is === "not_final") {
    if (now >= deadline) {
      await releasePayment({ paymentId: payment.id, note: "The call's record was not final in time, so the hold was released." });
      log(`released payment ${payment.id}: record not final in time`);
    }
    return;
  }

  if (owed.is === "amount") {
    if (owed.cents === 0) {
      // Nothing to wait for: nobody is asked about a charge that is nothing.
      await releasePayment({ paymentId: payment.id, note: "Nothing was owed for this call." });
      log(`released payment ${payment.id}: nothing owed`);
      return;
    }
    return "ordinary";
  }

  // The record is incomplete or contradicts itself: never charge on a guess.
  await db.transaction(async (tx) => {
    const locked = await lockPayment(tx, payment.id);
    if (locked.status !== "held" || locked.needsReview) return;
    // If a charge is already on its way, leave it alone. Step 5 will flag the changed record.
    const [inFlight] = await tx
      .select({ id: schema.moneyOperations.id })
      .from(schema.moneyOperations)
      .where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.status, "started")));
    if (inFlight) return;
    await tx
      .update(schema.payments)
      .set({ needsReview: true, reviewReason: owed.reason, updatedAt: new Date() })
      .where(eq(schema.payments.id, payment.id));
  });
  log(`payment ${payment.id} needs review`);
}

// ---------------------------------------------------------------------------
// 5. Flag calls whose record changed after they were charged
// ---------------------------------------------------------------------------

export async function flagChangedRecords(now: Date): Promise<void> {
  // Only calls with a message newer than the ones the charge was based on can have changed.
  const candidates = await db
    .select({ payment: schema.payments, call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .where(
      and(
        eq(schema.payments.status, "charged"),
        // Both kinds of charge that were worked out from the record: by the time that counted, and that plus the
        // rest of the booking after the customer ended the call (plans/51).
        inArray(schema.payments.chargeReason, ["attendance", "customer_ended"]),
        eq(schema.payments.flaggedAfterCharge, false),
        isNotNull(schema.payments.pricedThroughEventId),
        sql`exists (select 1 from ${schema.attendanceEvents} e where e.call_id = ${schema.calls.id} and e.id > ${schema.payments.pricedThroughEventId})`,
      ),
    );

  for (const { payment, call } of candidates) {
    // One record that cannot be checked must not stop the others.
    try {
      const attendance = await loadAttendance(call, now, { from: payment.coversFrom, until: payment.coversUntil });
      const totals = attendance.result.totals;
      const changed = attendance.result.status !== "complete" || !totals || countedSeconds(call, totals) !== countedSeconds(call, { hostSeconds: payment.frozenHostSeconds ?? -1, togetherSeconds: payment.frozenTogetherSeconds ?? -1 });
      if (changed) {
        await db
          .update(schema.payments)
          .set({ flaggedAfterCharge: true, reviewReason: "The call's record changed after it was charged. The charge was not changed.", updatedAt: new Date() })
          .where(eq(schema.payments.id, payment.id));
        log(`payment ${payment.id} flagged: record changed after the charge`);
      } else {
        // New messages, same totals: move the marker forward so they are not looked at again.
        await db
          .update(schema.payments)
          .set({ pricedThroughEventId: attendance.events.reduce((max, e) => Math.max(max, e.id), 0) })
          .where(eq(schema.payments.id, payment.id));
      }
    } catch (error) {
      log(`could not check the record of charged payment ${payment.id}; will retry`, error);
    }
  }
}

/** Everything the helper does for payments in one pass, in a safe order. */
export async function runPaymentJobs(now: Date): Promise<void> {
  await reconcileOperations(now);
  await retrySavedStripeEvents(now);
  await settleCancelledCalls(now);
  await settleFinishedCalls(now);
  await flagChangedRecords(now);
  // What arrived in a host's own Stripe account for a payment taken in the host's name (plans/78, piece 2c).
  await noteHostSides(now, log);
  await settleHostSidesAfterRefunds(log);
  // What became of each payment to a host's bank from the host's own Stripe account (plans/78, piece 3c): one that
  // the bank sent back is written down, the host is told, and it is paid again.
  await lookAtOwnPayouts(now);
}
