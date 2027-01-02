/**
 * Money set aside cannot be spent twice (plans/210-a-hosts-refund-after-she-was-paid.md, rule 6).
 *
 * Hana refunded Sam's call after she was paid for it, and $40.00 of her earnings that were ready is set aside for
 * that. The earnings that back it are, say, her share of Amy's call. If she now also refunds Amy of her own free
 * will, before she was paid for Amy's call, the $40.00 would have nothing behind it any more. So a refund a host
 * gives of her own free will on a payment she was NOT paid for yet is refused when it would leave her less ready
 * than is set aside, or, when she is short already, when it would make her shorter.
 *
 * Said the other way round, which is how it is worked out: what her share of that payment loses may be no more
 * than what is ready and not set aside. (A payment that is not counted as ready just now takes nothing away: a
 * call with an unanswered refund request is held, so her answer to a guest's request is never refused by this.)
 *
 * Her collection row is the lock, the one a collection of hers and her refund after she was paid take. It is taken
 * BEFORE the payment (and before a membership's or a contribution's locks): person rows and the host's row come
 * first in the one order of locks (membership/locks.ts). So the step that gives the money back calls `hold` first
 * of all, and `check` once its own payment is locked and its amounts are worked out, before it writes anything.
 */
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { formatMoney } from "./access";
import { unsentEarnings } from "./collect";
import { AT_CONNECT } from "./collect-place";
import { getHostSettings } from "./hosts";
import { MoneyError, type Tx } from "./operations";
import { openSetAsides, setAsideIn } from "./set-aside";

export type NotSpentTwice = {
  /** First of all in the step: her person's row (shared) and her collection row. */
  hold: (tx: Tx) => Promise<void>;
  /**
   * With the payment locked, before anything is written: throws the refusal when the refund would spend what is set
   * aside. `refundUnderWay`: whether an earlier refund of this very payment is still on its way.
   */
  check: (tx: Tx, share: { id: string; currency: string }, lossCents: number, refundUnderWay?: boolean) => Promise<void>;
};

/** The guard for a refund this host gives of her own free will. Makes her collection row on first use. */
export async function notSpentTwiceFor(hostId: string, at?: Date): Promise<NotSpentTwice> {
  await getHostSettings(hostId);
  return {
    hold: async (tx) => {
      await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, hostId)).for("share");
      await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)).for("update");
    },
    check: async (tx, share, lossCents, refundUnderWay = false) => {
      if (lossCents <= 0) return;
      // (Nothing is set aside for almost every host: nothing more is read. Under her row nothing new is set aside.)
      if (setAsideIn(await openSetAsides(tx, hostId), AT_CONNECT, share.currency) === 0) return;
      const now = at ?? new Date();
      const look = async () => ({
        setAside: setAsideIn(await openSetAsides(tx, hostId), AT_CONNECT, share.currency),
        here: (await unsentEarnings(now, hostId, { reader: tx })).filter((one) => one.place === AT_CONNECT && one.payment.currency === share.currency),
      });
      const first = await look();
      const own = first.here.find((one) => one.payment.id === share.id);
      if (!own) return;
      // Money is moving on this payment, or on another of the same contributor, just now (an earlier refund that is
      // on its way): what it is worth cannot be told, so a first refund of $1.00 would let a second one take the
      // rest unseen. She looks again in a minute. (Held as "refund" for another reason, a call reported with
      // "Someone else took my call" whose money is not settled: that is not money on its way, and it is not ready.)
      if (own.heldBack === "being_sent" || (own.heldBack === "refund" && refundUnderWay)) throw new MoneyError(REFUND_REFUSALS.onItsWay);
      // Not counted as ready at this moment (held by a refund request, not due yet, in her own Stripe account):
      // giving it back takes nothing away from what backs the set-aside.
      if (own.heldBack !== null) return;
      // Looked at twice, and a payment counts only if it is ready both times, at the smaller amount. Another refund
      // of hers that finishes in this very moment is read in two steps (its share, then whether it is still on its
      // way): one look can catch it in between and count money that has just gone; two looks cannot.
      const second = await look();
      const again = new Map(second.here.filter((one) => one.heldBack === null).map((one) => [one.payment.id, one.shareCents]));
      const ready = first.here.reduce((sum, one) => sum + (one.heldBack === null && again.has(one.payment.id) ? Math.min(one.shareCents, again.get(one.payment.id)!) : 0), 0);
      const free = Math.max(0, ready - Math.max(first.setAside, second.setAside));
      if (lossCents > free) throw new MoneyError(REFUND_REFUSALS.needEarnings, { need: formatMoney(lossCents, share.currency), have: formatMoney(free, share.currency) });
    },
  };
}
