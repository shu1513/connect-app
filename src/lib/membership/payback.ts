/**
 * Paying money back to the member's card (plans/20, "owed once, tried as often as needed").
 *
 * A pay-back is two things, kept apart:
 *   - the line that says it is OWED. Written once, under the name of the one event that owes it
 *     (`owePayBack`, in months.ts), in the same step that moves the money to "to be paid back";
 *   - the TRIES to send it. Each is a money action of the month, named
 *     "monthrefund:<line>:<attempt>", and Stripe is told the line and the attempt.
 * An outcome is applied only to the try it belongs to, so a late answer about an older try can
 * neither undo a newer one nor reopen a pay-back that is done.
 *
 * The tries end for good when Stripe took one and then says it failed at the member's bank, or refuses
 * it because an earlier refund of the charge failed: Stripe takes no other refund of that charge. The
 * line then stays owed, is marked `stoppedAt`, and the founders pay it by hand (`stopForGood`).
 *
 * A try whose answer never arrived is followed up as a call's refund and a contribution's refund
 * are (recover.ts; plans/20, "The pay-back's follow-up, hardened"), so that a pay-back is never
 * paid to the member twice.
 */
import { and, eq, inArray, isNull, like, lte, notInArray, or, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { db, schema } from "@/db";
import type { MembershipRefund } from "@/db/schema";
import { REFUND_SEND_TIMEOUT_MS, REFUND_SEND_WITHIN_MS } from "@/lib/payments/actions";
import { lockPayment, MoneyError, NotSentError, OutcomeUnknownError, RETRY_AFTER_REFUSAL_MS, runOwnedOperation, type OwnedPlan, type Tx } from "@/lib/payments/operations";
import { earlierTryAtStripe, failedForGood, refundOnStripesList } from "@/lib/payments/refund-tries";
import { stripe } from "@/lib/payments/stripe";
import { queuePayBackEmail } from "./emails";
import { lockForMonth, monthOwner, type LockedMonth } from "./locks";
import { finishIfSettled, noteTakenFromHost, ownPaymentOf, payBackClosedByHand, payBackDone, payBackUndone } from "./months";
import { isFrozen } from "./rules";

// Owing a pay-back once under a source key (the rulebook's "How the parts connect" hands it over from this file).
export { owePayBack } from "./months";

const lines = schema.membershipRefunds;

/**
 * `sendByMs`: the last moment the one who wrote the try down may first send it to Stripe (see payBackTry). A try written down before 28 November 2026 has none.
 * `fromHostsAccount`: the month was charged in the host's own name and its money is still in the host's own Stripe
 * account, so Stripe is told to take this pay-back out of that account (plans/78, piece 5b). Said by one try of a
 * line that Stripe accepts, and never again (see `noteTakenFromHost`).
 */
export type PayBackParams = { intentId: string; amountCents: number; monthId: string; refundId: string; attempt: number; sendByMs?: number; fromHostsAccount?: true };
/** `tookFromHost`: Stripe has a refund for this line that took its money out of the host's own Stripe account. */
/** `why`: what Stripe says about a try that failed, where it said anything (a refund's failure reason, or the words of its "no"). */
export type PayBackOutcome = { refundId: string; attempt: number; stripeRefundId: string | null; status: "done" | "on_its_way" | "failed"; tookFromHost?: boolean; why?: string | null };

/**
 * Whether a refund Stripe has took its money out of the host's own Stripe account: Stripe's own word on the refund,
 * or the try that made it said so. (A try only says so while its line is unmarked, and then every earlier try of
 * the line said so too: so it also holds for a refund of an earlier try that is found in this try's place.)
 */
export const tookFromHost = (refund: { transfer_reversal?: unknown }, params?: Pick<PayBackParams, "fromHostsAccount">): boolean => Boolean(refund.transfer_reversal) || params?.fromHostsAccount === true;

/** What Stripe's word for a refund means here. */
export function outcomeStatus(status: string | null): PayBackOutcome["status"] {
  if (status === "succeeded") return "done";
  if (status === "failed" || status === "canceled") return "failed";
  return "on_its_way"; // "pending", or waiting for something at Stripe
}

/**
 * Before a try after the first asks for the host's account: a refund of an EARLIER try of this line that already
 * took its money out of the host's account, whatever became of it. `earlierTryAtStripe` passes over a refund that
 * failed at the member's bank, rightly for the member, who got nothing. But Stripe took the host's money back for
 * it all the same, and a try that had been recorded as "not made" never wrote that down. Such a try is not sent:
 * the taking is written down, and the pay-back stays owed. (Since 15 December 2026 it is then also stopped for
 * good, like every pay-back whose refund failed at the bank: `stopForGood`.)
 */
export async function earlierTakingAtStripe(params: PayBackParams): Promise<Stripe.Refund | undefined> {
  if (!params.fromHostsAccount || params.attempt <= 1) return undefined;
  return refundOnStripesList(params.intentId, (refund) => {
    const attempt = Number(refund.metadata?.attempt);
    return refund.metadata?.refundId === params.refundId && Number.isInteger(attempt) && attempt < params.attempt && Boolean(refund.transfer_reversal);
  });
}

/**
 * Stripe says that a pay-back it had confirmed failed after all (plans/50-part-2-member-time-owed-back.md). With the
 * month locked, and once: it is owed again. It is not sent again: Stripe takes no other refund of a charge after one
 * failed, so it is stopped for good and the founders pay it by hand (`stopForGood`). Not when Stripe says it failed
 * because of a bank dispute: then the dispute decides who gets the money, so the line is owed again and not stopped,
 * and nobody is told to pay by hand (the same rule as for a try that fails at once: `failedForGood`). Until it is
 * really paid, a host's take-back that rests on it is not taken (disputes/takeback.ts, refundStands).
 */
export async function payBackFailedLate(refundId: string, stripeRefundId: string, reason: string, now: Date = new Date()): Promise<boolean> {
  const [seen] = await db.select({ monthId: lines.monthId }).from(lines).where(eq(lines.id, refundId));
  if (!seen) return false;
  return db.transaction(async (tx) => {
    await lockForMonth(tx, seen.monthId);
    if (!(await payBackUndone(tx, refundId, stripeRefundId, reason, now))) return false;
    const forGood = failedForGood({ stripeRefundId, why: reason });
    if (forGood) {
      const [line] = await tx.select().from(lines).where(eq(lines.id, refundId));
      await stopForGood(tx, line, forGood, reason, now);
    }
    return true;
  });
}

/**
 * The tries of a pay-back end for good, with the month locked: the line is marked, the member goes onto the founder's
 * list "Owed by hand", and the founders are told, once (the mark is only ever set here, on a line that has none).
 * The month keeps the money as "to be paid back": it still is. (That file is fetched at this moment, as it fetches
 * this one itself, so that the two never import one another in a circle.)
 */
async function stopForGood(tx: Tx, line: Pick<MembershipRefund, "id" | "monthId" | "amountCents">, how: "failed" | "refused", reason: string, now: Date): Promise<void> {
  const marked = await tx.update(lines).set({ stoppedAt: now }).where(and(eq(lines.id, line.id), isNull(lines.stoppedAt))).returning({ id: lines.id });
  if (marked.length === 0) return;
  const { tellFoundersRefundStopped } = await import("@/lib/disputes/takeback");
  // (The pay-back's money is its month's: plans/182, part 10.)
  const [month] = await tx.select({ currency: schema.membershipMonths.currency }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, line.monthId));
  await tellFoundersRefundStopped(tx, { owner: { kind: "month", id: line.monthId }, lineId: line.id, amountCents: line.amountCents, currency: month?.currency ?? "usd", how, reason });
}

