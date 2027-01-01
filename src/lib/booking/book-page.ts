/**
 * What the page on which a customer asks a host for a call at a time shows, gathered once for the
 * website's page and for the phone app (plans/45-phone-apps/06-asking-for-a-call.md). It decides
 * nothing that sending the request does not decide again (askForCall): it only says, for the
 * person looking, whether the time can still be asked for and on what terms.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { idBoxStandOf, identityState } from "@/lib/safety/identity";
import type { IdBoxStand } from "@/lib/safety/identity-rules";
import { otherPartWaiting, partOfferFor } from "@/lib/membership/part-call";
import type { PartCall } from "@/lib/membership/rules";
import { bookedTotalCents } from "@/lib/payments/pricing";
import { customerTakenThen, isHostToo, keptTimeToBook, keptTooSoon, offerFor, openTimes, tooSoonToAsk, type Offer } from "./bookings";
import { proposalToChoose, proposedStartOffered } from "./proposals";
import { answerDeadline, payByAtAsking } from "./rules";

export type BookPage =
  /** The time cannot be asked for (any more): gone, never offered, or a block either way. They all look the same. */
  | { kind: "gone"; minutes: number }
  /**
   * The time can no longer be asked for only because it starts too soon (plans/101-booking-on-short-notice.md,
   * rule 9). Said only to a person who may see her times: whoever is turned away before that reads "gone".
   */
  | { kind: "too_soon"; minutes: number; noticeMinutes: number; kept: boolean }
  /** The person is looking at their own page. */
  | { kind: "own" }
  /** The identity check comes first: before a free call, or because this host asks it of everyone. */
  | { kind: "confirm_id"; reason: "free" | "host"; /** What the box shows (plans/200, rule 5). */ stand: IdBoxStand }
  | {
      kind: "ok";
      offer: Offer;
      startsAt: Date;
      minutes: number;
      /** For a call with member time (`part`): the card's part alone. */
      totalCents: number;
      paid: boolean;
      idConfirmed: boolean;
      /** By when the host must have answered, were the request sent now. */
      answerBy: Date;
      /**
       * How long a card that could not be held can be put right, as far as it can be said before the host's yes
       * (the moment itself is written down at her yes: plans/101, rule 3).
       */
      payBy: ReturnType<typeof payByAtAsking>;
      /** The host's time for free cancelling has passed already for this start (rule 4): the page says what that means. */
      cancelPassed: boolean;
      /** The host's own time zone: the start is written for it too, in the reader's language. */
      hostZone: string | null;
      /** The person asking is a host too: the call takes time out of their own calendar. */
      hostToo: boolean;
      /** The person has asked for a call before (any request of theirs made with the request box): the money line is then under "Full details" (`pointsInView`). */
      askedBefore: boolean;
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
      /**
       * The time is one the person chose out of the times this host proposed to them
       * (plans/131-propose-all-free-times.md): that proposal's id, and null for every other time. It is booked as
       * soon as the request is sent, as a kept time is, and the box says what it says for a kept time.
       */
      proposalId: string | null;
      /** A call with the person's member time and the rest by card (plans/169): the two parts, else null. */
      part: PartCall | null;
    };

/**
 * `asked.kept`: the id of a time the host keeps for this person (only the website's page hands one in). The start
 * and the length are then the kept time's own, whatever else the address says, and whether it can be booked is
 * asked of the one rule for that (`keptTimeToBook`): a kept time that fails it looks like any time that is gone.
 */
/** Whether this person has asked for a call before, as a customer, with the request box (a booked request, at any stage). */
async function hasAskedBefore(customerId: string): Promise<boolean> {
  const [one] = await db
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.customerId, customerId), eq(schema.bookings.source, "customer")))
    .limit(1);
  return Boolean(one);
}

