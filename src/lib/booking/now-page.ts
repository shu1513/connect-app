/**
 * What the page on which a customer asks a host for a call right now shows, gathered once for the
 * website's page and for the phone app (plans/45-phone-apps/11-available-now.md, decision 7). It
 * decides nothing that sending the request does not decide again (`askNow`): it only says, for the
 * person looking, whether the host can be asked right now and on what terms.
 */
import "server-only";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { idBoxStandOf, identityState } from "@/lib/safety/identity";
import type { IdBoxStand } from "@/lib/safety/identity-rules";
import { instantOffer, isHostToo, type Offer } from "./bookings";
import { PAY_AFTER } from "./now-rules";

export type NowPage =
  /** The host cannot be asked for this length right now: not available, the length does not fit, or a block either way. They all look the same. */
  | { kind: "gone" }
  /** The person is looking at their own page. */
  | { kind: "own" }
  /** The identity check comes first: before a free call, or because this host asks it of everyone. */
  | { kind: "confirm_id"; reason: "free" | "host"; /** What the box shows (plans/200, rule 5). */ stand: IdBoxStand }
  | {
      kind: "ok";
      offer: Offer;
      minutes: number;
      totalCents: number;
      paid: boolean;
      idConfirmed: boolean;
      /** The person asking is a host too: the call takes time out of their own calendar. */
      hostToo: boolean;
      /**
       * A call without a length that is paid for after the call (plans/85-call-now-pay-after.md). `minutes` and
       * `totalCents` then only stand for its first stretch, and are not a price to show anyone.
       */
      payAfter: boolean;
    };

export async function gatherNowPage(person: { id: string }, host: { userId: string }, length: unknown, now: Date): Promise<NowPage> {
  const open = await instantOffer(host.userId, now);
  const minutes = open?.payAfter ? PAY_AFTER.firstMinutes : Number(length);
  // A block either way looks, from here, exactly like a host who is not available.
  if (!open || (!open.payAfter && !open.lengths.includes(minutes)) || (await isBlockedEitherWay(person.id, host.userId))) return { kind: "gone" };
  if (person.id === host.userId) return { kind: "own" };
  const totalCents = bookedTotalCents(open.offer.pricePer15Cents, minutes * 60);
  const paid = totalCents > 0;
  let idConfirmed = (await identityState(person.id)).passed;
  if ((!paid || open.offer.verifiedOnly) && !idConfirmed) {
    // Stripe is asked how a check of theirs stands before the box is drawn (plans/200, rule 5): it may have passed meanwhile.
    const stand = await idBoxStandOf(person.id);
    if (stand !== "passed") return { kind: "confirm_id", reason: paid ? "host" : "free", stand };
    idConfirmed = true;
  }
  return { kind: "ok", offer: open.offer, minutes, totalCents, paid, idConfirmed, hostToo: await isHostToo(person.id), payAfter: open.payAfter };
}