/** A refusal the founder reads when a stopped pay-back cannot be closed by hand right now. Nothing was changed. */
export class ByHandError extends Error {}

/**
 * The founder closes a stopped pay-back by hand (plans/127-paid-by-hand.md), in the caller's database step: Connect
 * paid the member another way ("paid"), or nothing is owed after all ("not_owed"). With the month locked, and once:
 * the line is done, the money is "paid back", the member is told of a payment, and a month with nothing else open
 * is finished. So everything that waited for this pay-back can go on: a host's take-back that rests on it, the
 * collecting of a month charged in the host's own name, the deleting of the member's account.
 *
 * Returns "booked" when the month's books were changed. "left" when they are left alone: the line is not an owed,
 * stopped one any more, or the month's payment was lost to a bank dispute (that month is over for good and nothing
 * moves its money, so the founder's line is closed with the note and no more; should the bank decide the other way
 * later, that line is opened again: membership/ending.ts, recordMonthDispute). Refuses, with a sentence for the founder:
 *   - while the month's charge is disputed at the member's bank, or a message from Stripe about a bank dispute is
 *     still waiting to be handled (it may be about this very charge): the dispute decides who gets this money;
 *   - in a month charged in the host's own name, a pay-back that Stripe refused outright: nothing was taken out of
 *     the host's own Stripe account for it, so its money is still with the host and the month's own payment does
 *     not know of it. Finishing the month would let the host collect that money too. Taking it out of the host's
 *     account is a step this app does not have (the plan, "Not built").
 */
