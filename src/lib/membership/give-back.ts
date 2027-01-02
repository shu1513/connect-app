/**
 * Giving time back after a member call's money was used: where the host's refund form and the
 * founder's go for a `member_call` payment (a card payment goes to `refundPayment`).
 *
 * Nothing is refunded at Stripe by this step. In one database step, with the month locked: used
 * becomes free again, or, when the member can no longer book from that month, owed back to their
 * card (which `payback.ts` then sends); the payment's refunded amount grows and its fee and
 * host's share shrink in proportion; and a line is added to `refunds` that is done at once, so an
 * open refund request counts as answered.
 *
 * The form's own id is the id of that line and part of the pay-back's key, so the same press
 * twice gives back once, and two different amounts are two.
 *
 * After the host has collected her share of the call (plans/50-part-2-member-time-owed-back.md):
 * only the founder, from the founder's refund page (`afterCollection`), with a reason. The money
 * then always goes back to the member's card, never into the membership again: time that was
 * free again could be booked a second time, and the month's one charge cannot carry the host's
 * share of it twice. The line carries what her share was before and after, and the helper
 * writes her take-back from it, as for a call paid by card (disputes/takeback.ts).
 *
 * A month charged in the host's own name (plans/78-six-more-host-countries/05-memberships.md,
 * piece 5d) is ONE earning, the month's own payment, and the call's payment carries no money.
 * "Has the host collected?" is then asked of the month's payment. After she has, the line on
 * the call says what the MONTH's share was before and after, the month's payment counts as
 * refunded by that much more, and her take-back is about the month's payment. Connect pays the
 * member alone; nothing moves in the host's Stripe account on that day.
 */