export async function gatherBookPage(person: { id: string }, host: { userId: string }, asked: { start: unknown; length: unknown; kept?: unknown; proposal?: unknown; /** With the person's member time and the rest by card (plans/169): anything but undefined. */ part?: unknown }, now: Date): Promise<BookPage> {
  const offer = await offerFor(person.id, host.userId);
  const forKept = asked.kept !== undefined;
  const kept = forKept && offer ? await keptTimeToBook(db, { keptTimeId: String(asked.kept), customerId: person.id, offer, now }) : null;
  // A start chosen out of a proposal (`asked.proposal`, with `asked.start`): the length is the proposal's own, and
  // whether the start is still offered is asked of the proposal, not of her open times alone.
  const proposal = !forKept && asked.proposal !== undefined && offer ? await proposalToChoose(db, { proposalId: String(asked.proposal), customerId: person.id, offer, now }) : null;
  const forProposal = !forKept && asked.proposal !== undefined;
  // With member time and the rest by card (plans/169): her shortest call, as the person's month stands now.
  const forPart = !forKept && !forProposal && asked.part !== undefined;
  const part = forPart && offer ? await partOfferFor(db, { customerId: person.id, hostId: host.userId, offer, now }) : null;
  const minutes = forKept ? (kept?.lengthMinutes ?? 0) : forProposal ? (proposal?.lengthMinutes ?? 0) : forPart ? (part?.parts.lengthMinutes ?? 0) : Number(asked.length);
  const startsAt = kept ? kept.startsAt : new Date(String(asked.start));
  const open = !forKept && !forProposal && offer && offer.lengths.includes(minutes) && !Number.isNaN(startsAt.getTime()) ? await openTimes(offer, minutes, now) : [];
  const stillOpen = forKept ? kept !== null : forProposal ? proposal !== null && offer !== null && (await proposedStartOffered(db, proposal, offer, startsAt, now)) : open.some((o) => o.getTime() === startsAt.getTime());
  // Who may see her times comes first. A block either way looks, from here, exactly like a time that is no longer open.
  // (An ordinary time can be asked for before Stripe has approved her payout account, plans/176, part 2; a kept or
  // proposed time and a call with member time cannot.)
  if (!offer || !(forKept || forProposal || forPart ? offer.canTakePaid : offer.takesRequests) || (await isBlockedEitherWay(person.id, host.userId))) return { kind: "gone", minutes };
  if (!stillOpen && person.id !== host.userId) {
    // Then the clock, before "no longer open": a time that is only too close is said to be that (rule 9). A kept
    // time answers only for the person it is kept for; an ordinary time only for a length she offers.
    if (forKept ? await keptTooSoon(db, { keptTimeId: String(asked.kept), customerId: person.id, hostId: host.userId, now }) : !forProposal && offer.lengths.includes(minutes) && !Number.isNaN(startsAt.getTime()) && tooSoonToAsk(offer, startsAt, now)) {
      return { kind: "too_soon", minutes, noticeMinutes: offer.noticeMinutes, kept: forKept };
    }
  }
  if (!stillOpen) return { kind: "gone", minutes };
  if (person.id === host.userId) return { kind: "own" };
  // The member time is no longer there, the call would end after the paid month, or another such request waits: gone, like any time that cannot be asked for.
  if (forPart && (!part || startsAt.getTime() + minutes * 60_000 > part.monthEndsAt.getTime() || (await otherPartWaiting(db, part.monthId)))) return { kind: "gone", minutes };

  const totalCents = part ? part.parts.cardCents : bookedTotalCents(offer.pricePer15Cents, minutes * 60);
  const paid = totalCents > 0;
  let idConfirmed = (await identityState(person.id)).passed;
  if ((!paid || offer.verifiedOnly) && !idConfirmed) {
    // Stripe is asked how a check of theirs stands before the box is drawn (plans/200, rule 5): it may have passed meanwhile.
    const stand = await idBoxStandOf(person.id);
    if (stand !== "passed") return { kind: "confirm_id", reason: paid ? "host" : "free", stand };
    idConfirmed = true;
  }
  return {
    kind: "ok",
    offer,
    startsAt,
    minutes,
    totalCents,
    paid,
    idConfirmed,
    answerBy: answerDeadline({ startsAt, requestedAt: now }),
    payBy: payByAtAsking({ startsAt, now }),
    cancelPassed: paid && startsAt.getTime() - offer.freeCancelMinutes * 60_000 <= now.getTime(),
    hostZone: offer.timeZone,
    hostToo: await isHostToo(person.id),
    askedBefore: await hasAskedBefore(person.id),
    keptTimeId: kept?.id ?? null,
    ownTaken: kept || proposal ? await customerTakenThen(db, person.id, startsAt, new Date(startsAt.getTime() + minutes * 60_000)) : false,
    proposalId: proposal?.id ?? null,
    part: part?.parts ?? null,
  };
}