export async function closeStoppedByHand(tx: Tx, lineId: string, input: { how: "paid" | "not_owed"; note: string; now: Date }): Promise<"booked" | "left"> {
  const [seen] = await tx.select({ monthId: lines.monthId }).from(lines).where(eq(lines.id, lineId));
  if (!seen) return "left";
  const locked = await lockForMonth(tx, seen.monthId);
  const [line] = await tx.select().from(lines).where(eq(lines.id, lineId)).for("update");
  if (!line || line.status !== "owed" || !line.stoppedAt) return "left";
  const { month } = locked;
  if (month.dispute === "open") throw new ByHandError("This month's payment is disputed at the member's bank right now, and the bank decides who gets this money. Nothing was changed. Close this line once the dispute is over.");
  if (month.dispute === "lost") return "left";
  // (As before a collection: payments/collect.ts, disputeMessageWaiting. The helper handles such a message within minutes.)
  const [waiting] = await tx.select({ id: schema.stripeEvents.id }).from(schema.stripeEvents).where(and(isNull(schema.stripeEvents.processedAt), like(schema.stripeEvents.type, "charge.dispute.%"))).limit(1);
  if (waiting) throw new ByHandError("A message from Stripe about a bank dispute is being handled right now, and it may be about this payment. Nothing was changed. Please try again in a few minutes.");
  if (month.sellerCountry !== null && !line.hostSideTaken) {
    const own = await ownPaymentOf(tx, month.id);
    if (own && own.transferStatus !== "sent") throw new ByHandError("This month was paid in the host's own name, and Stripe refused this refund before it took anything out of the host's own Stripe account: the money for it is still with the host. The app cannot close this one in the membership's books yet. Nothing was changed.");
  }
  if (!(await payBackClosedByHand(tx, line, input.how, input.note, input.now))) return "left";
  if (input.how === "paid") await queuePayBackEmail(tx, locked.membership, line, "by_hand", month.currency);
  const [fresh] = await tx.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, line.monthId));
  await finishIfSettled(tx, fresh, input.now);
  return "booked";
}

/**
 * The request of one try. Recovery sends exactly the same one again under the same label. (`how` is only how long
 * the request may take and whether the library may try a broken connection again: nothing of what is asked.)
 */
export function refundAtStripe(params: PayBackParams, label: string, how: { maxNetworkRetries?: number; timeout?: number } = {}): Promise<Stripe.Refund> {
  return stripe().refunds.create(
    { payment_intent: params.intentId, amount: params.amountCents, ...(params.fromHostsAccount ? { reverse_transfer: true } : {}), metadata: { monthId: params.monthId, refundId: params.refundId, attempt: String(params.attempt) } },
    { idempotencyKey: label, ...how },
  );
}