import { supportRefundRefusal } from "@/lib/admin/levels";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentSplit } from "@/lib/payments/actions";
import type { NotSpentTwice } from "@/lib/payments/not-spent-twice";
import { addLedgerEntry, lockPayment, MoneyError, WithBankError } from "@/lib/payments/operations";
import { splitAfterRefunds } from "@/lib/payments/pricing";
import { COLLECTED_WORDS } from "@/lib/payments/rules";
import { queueTimeBackEmail } from "@/lib/refunds/emails";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { lockMonthsOfCall } from "./locks";
import { finishIfSettled, giveUsedBack, ownPaymentOf } from "./months";
import { afterTheWait, isFrozen } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns where the time went: back into the membership ("free"), or to the member's card ("card"). */
export async function giveTimeBack(input: {
  paymentId: string;
  amountCents: number;
  /** Who decided it; null when the app decided it by itself, by a rule (plans/179, part 1). */
  decidedBy: string | null;
  decidedAs: "host" | "admin";
  reason: string | null;
  requestId: string;
  /** The founder's refund page, and nothing else: time may be given back although the host has collected. */
  afterCollection?: boolean;
  /** What that page said when its form was drawn: whether the host had collected. If that has changed, nothing is given back. */
  shownCollected?: boolean;
  /** Set when a support person decides it: this step then keeps their limit (src/lib/admin/levels.ts). */
  bySupport?: boolean;
  /** A host's own giving back, before she was paid: the guard of plans/210, rule 6 (payments/not-spent-twice.ts). */
  notSpentTwice?: NotSpentTwice;
  now?: Date;
}): Promise<"free" | "card"> {
  if (!IS_ID.test(input.requestId)) throw new MoneyError("This refund request is not valid. Reload the page and try again.");
  const asked = input.now ?? new Date();
  const [seen] = await db.select({ callId: schema.payments.callId, memberId: schema.calls.customerId }).from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(eq(schema.payments.id, input.paymentId));
  if (!seen?.callId) throw new MoneyError("Payment not found.");
  const callId = seen.callId;
  const people = [...new Set([input.decidedBy, seen.memberId].filter((id): id is string => Boolean(id)))];

  return db.transaction(async (tx) => {
    // The one order of locks: the people's rows, (her collection row, for a host's own giving back,) the membership
    // and the month, the call, the payment, then refund records.
    // (Whoever decides it is written on the refund's line, and the member is told: both hold that person's row. So
    // the two rows come first here too, as everywhere, the smaller id first. Closing an account holds its row and
    // then the memberships.)
    await tx.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.id, people)).orderBy(schema.user.id).for("share");
    if (input.notSpentTwice) await input.notSpentTwice.hold(tx);
    await lockMonthsOfCall(tx, callId);
    await tx.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.id, callId)).for("update");
    const payment = await lockPayment(tx, input.paymentId);
    // The moment of the step, read once the locks are held: a refund request that was asked while this waited counts as answered by it.
    const now = afterTheWait(asked);
    if (payment.kind !== "member_call" || !payment.monthId) throw new MoneyError("This payment is not part of a membership.");

    // The same press again: it was given back once, and that stands.
    const [again] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, input.requestId));
    if (again) {
      if (again.paymentId !== payment.id) throw new MoneyError("This refund request did not go through. Reload the page to try again.");
      const [owed] = await tx.select({ id: schema.membershipRefunds.id }).from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, `giveback:${again.id}`));
      return owed ? "card" : "free";
    }

    // The same limits a card refund has, in the same order.
    if (payment.status !== "charged" || payment.chargedCents === null || payment.originalHostShareCents === null) throw new MoneyError("Nothing was used for this call.");
    // A month charged in the host's own name is ONE earning, the month's own payment (months.ts, writeOwnPayment):
    // the call's payment carries no money. So "has the host collected?" is asked of the month's payment.
    const ownSeen = await ownPaymentOf(tx, payment.monthId);
    const own = ownSeen ? await lockPayment(tx, ownSeen.id) : null;
    if (own && (own.chargedCents === null || own.originalHostShareCents === null)) throw new MoneyError("Nothing was used for this call.");
    const collected = own ? own.transferStatus === "sent" : payment.transferStatus === "sent";
    // A form that explained another outcome than this press would have gives nothing back.
    if (input.shownCollected !== undefined && input.shownCollected !== collected) throw new MoneyError(collected ? "The host has collected her share of this call since this page was drawn. Nothing was given back. Look at the form again: giving time back now makes her owe her share of it back." : "This page is out of date. Nothing was given back. Look at the form again.");
    // A support person's refund (plans/178-admin-for-a-support-team.md, part 3; src/lib/admin/levels.ts): never after the host has collected, and at most $100 of one payment, counting what was given back of it and what is on its way. Looked at here, with the payment held, so that two presses at once cannot pass it together.
    // (The same number in the payment's own money: 100.00 of it. plans/182, part 10.)
    const supportNo = input.bySupport ? supportRefundRefusal({ role: "support", collected, alreadyRefundedCents: payment.refundedCents, amountCents: input.amountCents, currency: payment.currency }) : null;
    if (supportNo) throw new MoneyError(supportNo);
    if (collected) {
      if (!(input.afterCollection && input.decidedAs === "admin")) throw new MoneyError(COLLECTED_WORDS.member);
      if (!input.reason?.trim()) throw new MoneyError(`Say why ${APP_NAME} gives this time back in the host's place: the host is told the reason.`);
    }
    const [row] = await tx
      .select({ membership: schema.memberships, month: schema.membershipMonths })
      .from(schema.membershipMonths)
      .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .where(eq(schema.membershipMonths.id, payment.monthId));
    if (!row) throw new MoneyError("Month not found.");
    if (isFrozen(row.month)) throw new WithBankError("The member's bank has disputed this month's charge, so nothing of it can be given back now.");
    // A share that was written down for collecting can no longer come back, also while Stripe's answer is awaited.
    const [unfinished] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(inArray(schema.moneyOperations.paymentId, own ? [payment.id, own.id] : [payment.id]), eq(schema.moneyOperations.status, "started"))).limit(1);
    if (unfinished) throw new MoneyError("The host's share of this call is being sent right now, so nothing can be given back at the moment.");
    if (!Number.isInteger(input.amountCents) || input.amountCents < 1) throw new MoneyError("Enter an amount to give back.");
    if (input.amountCents > payment.chargedCents - payment.refundedCents) throw new MoneyError(REFUND_REFUSALS.moreThanLeftGiveBack);

    // The fee and the host's share shrink in the same proportion, as for a card refund.
    const before = currentSplit(payment);
    const refundedCents = payment.refundedCents + input.amountCents;
    // (A call of a month charged in the host's name carries no fee and no share: there is nothing of it to shrink.)
    const after = own ? { feeCents: 0, hostShareCents: 0 } : splitAfterRefunds({ chargeCents: payment.chargedCents, refundedCents, originalHostShareCents: payment.originalHostShareCents });
    // Before she was paid for it: not when it would spend earnings that are set aside for a refund she gave after
    // she was paid (plans/210, rule 6). (A call of a month charged in her name has no share of its own.)
    if (input.notSpentTwice && !collected && !own) await input.notSpentTwice.check(tx, payment, Math.max(0, before.hostShareCents - after.hostShareCents));
    // After she collected a month charged in her name, the share that shrinks is the month's own payment's.
    const sentOwn = own && collected ? own : null;
    const ownRefundedCents = sentOwn ? Math.min(sentOwn.chargedCents!, sentOwn.refundedCents + input.amountCents) : 0;
    const shareBefore = sentOwn ? currentSplit(sentOwn) : before;
    const shareAfter = sentOwn ? splitAfterRefunds({ chargeCents: sentOwn.chargedCents!, refundedCents: ownRefundedCents, originalHostShareCents: sentOwn.originalHostShareCents! }) : after;
    // After collection the line says what her share lost, and its place among this payment's refunds after the
    // sending: her take-back is worked out from these numbers (as applyRefundDone writes them for a card refund).
    // (For a month charged in her name: its place among the lines of all the month's calls, which share one earning.)
    const sameShare = sentOwn ? inArray(schema.refunds.paymentId, tx.select({ id: schema.payments.id }).from(schema.payments).where(eq(schema.payments.monthId, payment.monthId))) : eq(schema.refunds.paymentId, payment.id);
    const [last] = collected ? await tx.select({ no: sql<number>`coalesce(max(${schema.refunds.afterCollectionNo}), 0)::int` }).from(schema.refunds).where(sameShare) : [{ no: 0 }];
    const [refund] = await tx
      .insert(schema.refunds)
      .values({
        id: input.requestId,
        paymentId: payment.id,
        amountCents: input.amountCents,
        decidedBy: input.decidedBy,
        decidedAs: input.decidedAs,
        reason: input.reason,
        status: "done",
        createdAt: now,
        finishedAt: now,
        ...(collected
          ? { afterCollection: true, shareBeforeCents: shareBefore.hostShareCents, shareAfterCents: shareAfter.hostShareCents, feeBeforeCents: shareBefore.feeCents, feeAfterCents: shareAfter.feeCents, hostOwesCents: Math.max(0, shareBefore.hostShareCents - shareAfter.hostShareCents), afterCollectionNo: last.no + 1 }
          : {}),
      })
      .returning();

    // Used becomes free again or owed to the card. Given back by the host or by Connect: it counts as "because of the host".
    const to = await giveUsedBack(tx, row, {
      cents: input.amountCents,
      hostCausedCents: input.amountCents,
      sourceKey: `giveback:${refund.id}`,
      reason: "Membership time a call had used, given back afterwards.",
      paymentId: payment.id,
      now,
      // After collection: to the card, whatever the month still allows.
      toCard: collected,
    });
    if (!to) throw new MoneyError("This refund request did not go through. Reload the page to try again.");

    // (A share that was sent stays "sent", also when nothing is left of it: what was sent is what her take-back is about.)
    await tx
      .update(schema.payments)
      .set({ refundedCents, transferStatus: after.hostShareCents === 0 && !collected ? "not_owed" : payment.transferStatus, updatedAt: now })
      .where(eq(schema.payments.id, payment.id));
    // No "refunded to the customer" line here: nothing left Connect in this step. A pay-back to the card writes its own when Stripe confirms it.
    if (!own) {
      await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: after.feeCents - before.feeCents, stripeRef: null, note: "time given back" });
      await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: after.hostShareCents - before.hostShareCents, stripeRef: null, note: "time given back" });
    }
    // The month's own payment, once collected: it counts as refunded by that much more, here and now. Connect pays
    // the member alone, so nothing moves in the host's Stripe account and her side of it is settled as it stands
    // (as host-side.ts does for a call's payment that was collected). Before collecting, the month's payment only
    // changes when the pay-back really takes the money out of her account (months.ts, noteTakenFromHost).
    if (sentOwn) {
      await tx.update(schema.payments).set({ refundedCents: ownRefundedCents, hostSideRefundedCents: ownRefundedCents, updatedAt: now }).where(eq(schema.payments.id, sentOwn.id));
      await addLedgerEntry(tx, { paymentId: sentOwn.id, kind: "platform_fee", amountCents: shareAfter.feeCents - shareBefore.feeCents, stripeRef: null, note: "time given back after the host collected the month" });
      await addLedgerEntry(tx, { paymentId: sentOwn.id, kind: "host_share", amountCents: shareAfter.hostShareCents - shareBefore.hostShareCents, stripeRef: null, note: "time given back after the host collected the month" });
    }

    const [month] = await tx.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, payment.monthId));
    await finishIfSettled(tx, month, now);
    await queueTimeBackEmail(tx, refund, to);
    return to;
  });
}
