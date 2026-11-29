/**
 * What the page on which a customer asks a host for a call at a time shows, gathered once for the
 * website's page and for the phone app (plans/45-phone-apps/06-asking-for-a-call.md). It decides
 * nothing that sending the request does not decide again (askForCall): it only says, for the
 * person looking, whether the time can still be asked for and on what terms.
 */
import "server-only";
import { db } from "@/db";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { identityState } from "@/lib/safety/identity";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { customerTakenThen, isHostToo, keptTimeToBook, offerOf, openTimes, type Offer } from "./bookings";
import { whenFor } from "./emails";
import { answerDeadline, payCutoff } from "./rules";

export type BookPage =
  /** The time cannot be asked for (any more): gone, never offered, or a block either way. They all look the same. */
  | { kind: "gone"; minutes: number }
  /** The person is looking at their own page. */
  | { kind: "own" }
  /** The identity check comes first: before a free call, or because this host asks it of everyone. */
  | { kind: "confirm_id"; reason: "free" | "host" }
  | {
      kind: "ok";
      offer: Offer;
      startsAt: Date;
      minutes: number;
      totalCents: number;
      paid: boolean;
      idConfirmed: boolean;
      /** By when the host must have answered, were the request sent now. */
      answerBy: Date;
      /** Until when a card that could not be held can be put right. */
      payBy: Date;
      /** The start, written in the host's own time zone. */
      hostZoneTime: string;
      /** The person asking is a host too: the call takes time out of their own calendar. */
      hostToo: boolean;
      /**
       * The time is one the host keeps for this person (plans/56-a-time-for-one-person.md): its id, and null for
       * every other time. Such a call is booked as soon as the request is sent, so `answerBy` means nothing for it.
       */
      keptTimeId: string | null;
      /**
       * Only for a kept time: the person already has a request or a call of their own at that time (the look the
       * sending takes, `customerTakenThen`). The page then says so in place of the promise and the button. For any
       * other time it is false: there the sending says it, as it always did.
       */
      ownTaken: boolean;
    };

/**
 * `asked.kept`: the id of a time the host keeps for this person (only the website's page hands one in). The start
 * and the length are then the kept time's own, whatever else the address says, and whether it can be booked is
 * asked of the one rule for that (`keptTimeToBook`): a kept time that fails it looks like any time that is gone.
 */
export async function gatherBookPage(person: { id: string }, host: { userId: string }, asked: { start: unknown; length: unknown; kept?: unknown }, now: Date): Promise<BookPage> {
  const offer = await offerOf(host.userId);
  const forKept = asked.kept !== undefined;
  const kept = forKept && offer ? await keptTimeToBook(db, { keptTimeId: String(asked.kept), customerId: person.id, offer, now }) : null;
  const minutes = forKept ? (kept?.lengthMinutes ?? 0) : Number(asked.length);
  const startsAt = kept ? kept.startsAt : new Date(String(asked.start));
  const open = !forKept && offer && offer.lengths.includes(minutes) && !Number.isNaN(startsAt.getTime()) ? await openTimes(offer, minutes, now) : [];
  const stillOpen = forKept ? kept !== null : open.some((o) => o.getTime() === startsAt.getTime());
  // A block either way looks, from here, exactly like a time that is no longer open.
  if (!offer || !stillOpen || (await isBlockedEitherWay(person.id, host.userId))) return { kind: "gone", minutes };
  if (person.id === host.userId) return { kind: "own" };

  const totalCents = bookedTotalCents(offer.pricePer15Cents, minutes * 60);
  const paid = totalCents > 0;
  const idConfirmed = (await identityState(person.id)).passed;
  if ((!paid || offer.verifiedOnly) && !idConfirmed) return { kind: "confirm_id", reason: paid ? "host" : "free" };
  return {
    kind: "ok",
    offer,
    startsAt,
    minutes,
    totalCents,
    paid,
    idConfirmed,
    answerBy: answerDeadline({ startsAt, paid, freeCancelMinutes: offer.freeCancelMinutes, requestedAt: now }),
    payBy: payCutoff(startsAt, offer.freeCancelMinutes),
    hostZoneTime: whenFor({ timeZone: offer.timeZone }, startsAt),
    hostToo: await isHostToo(person.id),
    keptTimeId: kept?.id ?? null,
    ownTaken: kept ? await customerTakenThen(db, person.id, startsAt, new Date(startsAt.getTime() + minutes * 60_000)) : false,
  };
}