/**
 * Records what became of one try, whoever learned it, with the month locked. Does nothing unless
 * the line's attempt is the outcome's and the line is not done.
 */
export async function applyPayBackOutcome(tx: Tx, locked: LockedMonth, outcome: PayBackOutcome, now: Date): Promise<void> {
  const [line] = await tx.select().from(lines).where(eq(lines.id, outcome.refundId)).for("update");
  if (!line || line.monthId !== locked.month.id) return;
  // What Stripe took out of the host's own account is written down first, and whatever else this answer changes:
  // it happened, also when the answer is about an older try or the pay-back itself has failed.
  if (outcome.stripeRefundId && outcome.tookFromHost) await noteTakenFromHost(tx, line, now);
  if (line.attempt !== outcome.attempt || line.status === "done") return;
  if (outcome.status === "done" && outcome.stripeRefundId) {
    if (!(await payBackDone(tx, line, outcome.stripeRefundId, now))) return;
    await queuePayBackEmail(tx, locked.membership, line, "card", locked.month.currency);
    const [month] = await tx.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, line.monthId));
    await finishIfSettled(tx, month, now);
  } else if (outcome.status === "on_its_way" && outcome.stripeRefundId) {
    await tx.update(lines).set({ status: "at_stripe", stripeRefundId: outcome.stripeRefundId }).where(eq(lines.id, line.id));
  } else {
    // Failed or cancelled at Stripe, or refused: owed again, and the next try is a new one.
    // (The hour before that next try is counted from the moment this is written, not from the start of a helper's
    // round that may have begun long before: `now` only counts where it lies ahead, as a check script's does.)
    await tx.update(lines).set({ status: "owed", stripeRefundId: null, attempt: line.attempt + 1, lastFailedAt: new Date(Math.max(now.getTime(), Date.now())) }).where(eq(lines.id, line.id));
    // Unless there will be no next try: Stripe had taken this one and then says that it failed, or refuses it
    // because an earlier refund of the charge failed.
    const forGood = outcome.status === "failed" ? failedForGood(outcome) : null;
    if (forGood) await stopForGood(tx, line, forGood, outcome.why ?? "Stripe gave no reason.", now);
  }
}

/**
 * The steps of one try to send a pay-back that is owed, as a money action: written down, asked of Stripe, recorded.
 * (Exported so that a check can stop between the steps, as a helper that dies does.)
 *
 * The one who writes the try down sends it at once, and keeps the same times a call's refund keeps
 * (payments/actions.ts, refundPlan): the request is begun no later than REFUND_SEND_WITHIN_MS after the try was
 * written down, counted on the database's clock from the moment the helper counts from, with the clock read as the
 * very last thing before the request leaves. Each sending is given up after REFUND_SEND_TIMEOUT_MS; the Stripe
 * library sends a request once more by itself when the connection was closed under it, so two are allowed for. All
 * of it together (30 + 10 + 10 seconds) is shorter than the time before the helper first looks at an unanswered
 * try. So when the helper looks, this request has either reached Stripe or will never be sent, and a clear "no" to
 * the helper's own repeat, with nothing on Stripe's complete list of the charge's refunds, means that this try did
 * not happen (recover.ts). A writer that is too late sends nothing and leaves the try to the helper, which sends it
 * under the same label.
 *
 * A try after the first is only sent when Stripe's list shows no refund of an earlier try (earlierTryAtStripe).
 */
export function payBackTry(line: Pick<MembershipRefund, "id" | "monthId" | "attempt">, now: Date): OwnedPlan<LockedMonth, PayBackParams, { status: string | null; tookFromHost?: boolean; why?: string | null }> {
  const outcome = (params: PayBackParams, stripeRefundId: string | null, status: PayBackOutcome["status"], took = false, why: string | null = null): PayBackOutcome => ({ refundId: params.refundId, attempt: params.attempt, stripeRefundId, status, tookFromHost: took, why });
  return {
    owner: monthOwner(line.monthId),
    kind: "refund",
    labelBase: `monthrefund:${line.id}:${line.attempt}`,
    prepare: async ({ month }, tx) => {
      const [fresh] = await tx.select().from(lines).where(eq(lines.id, line.id)).for("update");
      if (!fresh || fresh.status !== "owed" || fresh.attempt !== line.attempt) throw new MoneyError("This pay-back is not waiting to be sent.");
      if (fresh.stoppedAt) throw new MoneyError("This pay-back is not sent again: Stripe takes no other refund of its charge. It is paid by hand.");
      // Checked here, under the lock, so two helpers at once cannot send a second try right after the first failed.
      if (fresh.lastFailedAt && fresh.lastFailedAt.getTime() > now.getTime() - RETRY_AFTER_REFUSAL_MS) throw new MoneyError("The last try failed less than an hour ago.");
      // A dispute stops new steps. A try that was written down before it is still followed to its answer.
      if (isFrozen(month)) throw new MoneyError("This month's charge is disputed at the member's bank, so nothing is paid back from it now.");
      if (!month.stripePaymentIntentId) throw new MoneyError("This month has no payment to pay back from.");
      // The database's time for this step: the very moment the action's own line will carry as "written down at".
      const [{ writtenAt }] = await tx.select({ writtenAt: sql<string>`(extract(epoch from now()) * 1000)::bigint` }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, month.id));
      // A month charged in the host's own name: its money is in the host's own Stripe account, and comes out of it.
      // Not a second time for the same line, and not once the host has collected the month (then Connect pays).
      // (With that payment held: a collection of it holds the month and the payment too, so the two never meet. While
      // a collection of it is under way, nothing is sent: who pays is only known once the collection has its answer.)
      const ownSeen = month.sellerCountry !== null ? await ownPaymentOf(tx, month.id) : undefined;
      const own = ownSeen ? await lockPayment(tx, ownSeen.id) : null;
      if (own) {
        const [collecting] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, own.id), eq(schema.moneyOperations.status, "started"))).limit(1);
        if (collecting) throw new MoneyError("This month's earnings are being collected right now, so nothing is paid back from it at the moment.");
      }
      const fromHostsAccount = month.sellerCountry !== null && !fresh.hostSideTaken && own?.transferStatus !== "sent";
      return { intentId: month.stripePaymentIntentId, amountCents: fresh.amountCents, monthId: month.id, refundId: fresh.id, attempt: fresh.attempt, sendByMs: Number(writtenAt) + REFUND_SEND_WITHIN_MS, ...(fromHostsAccount ? { fromHostsAccount: true as const } : {}) };
    },
    execute: async (params, label) => {
      const earlier = await earlierTryAtStripe(params);
      if (earlier) {
        console.error(`[membership] pay-back ${params.refundId}: try ${params.attempt} was not sent, because Stripe already has refund ${earlier.id} of an earlier try, which had been recorded as not made. That one is booked instead.`);
        return { stripeId: earlier.id, result: { status: earlier.status, tookFromHost: tookFromHost(earlier, params) } };
      }
      const taken = await earlierTakingAtStripe(params);
      if (taken) {
        console.error(`[membership] pay-back ${params.refundId}: try ${params.attempt} was not sent, because refund ${taken.id} of an earlier try already took this money out of the host's own Stripe account and then failed. That is written down, and the next try pays without asking for the host's account.`);
        return { stripeId: taken.id, result: { status: "failed", tookFromHost: true, why: taken.failure_reason ?? null } };
      }
      if (params.sendByMs !== undefined && Date.now() > params.sendByMs) throw new NotSentError("The pay-back was not sent to Stripe in time, so this one did not send it.");
      // With a limit of time, and no later repeats: it never goes out again after the helper has begun to look.
      const refund = await refundAtStripe(params, label, { maxNetworkRetries: 0, timeout: REFUND_SEND_TIMEOUT_MS });
      return { stripeId: refund.id, result: { status: refund.status, tookFromHost: tookFromHost(refund, params), why: refund.failure_reason ?? null } };
    },
    apply: (locked, params, result, tx) => applyPayBackOutcome(tx, locked, outcome(params, result.stripeId, outcomeStatus(result.result.status), result.result.tookFromHost === true, result.result.why ?? (result.result.status === "canceled" ? "Stripe says: canceled" : null)), now),
    // (Stripe's clear "no" to the first request, or "not sent at all" while the helper cannot have sent it either.)
    onRefused: (locked, params, message, tx) => applyPayBackOutcome(tx, locked, outcome(params, null, "failed", false, message), now),
  };
}

/** One try to send a pay-back that is owed. Does nothing unless the line is owed and nothing is in flight on its month. */
export async function sendPayBack(refundId: string, now: Date = new Date()): Promise<void> {
  const [line] = await db.select().from(lines).where(eq(lines.id, refundId));
  if (!line || line.status !== "owed") return;
  try {
    await runOwnedOperation(payBackTry(line, now));
  } catch (error) {
    if (error instanceof MoneyError || error instanceof OutcomeUnknownError) console.log(`[membership] pay-back ${refundId}: ${error.message}`);
    else throw error;
  }
}

/** A pay-back Stripe accepted but had not finished: asked about by its own id. */
async function askAboutPayBack(line: MembershipRefund, now: Date): Promise<void> {
  if (!line.stripeRefundId) return;
  const refund = await stripe().refunds.retrieve(line.stripeRefundId);
  // For the try the line was on when it was read here: if the line has moved on since, this answer changes nothing.
  // (Not the try the refund itself names: a refund of an earlier try that was found and booked later is asked
  // about here too, see earlierTryAtStripe.)
  await db.transaction(async (tx) => {
    const locked = await lockForMonth(tx, line.monthId);
    await applyPayBackOutcome(tx, locked, { refundId: line.id, attempt: line.attempt, stripeRefundId: refund.id, status: outcomeStatus(refund.status), tookFromHost: tookFromHost(refund), why: refund.failure_reason ?? `Stripe says: ${refund.status}` }, now);
  });
}

/**
 * The helper's part: ask about pay-backs that are on their way, and start a try for every line
 * that is owed: at once the first time, and an hour after a failure. Never while the month's
 * charge is disputed.
 */
export async function runPayBacks(now: Date): Promise<void> {
  // In no fixed order, so that many pay-backs waiting at Stripe can never keep a later one from being asked about.
  const onTheirWay = await db.select().from(lines).where(eq(lines.status, "at_stripe")).orderBy(sql`random()`).limit(50);
  for (const line of onTheirWay) {
    await askAboutPayBack(line, now).catch((error) => console.error(`[membership] could not ask about pay-back ${line.id}; will retry`, error));
  }
  const owed = await db
    .select({ id: lines.id })
    .from(lines)
    .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, lines.monthId))
    .where(
      and(
        eq(lines.status, "owed"),
        // (Not one whose tries ended for good: that one is paid by hand.)
        isNull(lines.stoppedAt),
        or(isNull(lines.lastFailedAt), lte(lines.lastFailedAt, new Date(now.getTime() - RETRY_AFTER_REFUSAL_MS))),
        notInArray(schema.membershipMonths.dispute, ["open", "lost"]),
        inArray(schema.membershipMonths.status, ["running", "closed"]),
        // A month with an action under way cannot start a pay-back now (sendPayBack is refused under the lock), so
        // its lines never fill the batch and keep a pay-back of another month waiting. A try can stay unanswered
        // for up to a day (recover.ts).
        sql`not exists (select 1 from ${schema.moneyOperations} where ${schema.moneyOperations.monthId} = ${schema.membershipMonths.id} and ${schema.moneyOperations.status} = 'started')`,
      ),
    )
    .orderBy(lines.createdAt)
    .limit(50);
  for (const line of owed) {
    await sendPayBack(line.id, now).catch((error) => console.error(`[membership] could not send pay-back ${line.id}; will retry`, error));
  }
}
