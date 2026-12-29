/**
 * Asking for a call, and answering: everything that creates or changes a
 * booking goes through here, so the rules are in one place.
 *
 * Several customers may ask for the same time; the host chooses. A waiting
 * request reserves nothing on the host's side. What can never happen is one
 * person in two overlapping calls: the database refuses that itself (the
 * "busy entries" rule), whatever this code does.
 */
import { queueNotice } from "@/lib/notifications/phone-notices";
import { randomUUID } from "node:crypto";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { CARD_OWES, cardOwes, whyOwes } from "@/lib/payments/owing";
import { and, asc, desc, eq, gt, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import type { Booking, DayBlock, KeptTime } from "@/db/schema";
import { hostForMember } from "@/lib/membership/access";
import { bookingCardRemoved, bookingCardSeen } from "@/lib/membership/cards";
import { lockPartMonth, lockPartRows, MEMBER_TIME_GONE, otherPartWaiting, PART_NO_LONGER, PART_WORDS, PartGoneError, partOfferFor, writeMemberPart, type PartOffer } from "@/lib/membership/part-call";
import { createPaymentForCall, NoPlaceForMoneyError, stripeCustomerFor } from "@/lib/payments/hold";
import { asPriceCurrency, bookedTotalCents, priceLimitsOf, type PriceCurrency } from "@/lib/payments/pricing";
import { stripe, stripeConfigured } from "@/lib/payments/stripe";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { mayActWith, mayStillAct } from "@/lib/safety/may-act";
import { switches } from "@/lib/safety/switches";
import { queueBookingEmails } from "./emails";
import { bookedSoon, cardAllowedForPayAfter, fittingLengths, instantAnswerBy, instantStart, isAvailableNow, latestInstantStart, NOW, PAY_AFTER, payAfterEnd, takenNow } from "./now-rules";
// What a call asked for right now refuses with (plans/171, piece 2j): each a sentence of its own area, said in the reader's language by whoever catches it.
import { NOW_REFUSALS, NOW_REFUSAL_VALUES } from "./now-refusal-words";
import { hostNoteOf } from "./host-note";
import { canMakeCalls, isOrdinaryRequest, mayBeAsked } from "./rules";
import { AFTER_CALL_MINUTES, answerDeadline, CARD_CONSENT_VERSION, DECLINED_BY_HOST, PAY_AFTER_CARD_VERSIONS, cardStaysInAccount, cardStepOpen, knownCardSaid, earliestStartFor, isUuid, keptStartBookable, HOST_AWAY, LIMITS, NOT_ANSWERED, PASSED_OVER, payByAtYes, PREPAID_REASON_START, readLengths, REQUEST_KEY_LIFE_MS, requestKeyLives, requestKeyMadeAt, takenUntil, touches, TIME_TAKEN } from "./rules";
import { ownDaysOf } from "./own-days";
// (The two files name each other; neither uses the other while it is being loaded.)
import { cardIsKnown } from "./known-card";
import { keptForProposal, proposalChosen } from "./proposals";
import { cardToUse, keepCard, leftACardList } from "./saved-cards";
import { hasBlockFrom, ownDaysFor, stretchesFor, isOpenStart, openStarts, todayIn, withOwnBreak, type Interval, type OwnDay } from "./slots";
import { endWaitInStep } from "@/lib/waits/end";
import { countRequestInStep } from "@/lib/posts/result-request";
import { MORE_TIME_REFUSALS } from "@/lib/extend/refusal-words";
import { HOST_REQUEST_REFUSALS } from "./host-request-refusals";
import { BOOKING_REFUSALS } from "./refusal-words";
import { BookingError, refused } from "./refused";
import { holdCounts } from "@/lib/safety/hold";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A problem the person can understand. Its message is safe to show them, and it knows its sentence: whoever catches
 * one says it in the reader's language (./refused.ts, where the class lives; plans/171, piece 2h).
 */
export { BookingError };
/** What a customer can be refused with: the sentences, as they are thrown below. */
const NO = BOOKING_REFUSALS;
/** What only a host who answers a request can be refused with (plans/171, part 3, piece 3k): the area "host-request-refusals". */
const NO_HOST = HOST_REQUEST_REFUSALS;
/**
 * Said to a host who answers a request that has been answered or has ended. The sentence stands once, where a host
 * answers a request for more time (the area "more-time-refusals"): the same words for the same thing.
 */
const NOT_WAITING = MORE_TIME_REFUSALS.gone;

const DAY = 24 * 3_600_000;
/** Written on a request its host declined herself. It stands in ./rules.ts, beside the other reasons a request keeps. */
export { DECLINED_BY_HOST };
/** Why a request ended that the host did not answer in her time. Also read back: the wait after an unanswered request for a call now. */
/** Said to a customer who is already taken at the time they ask for, the time kept free after each call included. */
export const TAKEN_THEN = refused.takenThen().message;
/** How a request ends whose card may not pay for a call that is paid for afterwards (plans/85, decision 9). Read after "Your request ended:". */
export const PAY_AFTER_CARD_REFUSED = `${PREPAID_REASON_START}, because a call now is paid for after the call; please ask again with a credit or debit card, or book a call for a set time`;
/**
 * A call now asked for with a saved card whose bank said no to the check (plans/151, part 5): said in the box, and
 * how the request that was begun ends. (The second is read after "Your request ended:".)
 */
export const CARD_NOT_CHECKED = NO.cardNotChecked;
const CARD_NOT_CHECKED_REASON = "your card could not be checked; please ask again with another card";
const NOT_ACCEPTED_NOW = NO_HOST.notAcceptedNow;
const TOO_NEAR = NO_HOST.tooNear;
/** Said of a time that cannot be asked for (any more), whatever the reason: gone, never offered, a block, a kept time that is not this person's. */
const NO_LONGER_OPEN = NO.noLongerOpen;
/** Said to a host who answers a request, yes or no, after its time to answer (plans/101, rule 2). */
const ANSWER_TIME_PASSED = NO_HOST.answerTimePassed;
/**
 * A request for a kept time becomes a call in the step that sends it (plans/56), so there the database's "already
 * taken" can mean either of the two people. The sentence is true for both; `KEPT_TAKEN_REASON` is the same, as the
 * reason written on a request that ended at its card step.
 */
const KEPT_TAKEN = NO.keptTaken;
/** The card the page showed is not (any more) a card this request can be made with (plans/121-saved-cards.md, point 11). */
export const CARD_NOT_IN_ACCOUNT = NO.cardNotInAccount;
const KEPT_TAKEN_REASON = "you or the host already have a request or a call at that time, or right after it";

/** True when the database refused a row because the person is already taken at that time. */
export function isOverlap(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23P01" || e?.cause?.code === "23P01";
}

/**
 * Takes each person's calendar lock, always in the same order, so two steps
 * that involve the same people wait for each other instead of getting stuck.
 */
/** Said to a sending whose once-only key was already answered "no request was made": it makes nothing, however late it arrives. */
export const KEY_SPENT = NO.keySpent;

/** Said to a sending from the app whose key is too old (or is not one the server made for the app). */
export const KEY_TOO_OLD = NO.keyTooOld;

/** How long a sending from the app waits for another one with the same key. */
const KEY_WAIT = "8s";
/**
 * The queue for once-only keys has a number space of its own (the database's two-number kind of lock). The
 * calendars use the one-number kind, so a key and a calendar can never turn out to be the same lock.
 */
const KEY_SPACE = 4506;

/**
 * Takes this customer's place in the queue for one once-only key, for the rest of this step of the
 * database: no other step holds the same place meanwhile. The key is the customer's own: nobody
 * else's sending waits on it.
 *
 * `bounded` (the phone app): waits a few seconds at most for a step that holds the place; if that is
 * still not through, this one fails (the database's "lock not available") and nothing is decided. The
 * app is then told "it cannot be told", keeps what it sent, and sends the same again. Not bounded (the
 * website's form): waits until the other is through and then finds what it made, as it always did; a
 * form has no way to be told "it cannot be told" and keep its key.
 *
 * (Exported for the check script, which holds a place to see both.)
 */
export async function queueForKey(tx: Tx, customerId: string, requestKey: string, options: { bounded: boolean }): Promise<void> {
  const place = sql`select pg_advisory_xact_lock(${KEY_SPACE}::int, hashtext(${`request-key:${customerId}:${requestKey}`}))`;
  if (!options.bounded) {
    await tx.execute(place);
    return;
  }
  // The limit is for this one wait. What was in force before is remembered and put back, so what follows in this
  // step waits exactly as it would have.
  await tx.execute(sql`select set_config('connect.wait_before', current_setting('lock_timeout'), true)`);
  await tx.execute(sql`select set_config('lock_timeout', ${KEY_WAIT}, true)`);
  await tx.execute(place);
  await tx.execute(sql`select set_config('lock_timeout', current_setting('connect.wait_before'), true)`);
}

export async function lockCalendars(tx: Tx, userIds: string[]): Promise<void> {
  for (const id of [...new Set(userIds)].sort()) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`calendar:${id}`}))`);
  }
}

// ---------------------------------------------------------------------------
// What a host offers
// ---------------------------------------------------------------------------

export type Offer = {
  hostId: string;
  handle: string;
  displayName: string;
  timeZone: string;
  lengths: number[];
  pricePer15Cents: number;
  /** The money of her price (plans/182-a-hosts-own-currency.md). A request is written, and later charged, in it. */
  currency: PriceCurrency;
  freeCancelMinutes: number;
  breakMinutes: number;
  /** Her shortest notice, in minutes: how close to its start a time can still be asked for (plans/101). */
  noticeMinutes: number;
  horizonWeeks: number;
  /** False when the host charges but cannot be paid yet (or payments are switched off). */
  canTakePaid: boolean;
  /**
   * She can be asked for a time (plans/176-two-steps-to-start.md, part 2): people may send her an ordinary request
   * before Stripe has approved her payout account, and she needs the account to accept. False only when she charges
   * and payments are switched off. Read by every place that decides whether an ordinary request is possible (her
   * open times, starting a request, finishing its card step), and nowhere else: "Call now", a kept or proposed
   * time, member time and every answer of hers that makes a call keep `canTakePaid`.
   */
  takesRequests: boolean;
  /** The host's switch: only people who have passed the identity check can send a new request. */
  verifiedOnly: boolean;
  /** Every stretch of weekly hours. `membersOnly` ones are open to the host's members alone (see slotInput). */
  weekly: Array<{ weekday: number; startMinute: number; endMinute: number; membersOnly: boolean }>;
  /** Every date she gave its own hours, which stand in place of the weekly ones on that date (plans/94; see slotInput). */
  dates: Array<OwnDay<DayBlock>>;
  timeOff: Interval[];
  /**
   * Her latest time off that is already over, or null. For the rule for open times only (slotInput): inside hours
   * that run for days, the times after it stay where they were while it lasted (plans/75-easier-to-use.md, part 2).
   */
  timeOffLastOver: Interval | null;
  /** "Available now", as the host set it. Whether it counts right now is isAvailableNow()'s call. */
  availableUntil: Date | null;
  availableSeenAt: Date | null;
  /** The name of the period of "available now" her row carries (plans/45-phone-apps/11-available-now.md, decision 2); null while off, and for a period from before periods had names. */
  availablePeriod: string | null;
};

/**
 * What a host offers for booking, or null if they cannot be booked at all:
 * not approved, hidden, account closed, or no calendar set up. From outside
 * these all look the same.
 */
export async function offerOf(hostId: string, reader: Pick<typeof db, "select"> = db, opts: { forMember?: boolean } = {}): Promise<Offer | null> {
  const [row] = await reader
    .select({ profile: schema.hostProfiles, calendar: schema.hostCalendars, settings: schema.hostSettings, closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .innerJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, schema.hostProfiles.userId))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .where(eq(schema.hostProfiles.userId, hostId));
  // Asked "for a member" (only after membership/access.ts has said this person is a member of this host),
  // a hidden page does not stand in the way: a host who hides her page from the public keeps her members.
  // Everything else is refused exactly as for anyone.
  // A host who is paused for missed calls cannot be booked by anyone, her members included (plans/99-host-misses-calls.md).
  if (!row || row.profile.status !== "approved" || (row.profile.hidden && !opts.forMember) || row.closedAt || row.pausedAt || row.profile.callsPausedAt) return null;
  // Nor a host on hold (plans/179, part 3: she takes nothing new until she passes a face check; what she has stays).
  if (await holdCounts(reader, row.profile.onHoldAt)) return null;
  const lengths = readLengths(row.calendar.lengths);
  const weekly = await reader.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId));
  const dates = await ownDaysOf(reader, hostId);
  const asked = new Date();
  // She has hours when she has weekly hours, or a real block on a date from today on (plans/94). A date she is closed on, and a date that has passed, are no hours.
  if (lengths.length === 0 || (weekly.length === 0 && !hasBlockFrom(dates, todayIn(row.calendar.timeZone, asked)))) return null;
  const timeOff = await reader
    .select()
    .from(schema.timeOff)
    .where(and(eq(schema.timeOff.hostId, hostId), gt(schema.timeOff.endsAt, asked)));
  const [lastOver] = await reader
    .select()
    .from(schema.timeOff)
    .where(and(eq(schema.timeOff.hostId, hostId), lte(schema.timeOff.endsAt, asked)))
    .orderBy(desc(schema.timeOff.endsAt))
    .limit(1);
  const paid = row.profile.pricePer15Cents > 0;
  return {
    hostId,
    handle: row.profile.handle,
    displayName: row.profile.displayName,
    timeZone: row.calendar.timeZone,
    lengths,
    pricePer15Cents: row.profile.pricePer15Cents,
    currency: asPriceCurrency(row.profile.priceCurrency),
    freeCancelMinutes: row.settings?.freeCancelMinutes ?? 0,
    // Never less than the time kept free after every call, also for a host whose stored break is older than that rule.
    breakMinutes: Math.max(row.calendar.breakMinutes, AFTER_CALL_MINUTES),
    noticeMinutes: row.calendar.noticeMinutes,
    horizonWeeks: row.calendar.horizonWeeks,
    canTakePaid: canMakeCalls({ paid, paymentsOn: stripeConfigured(), payoutsReady: Boolean(row.settings?.payoutsReady) }),
    takesRequests: mayBeAsked({ paid, paymentsOn: stripeConfigured() }),
    verifiedOnly: row.settings?.verifiedOnly ?? false,
    weekly: weekly.map((w) => ({ weekday: w.weekday, startMinute: w.startMinute, endMinute: w.endMinute, membersOnly: w.membersOnly })),
    dates,
    timeOff: timeOff.map((t) => ({ start: t.startsAt, end: t.endsAt })),
    timeOffLastOver: lastOver ? { start: lastOver.startsAt, end: lastOver.endsAt } : null,
    availableUntil: row.calendar.availableUntil,
    availableSeenAt: row.calendar.availableSeenAt,
    availablePeriod: row.calendar.availablePeriod,
  };
}

/**
 * What a host offers this one person the ordinary way (a request at her regular price), or null. A page she has
 * hidden from the public does not stand in the way of someone it still opens for: her member, or a person she has
 * invited (membership/access.ts, `hostForMember`). She hid her page from strangers, not from them (the founder,
 * 28 December 2026: a member may pay for more time than his member time). Everything else is refused exactly as for
 * anyone. "Call now" does not ask this: a host whose page is hidden cannot say she is available now.
 */
export async function offerFor(personId: string | null, hostId: string, reader: Pick<typeof db, "select"> = db): Promise<Offer | null> {
  const open = await offerOf(hostId, reader);
  if (open || !personId) return open;
  // (Asked of the same reader: inside a step that makes a request, no second connection is waited for.)
  return (await hostForMember(personId, hostId, new Date(), reader)) ? offerOf(hostId, reader, { forMember: true }) : null;
}

/** Whether this person has an approved host profile, hidden or not: the sentences "you are a host too" are for them (plans/42). */
export async function isHostToo(userId: string): Promise<boolean> {
  const [row] = await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return row?.status === "approved";
}

export type OwnBooking = { bookingId: string; hostName: string; startsAt: Date; endsAt: Date; waiting: boolean; freeAgainAt: Date };

/**
 * For a host's calendar page: the calls and waiting requests she has as a customer that still
 * close her own page (plans/42). Coming ones, one that is under way, and one that is over while
 * her break after it still runs. `freeAgainAt` is the moment she can be booked again: the same
 * arithmetic as takenAsHost, which is what her customers are held to.
 */
export async function ownBookingsTakingTime(userId: string, now: Date, /** The break to count with for a host who has no calendar yet (the phone app shows her calendar without making one). */ breakWithoutCalendar = 0): Promise<OwnBooking[]> {
  const [calendar] = await db.select({ breakMinutes: schema.hostCalendars.breakMinutes }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId));
  const breakMs = (calendar ? Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES) : breakWithoutCalendar) * 60_000;
  const rows = await db
    .select({
      bookingId: schema.bookings.id,
      stage: schema.bookings.stage,
      startsAt: schema.bookings.startsAt,
      endsAt: schema.bookings.endsAt,
      takenUntil: schema.busyEntries.endsAt,
      displayName: schema.hostProfiles.displayName,
      name: schema.user.name,
    })
    .from(schema.busyEntries)
    .innerJoin(schema.bookings, eq(schema.bookings.id, schema.busyEntries.bookingId))
    .innerJoin(schema.user, eq(schema.user.id, schema.bookings.hostId))
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.bookings.hostId))
    .where(and(eq(schema.busyEntries.userId, userId), eq(schema.bookings.customerId, userId), gt(schema.busyEntries.endsAt, new Date(now.getTime() - breakMs))))
    .orderBy(asc(schema.busyEntries.startsAt));
  return rows
    .map((row) => ({
      bookingId: row.bookingId,
      hostName: row.displayName ?? row.name,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      waiting: row.stage === "waiting",
      freeAgainAt: new Date(Math.max(row.takenUntil.getTime(), row.endsAt.getTime() + breakMs)),
    }))
    .filter((row) => row.freeAgainAt > now);
}

/**
 * The host's "only people who have confirmed their ID" switch. Saved while holding the host's
 * calendar lock, the lock every request takes before it reads what the host offers: a request
 * can never read "off" and still arrive after the host has saved "on".
 */
export async function setVerifiedOnly(hostId: string, on: boolean): Promise<void> {
  await db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId]);
    await tx
      .insert(schema.hostSettings)
      .values({ userId: hostId, verifiedOnly: on })
      .onConflictDoUpdate({ target: schema.hostSettings.userId, set: { verifiedOnly: on, updatedAt: new Date() } });
  });
}

/**
 * What a host offers for a call right now, or null: they must be bookable at
 * all, have said they are available, still be on their page, have room for
 * more instant requests, and have a length that fits before whatever they are
 * taken for next (as host or as customer).
 */
export async function instantOffer(hostId: string, now: Date, reader: Pick<typeof db, "select"> = db): Promise<{ offer: Offer; lengths: number[]; payAfter: boolean; period: string | null } | null> {
  const offer = await offerOf(hostId, reader);
  if (!offer || !offer.canTakePaid || !isAvailableNow(offer, now)) return null;
  const [{ waiting }] = await reader
    .select({ waiting: sql<number>`count(*)::int` })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.source, "now"), eq(schema.bookings.stage, "waiting")));
  if (waiting >= NOW.waitingPerHost) return null;
  const busy = await takenAsHost(reader, hostId, now);
  // Something of hers starts within 10 minutes (plans/85-call-now-pay-after.md, decision 12): her slide goes off
  // then (see `stillHere`), and this holds in the seconds before it has. For every host, whether she charges or not.
  if (bookedSoon(busy, now)) return null;
  // A call now that is paid for afterwards has no length to fit (decision 17): she can be asked unless she is in
  // something.
  if (payAfterFor(offer)) return takenNow(busy, now) ? null : { offer, lengths: [], payAfter: true, period: offer.availablePeriod };
  const lengths = fittingLengths({ lengths: offer.lengths, breakMinutes: offer.breakMinutes, busy, now });
  if (lengths.length === 0) return null;
  // `period`: the period she is available in right now. A request asked now belongs to it.
  return { offer, lengths, payAfter: false, period: offer.availablePeriod };
}

/**
 * Whether a call now with this host is one without a length that is paid for after the call
 * (plans/85-call-now-pay-after.md): every call now of a host who charges is, since the founder's decision of
 * 6 December 2026 (there is no switch for it any more). A free call has nothing to pay for afterwards and keeps
 * its length. A request carries the answer from the moment it is made (`payAfter`).
 */
export function payAfterFor(offer: Pick<Offer, "pricePer15Cents">): boolean {
  return offer.pricePer15Cents > 0;
}

/**
 * The start of the next thing each of the two is taken for after `from`, apart from this request itself: what a
 * "paid for afterwards" call must end 2 minutes before (plan 85, decision 13). For the host that is also the next
 * time she keeps for someone, which her list of taken times knows nothing of (plans/56, decision 5).
 */
export async function nextStartsFor(reader: Pick<typeof db, "select">, input: { hostId: string; customerId: string; exceptBookingId?: string; from: Date }): Promise<{ hostNextAt: Date | null; customerNextAt: Date | null }> {
  const nextOf = async (userId: string): Promise<Date | null> => {
    const [next] = await reader
      .select({ startsAt: schema.busyEntries.startsAt })
      .from(schema.busyEntries)
      .where(and(eq(schema.busyEntries.userId, userId), input.exceptBookingId ? ne(schema.busyEntries.bookingId, input.exceptBookingId) : undefined, gt(schema.busyEntries.startsAt, input.from)))
      .orderBy(asc(schema.busyEntries.startsAt))
      .limit(1);
    return next?.startsAt ?? null;
  };
  const [kept] = await reader
    .select({ startsAt: schema.keptTimes.startsAt })
    .from(schema.keptTimes)
    .where(and(eq(schema.keptTimes.hostId, input.hostId), keptOpenAt(input.from)))
    .orderBy(asc(schema.keptTimes.startsAt))
    .limit(1);
  const hostNext = await nextOf(input.hostId);
  return { hostNextAt: kept && (!hostNext || kept.startsAt < hostNext) ? kept.startsAt : hostNext, customerNextAt: await nextOf(input.customerId) };
}

/**
 * Whether a person is already taken, as a customer would be, for a call from `startsAt` to `endsAt`: by a request
 * or a call of their own at that time or within the time kept free after every call. One look for the sending
 * (`askForCall`) and for the booking page of a kept time, so the page never promises what the sending refuses.
 */
export async function customerTakenThen(reader: Pick<typeof db, "select">, customerId: string, startsAt: Date, endsAt: Date): Promise<boolean> {
  return (await busyOf(reader, customerId, startsAt)).some((b) => b.start < takenUntil(endsAt) && b.end > startsAt);
}

/** `exceptBookingId`: the booking whose call is being moved (plans/131, part 2): its own time does not stand in its way. */
export async function busyOf(reader: Pick<typeof db, "select">, userId: string, from: Date, options: { exceptBookingId?: string } = {}): Promise<Interval[]> {
  const rows = await reader
    .select({ start: schema.busyEntries.startsAt, end: schema.busyEntries.endsAt })
    .from(schema.busyEntries)
    .where(and(eq(schema.busyEntries.userId, userId), gt(schema.busyEntries.endsAt, from), options.exceptBookingId ? ne(schema.busyEntries.bookingId, options.exceptBookingId) : undefined));
  return rows;
}

/**
 * What a host is taken for, as the people who want to book her must see it: everything on her list
 * of taken times, and after a call she booked herself (as a customer) her break of today as well,
 * where it reaches past the time kept free after every call (plans/42). Her break is read here, from
 * her calendar as it is now, and never from an offer that is handed around: at the card step that
 * offer carries the break saved on one request. A person without a calendar has no break.
 *
 * Only for what others may ask of her. What she does herself is checked against busyOf.
 */
export async function takenAsHost(reader: Pick<typeof db, "select">, hostId: string, from: Date, options: { exceptKeptTimeId?: string | null; exceptBookingId?: string } = {}): Promise<Interval[]> {
  const breakMinutes = await breakOfToday(reader, hostId);
  const rows = await reader
    .select({ start: schema.busyEntries.startsAt, end: schema.busyEntries.endsAt, customerId: schema.bookings.customerId, callEnd: schema.bookings.endsAt })
    .from(schema.busyEntries)
    .innerJoin(schema.bookings, eq(schema.bookings.id, schema.busyEntries.bookingId))
    // An entry that is over can still count: her break after it may not be.
    // (`exceptBookingId`: the booking whose call is being moved: its own time does not stand in its way.)
    .where(and(eq(schema.busyEntries.userId, hostId), gt(schema.busyEntries.endsAt, new Date(from.getTime() - breakMinutes * 60_000)), options.exceptBookingId ? ne(schema.busyEntries.bookingId, options.exceptBookingId) : undefined));
  const taken = withOwnBreak(
    rows.map((row) => ({ start: row.start, end: row.end, ownCallEnd: row.customerId === hostId ? row.callEnd : null })),
    breakMinutes,
  ).filter((entry) => entry.end > from);
  // A time she keeps for one person holds her like a call (plans/56, decision 5). `exceptKeptTimeId`: the kept time
  // that is itself being booked, which must not count as "taken by something else".
  const kept = (await keptStretchesOf(reader, hostId, from, breakMinutes)).filter((stretch) => stretch.id !== options.exceptKeptTimeId);
  return [...taken, ...kept.map(({ start, end }) => ({ start, end }))];
}

/** A host's break as her calendar has it now. As in offerOf: never less than the time kept free after every call, also for a break stored before that rule. A person without a calendar has no break. */
async function breakOfToday(reader: Pick<typeof db, "select">, hostId: string): Promise<number> {
  const [calendar] = await reader.select({ breakMinutes: schema.hostCalendars.breakMinutes }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  return calendar ? Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES) : 0;
}

/**
 * The one question "is this kept time still open now" (plans/69-home-page-in-order.md, choice R), as a condition on
 * its row: not booked, not removed, its start still to come, and, for a time she proposed in place of a request, not
 * expired. Everyone who reads a kept time asks it here: her taken times and her list, booking it, the card step,
 * removing it, and more time for a call under way. So an expired proposal can neither be booked nor stand in the way.
 */
export function keptOpenAt(now: Date) {
  return and(isNull(schema.keptTimes.endedAt), gt(schema.keptTimes.startsAt, now), or(isNull(schema.keptTimes.expiresAt), gt(schema.keptTimes.expiresAt, now)));
}

/**
 * The times a host is keeping for one person each that are still open (plans/56-a-time-for-one-person.md; `keptOpenAt`).
 * Soonest first. One reader for everyone who asks: what she is taken for, the yes to a request, her own list and its limits.
 */
export async function openKeptTimesOf(reader: Pick<typeof db, "select">, hostId: string, now: Date): Promise<KeptTime[]> {
  return reader
    .select()
    .from(schema.keptTimes)
    .where(and(eq(schema.keptTimes.hostId, hostId), keptOpenAt(now)))
    .orderBy(asc(schema.keptTimes.startsAt));
}

/** What those kept times hold of her time, each with whom it is for: from its start to its end and the break after it. */
async function keptStretchesOf(reader: Pick<typeof db, "select">, hostId: string, now: Date, breakMinutes: number): Promise<Array<Interval & { id: string; customerId: string }>> {
  return (await openKeptTimesOf(reader, hostId, now)).map((kept) => ({
    id: kept.id,
    customerId: kept.customerId,
    start: kept.startsAt,
    end: new Date(kept.startsAt.getTime() + (kept.lengthMinutes + breakMinutes) * 60_000),
  }));
}

/**
 * The one rule for "can this kept time be booked right now" (plans/56, decision 7), used by the box on the
 * host's page, the booking page and the sending itself. It gives the kept time, or null: it is open, it is
 * this person's and this host's, its length is still one she offers and she can be booked, its start is not
 * too soon (`keptStartBookable`), the two may act with each other (both accounts open, neither paused, no
 * block either way), and nothing else takes the host for the call and the break after it.
 *
 * `offer` is what the host offers as the caller holds it: at the card step it carries the terms fixed on
 * the request, as for any request. Null says nothing about why: from outside, a kept time that fails looks
 * like any time that is no longer open.
 */
export async function keptTimeToBook(reader: Pick<typeof db, "select">, input: { keptTimeId: string; customerId: string; offer: Offer; now: Date }): Promise<KeptTime | null> {
  const { offer, now } = input;
  if (!isUuid(input.keptTimeId)) return null;
  const [kept] = await reader.select().from(schema.keptTimes).where(and(eq(schema.keptTimes.id, input.keptTimeId), keptOpenAt(now)));
  if (!kept || kept.hostId !== offer.hostId || kept.customerId !== input.customerId) return null;
  if (!offer.canTakePaid || !offer.lengths.includes(kept.lengthMinutes)) return null;
  if (!keptStartBookable({ now, startsAt: kept.startsAt })) return null;
  if (!(await mayStillAct(kept.hostId, kept.customerId, reader))) return null;
  const until = new Date(kept.startsAt.getTime() + (kept.lengthMinutes + offer.breakMinutes) * 60_000);
  const taken = await takenAsHost(reader, kept.hostId, now, { exceptKeptTimeId: kept.id });
  return taken.some((entry) => touches(entry, kept.startsAt, until)) ? null : kept;
}

/**
 * Whether a time can no longer be asked for only because it is too close (plans/101-booking-on-short-notice.md,
 * rule 9): it has not started, and it starts sooner than her shortest notice from now. Asked by the clock alone,
 * of an offer the caller already holds: whoever may not see her times has been turned away before this.
 */
export function tooSoonToAsk(offer: Pick<Offer, "noticeMinutes">, startsAt: Date, now: Date): boolean {
  return startsAt > now && startsAt < earliestStartFor({ now, noticeMinutes: offer.noticeMinutes });
}

/**
 * The same for a time the host keeps for one person: it is open, it is this person's and this host's, it has not
 * started, and it starts sooner than a kept time can be booked (10 minutes, whatever her notice: rule 6). Anyone
 * else's kept time answers false here, and so reads "no longer open" like a time that never was. (A host who can
 * no longer be paid is asked about by the caller first, as the asking page does: her kept time is "no longer open".)
 */
export async function keptTooSoon(reader: Pick<typeof db, "select">, input: { keptTimeId: string; customerId: string; hostId: string; now: Date }): Promise<boolean> {
  if (!isUuid(input.keptTimeId)) return false;
  const [kept] = await reader.select().from(schema.keptTimes).where(and(eq(schema.keptTimes.id, input.keptTimeId), keptOpenAt(input.now)));
  if (!kept || kept.hostId !== input.hostId || kept.customerId !== input.customerId) return false;
  if (!(await mayStillAct(kept.hostId, kept.customerId, reader))) return false;
  return kept.startsAt > input.now && !keptStartBookable({ now: input.now, startsAt: kept.startsAt });
}

/**
 * What the rule for open times is given. This is the one place where member-only hours are told
 * apart: everyone who is not booking as a member gets the general stretches only, before they are
 * joined together; and of a date with its own hours, the general blocks only. A member gets every stretch. The earliest
 * start is the host's notice for everyone (plans/101-booking-on-short-notice.md, rule 1): a paid call no longer needs longer.
 */
export function slotInput(offer: Offer, busy: Interval[], lengthMinutes: number, now: Date, as: "anyone" | "member" = "anyone") {
  return {
    timeZone: offer.timeZone,
    weekly: stretchesFor(offer.weekly, as),
    // Every date stays in the list, also one with nothing for this person: it is closed for them, not "as usual".
    dates: ownDaysFor(offer.dates, as),
    timeOff: offer.timeOffLastOver ? [offer.timeOffLastOver, ...offer.timeOff] : offer.timeOff,
    busy,
    lengthMinutes,
    breakMinutes: offer.breakMinutes,
    now,
    earliestStart: earliestStartFor({ now, noticeMinutes: offer.noticeMinutes }),
    horizonWeeks: offer.horizonWeeks,
  };
}

/**
 * The start times a customer can ask this host for, for one call length. Worked out fresh each time. Also for a
 * host whom Stripe has not approved yet (`takesRequests`; plans/176): whoever offers these times for anything but
 * an ordinary request asks `canTakePaid` first.
 */
export async function openTimes(offer: Offer, lengthMinutes: number, now: Date): Promise<Date[]> {
  if (!offer.lengths.includes(lengthMinutes) || !offer.takesRequests) return [];
  const [{ waiting }] = await db
    .select({ waiting: sql<number>`count(*)::int` })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.hostId, offer.hostId), eq(schema.bookings.stage, "waiting")));
  if (waiting >= LIMITS.perHost) return [];
  // Everything the host is taken for: calls they accepted (with the break), and their own requests elsewhere.
  return openStarts(slotInput(offer, await takenAsHost(db, offer.hostId, now), lengthMinutes, now));
}

// ---------------------------------------------------------------------------
// Asking
// ---------------------------------------------------------------------------

type Person = { id: string; name: string; email: string };

/** Checks, with both calendars locked, that this request may be sent right now. Throws BookingError if not. */
async function checkMayAsk(tx: Tx, offer: Offer, booking: { id?: string; customerId: string; startsAt: Date; lengthMinutes: number; totalCents: number; source?: string; keptTimeId?: string | null; nowPeriod?: string | null; payAfter?: boolean }, now: Date) {
  const instant = booking.source === "now";
  const [me] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, booking.customerId));
  if (!me || me.closedAt || me.pausedAt) throw new BookingError(NO.accountNotNow);
  if ((await switches(tx)).requestsOff) throw refused.requestsOff();
  // A customer who owes for a call that was paid for afterwards asks for no new call, paid or free (plans/85,
  // decision 8). Asked here, in the check every request passes when it is made and again when its card step is
  // finished: what he owes may have been written down while a card form was open.
  const owes = await whyOwes(tx, booking.customerId);
  // (The text is itself one of booking's sentences, `NO.owes`: src/lib/payments/owing.ts.)
  if (owes) throw new BookingError(owes);
  // A block either way looks, from here, exactly like a time that is no longer open.
  if (await isBlockedEitherWay(booking.customerId, offer.hostId, tx)) throw new BookingError(instant ? NO.hostNotAvailable : NO_LONGER_OPEN);
  if (instant) await checkMayAskNow(tx, offer, booking, now);
  else if (booking.keptTimeId) {
    // A time the host keeps for this person (plans/56, decision 8): its own rule stands in for her open times. The
    // request carries the kept time's own start and length; one that says anything else is not a request for it.
    const kept = await keptTimeToBook(tx, { keptTimeId: booking.keptTimeId, customerId: booking.customerId, offer, now });
    if (!kept && offer.canTakePaid && (await keptTooSoon(tx, { keptTimeId: booking.keptTimeId, customerId: booking.customerId, hostId: offer.hostId, now }))) throw refused.tooSoonKept();
    if (!kept || kept.startsAt.getTime() !== booking.startsAt.getTime() || kept.lengthMinutes !== booking.lengthMinutes) throw new BookingError(NO_LONGER_OPEN);
  } else if (tooSoonToAsk(offer, booking.startsAt, now)) {
    // Said before the look at whether the time is still open, and after the look at who may see her times at all
    // (her offer, the block): so it tells nobody anything her page does not (plans/101, rule 9).
    throw refused.tooSoon(offer.displayName, offer.noticeMinutes);
  } else if (!isOpenStart(booking.startsAt, slotInput(offer, await takenAsHost(tx, offer.hostId, now), booking.lengthMinutes, now))) {
    throw new BookingError(NO_LONGER_OPEN);
  }
  // Before a first free call, the customer confirms who they are (a paid call has a card behind it).
  // A host can ask the same of everyone. Only the customer's own passed check counts.
  const free = booking.totalCents === 0;
  if ((free || offer.verifiedOnly) && !(await identityState(booking.customerId, tx)).passed) {
    throw new BookingError(free ? NO.confirmIdFree : NO.confirmIdHost);
  }
  const count = async (...conditions: Parameters<typeof and>) =>
    (await tx.select({ n: sql<number>`count(*)::int` }).from(schema.bookings).where(and(...conditions)))[0].n;
  const mine = eq(schema.bookings.customerId, booking.customerId);
  const thisHost = eq(schema.bookings.hostId, offer.hostId);
  const waiting = eq(schema.bookings.stage, "waiting");
  // Requests sent in the last 24 hours. A booking made with a membership is not a request (it needs no answer and is
  // paid for already), so it is not counted here: booking as a member never uses up someone's ordinary requests.
  // Nor is a request the host replaced with a time she proposed (plans/69, choice P): without this, someone who had
  // asked her three times that day could not book the time she offers. Nor, for the same reason, a request its host
  // has since invited him for (plans/155): that request ended as it ended, and its ending is not rewritten.
  const sentSince = and(
    gt(schema.bookings.requestedAt, new Date(now.getTime() - DAY)),
    ne(schema.bookings.source, "member"),
    sql`${schema.bookings.endedReason} is distinct from ${PASSED_OVER.proposed}`,
    sql`not exists (select 1 from ${schema.timeProposals} where ${schema.timeProposals.bookingId} = ${schema.bookings.id} and ${schema.timeProposals.invitation})`,
  );

  if ((await count(mine, thisHost, waiting)) >= LIMITS.waitingPerHost) {
    throw refused.waitingPerHost();
  }
  if ((await count(mine, waiting)) >= LIMITS.waitingTotal) {
    throw refused.waitingTotal();
  }
  if ((await count(mine, thisHost, sentSince)) >= LIMITS.sentPerHostPerDay || (await count(mine, sentSince)) >= LIMITS.sentPerDay) {
    throw new BookingError(NO.sentToday);
  }
  if (booking.totalCents === 0) {
    const upcomingFree = await count(mine, inArray(schema.bookings.stage, ["waiting", "accepted"]), eq(schema.bookings.totalCents, 0), gt(schema.bookings.startsAt, now));
    if (upcomingFree >= LIMITS.upcomingFree) throw refused.upcomingFree();
  }
  // A "no" from her is a no to that time, not to the person (plans/101-booking-on-short-notice.md, rule 10): there is
  // no wait after a decline. What keeps a person from asking too often are the limits above, and her block.
  if ((await count(thisHost, waiting, eq(schema.bookings.startsAt, booking.startsAt))) >= LIMITS.perStart || (await count(thisHost, waiting)) >= LIMITS.perHost) {
    throw new BookingError(NO.hostFull);
  }
}

/** The extra rules for an instant request: the host is really available, the length still fits, and the instant limits. */
async function checkMayAskNow(tx: Tx, offer: Offer, booking: { id?: string; customerId: string; lengthMinutes: number; nowPeriod?: string | null; payAfter?: boolean }, now: Date) {
  const open = await instantOffer(offer.hostId, now, tx);
  // A request keeps the rules it was made under (plans/85): one made without a length is not sent on as one with,
  // and the other way round, if the host began or stopped charging while its card was being entered.
  if (!open || open.payAfter !== (booking.payAfter ?? false) || (!open.payAfter && !open.lengths.includes(booking.lengthMinutes))) throw new BookingError(NO.hostNotAvailable);
  if (open.payAfter) {
    // The one who asks must be free too: nothing of their own running, and nothing starting within 10 minutes (the
    // call would have to end 2 minutes before it). At the card step the request holds none of their time yet.
    const mine = await busyOf(tx, booking.customerId, now);
    if (takenNow(mine, now) || bookedSoon(mine, now)) throw refused.takenSoon();
  }
  // A request that was made a while ago and is only now sent on (its card was being entered) belongs to the period
  // it was asked in. If the host has switched off and on again since, that is another period: to this request she
  // is no longer available (plans/45-phone-apps/11-available-now.md, decision 2).
  if (booking.id !== undefined && (booking.nowPeriod ?? null) !== open.period) throw new BookingError(NO.hostNotAvailable);
  const refusal = await askNowRefusal(tx, { customerId: booking.customerId, hostId: offer.hostId, exceptBookingId: booking.id }, now);
  if (refusal) throw refusal;
}

/**
 * The limits on one person's requests for a call now with one host, as the refusal to throw, or null: a
 * request of theirs for a call now already waits, they have asked very often today, or this host said no to them
 * (or did not answer them) in the last minutes. Asked when a request is sent, and by "told when she is available
 * now" before it tells anybody (plans/160-available-now-in-my-hours.md): nobody is called to a button that refuses.
 */
export async function askNowRefusal(reader: Pick<typeof db, "select">, asking: { customerId: string; hostId: string; exceptBookingId?: string }, now: Date): Promise<BookingError | null> {
  const count = async (...conditions: Parameters<typeof and>) =>
    (await reader.select({ n: sql<number>`count(*)::int` }).from(schema.bookings).where(and(...conditions)))[0].n;
  const mine = eq(schema.bookings.customerId, asking.customerId);
  const instant = eq(schema.bookings.source, "now");
  const notThis = asking.exceptBookingId ? ne(schema.bookings.id, asking.exceptBookingId) : undefined;
  if ((await count(mine, instant, inArray(schema.bookings.stage, ["card", "waiting"]), notThis)) >= NOW.outstandingPerCustomer) {
    return new BookingError(NO.nowAlready);
  }
  // Every try counts, including ones that never reached the host.
  if ((await count(mine, instant, gt(schema.bookings.createdAt, new Date(now.getTime() - DAY)), notThis)) >= LIMITS.sentPerDay) {
    return new BookingError(NO.nowALot);
  }
  const toThisHost = eq(schema.bookings.hostId, asking.hostId);
  const lately = gt(schema.bookings.endedAt, new Date(now.getTime() - NOW.cooldownMinutes * 60_000));
  const declined = await count(mine, instant, toThisHost, eq(schema.bookings.stage, "declined"), eq(schema.bookings.endedReason, DECLINED_BY_HOST), lately);
  if (declined > 0) return refused.nowAfterNo();
  // The same wait after a request of theirs that she did not answer (plans/84-available-now-slide.md, decision 8).
  // Only their own unanswered request counts, not one that ended because she was slid off by someone else's.
  const unanswered = await count(mine, instant, toThisHost, eq(schema.bookings.stage, "ran_out"), eq(schema.bookings.endedReason, NOT_ANSWERED), lately);
  if (unanswered > 0) return refused.nowNotAnswered();
  return null;
}

/** Moves a request into "waiting": the customer is now taken for that time, and the host's clock starts. */
async function sendToHost(tx: Tx, booking: Booking, now: Date, paymentMethodId: string | null): Promise<Booking> {
  const instant = booking.source === "now";
  // An instant request takes the customer from now until the call could be over (the card step may have
  // taken a while, so the nominal time is worked out again here); the exact time is set when the host accepts.
  const nominalStart = instant ? latestInstantStart(now) : booking.startsAt;
  // A "paid for afterwards" request (plans/85) holds its first stretch, cut where the next thing of either person is near.
  const nominalEnd = booking.payAfter
    ? payAfterEnd({ startsAt: nominalStart, from: nominalStart, minutes: PAY_AFTER.firstMinutes, ...(await nextStartsFor(tx, { hostId: booking.hostId, customerId: booking.customerId, exceptBookingId: booking.id, from: now })) }).endsAt
    : instant
      ? new Date(nominalStart.getTime() + booking.lengthMinutes * 60_000)
      : booking.endsAt;
  await tx.insert(schema.busyEntries).values({ bookingId: booking.id, userId: booking.customerId, startsAt: instant ? now : booking.startsAt, endsAt: takenUntil(nominalEnd) });
  const [sent] = await tx
    .update(schema.bookings)
    .set({
      startsAt: nominalStart,
      endsAt: nominalEnd,
      stage: "waiting",
      requestedAt: now,
      respondBy: instant ? instantAnswerBy(now) : answerDeadline({ startsAt: booking.startsAt, requestedAt: now }),
      // No time to pay by yet: it is written down at the host's yes, from the moment of that yes (plans/101, rule 3).
      payBy: null,
      stripePaymentMethodId: paymentMethodId,
      // The host hears about an instant request at once (and sees it on their page), never in the hourly digest.
      hostNotifiedAt: instant ? now : null,
    })
    .where(eq(schema.bookings.id, booking.id))
    .returning();
  // Post results (plans/161-post-results.md, R3 and R4): a request counts for the post that brought it the moment it is sent.
  await countRequestInStep(tx, sent, now);
  // A request for a kept time is fixed in this same step (plans/56, decision 9): the "sent" email, which says that
  // others can still ask for the time and that an answer will come, would be untrue for it.
  if (!sent.keptTimeId) await queueBookingEmails(tx, sent, "sent");
  // An instant request also rings on the host's phones: once now, and once more a minute on if it still waits
  // (plans/45-phone-apps/12-notifications.md, decision 5). Both end with the request's own time to answer, and each
  // is looked at again before it is sent.
  if (instant) {
    for (const alert of [1, 2] as const) {
      await queueNotice(tx, { to: sent.hostId, kind: "now_request", key: `sent:${sent.id}:host`, aboutId: sent.id, alert, notBefore: alert === 1 ? now : new Date(now.getTime() + 60_000), expiresAt: sent.respondBy });
    }
  }
  return sent;
}

/**
 * A customer asks a host for a time. A free request goes to the host at once.
 * A paid one first needs a card: the result then carries what the browser
 * needs to show Stripe's form, and finishCardStep() sends it on.
 *
 * `requestKey` is made when the form is shown, so pressing the button twice
 * makes one request.
 */
export async function askForCall(input: {
  customer: Person;
  hostId: string;
  startsAt: Date;
  lengthMinutes: number;
  note: string;
  requestKey: string;
  agreedToCardTerms: boolean;
  /**
   * The price and cancelling rule the customer was shown and agreed to. If the host has changed them since, nothing
   * is sent. `cardTermsVersion`: the version of the words beside the card box that the customer was shown and
   * ticked; if those words have been changed since, nothing is sent either (the tick was for the old ones). A
   * form hands in what it was sent, or null when it was sent none: null is no version, and is refused for a paid
   * request. Only code that leaves the field out altogether (the check scripts) is not asked.
   *
   * `currency`: the money the price was shown in (plans/182, part 5). The website and the phone app hand in what
   * they were sent, and nothing is sent when the host's money is another one by now. Only a caller from before
   * this (an older app, whose words came from the server and named the money) leaves it out and is not asked.
   */
  seen: { pricePer15Cents: number; freeCancelMinutes: number; cardTermsVersion?: string | null; currency?: string };
  /**
   * The request is for a time the host keeps for this customer (plans/56-a-time-for-one-person.md). The start and
   * the length are then read from the kept time's own row, and `startsAt` and `lengthMinutes` above count for
   * nothing. Everything else is as for any request, except that the call is fixed in the step that sends it (at
   * once for a free call, when the card is saved for a paid one): the host said yes by keeping the time.
   */
  keptTimeId?: string;
  /**
   * The request is for a start the person chose out of the times this host proposed to them
   * (plans/131-propose-all-free-times.md). `startsAt` is the chosen start; the length is the proposal's own. The
   * start becomes a kept time in this step, and from there everything is as for a kept time: the call is fixed in
   * the step that sends it, because she said yes by proposing.
   */
  proposalId?: string;
  /**
   * A card the person keeps in their account (plans/121-saved-cards.md): the id of the one the page showed. A paid
   * request made with it has no card step: it is sent in this step (a kept time is booked in it). If that card is
   * no longer theirs to use, nothing is made. Without one, a paid request stands at its card step as before.
   */
  savedCardId?: string | null;
  /**
   * The request is for the host's shortest call, paid partly with the person's member time
   * (plans/169-member-time-and-card-for-one-call.md): the member's minutes and the card's amount as their page
   * showed them. They are worked out again here, with the calendars locked; if they are no longer what was shown,
   * nothing is made. The request is then an ordinary one for the card's amount. Nothing is set aside in the month
   * before the host's yes.
   */
  withMemberTime?: { memberMinutes: number; cardCents: number };
  /**
   * A sending from the phone app. Two things are then different from the website's form: the wait for another
   * sending with the same key has a limit (see `queueForKey`), and the key itself must be one the server made
   * for the app not too long ago (`requestKeyLives`): an older one makes nothing.
   */
  fromApp?: boolean;
  now: Date;
}): Promise<{ booking: Booking; clientSecret: string | null }> {
  const { customer, now } = input;
  // The same test as where a request is looked up by its key (requestWithKey): a key that can make a request can find it again.
  if (!isUuid(input.requestKey)) throw new BookingError(NO.formOutOfDate);
  if (customer.id === input.hostId) throw new BookingError(NO.yourself);
  const note = input.note.replace(/\s+/g, " ").trim();
  if (note.length > LIMITS.noteMax) throw refused.noteTooLong();
  let booking: Booking;
  try {
    booking = await db.transaction(async (tx) => {
      // Before anything is looked at as it stands now: one sending at a time for one key. A form sent twice, or sent
      // again because the first answer was lost on the way, waits here until the first is through, and then finds
      // what it made. So the second can never be refused (the host has changed something meanwhile, say) while the
      // first goes on to be made.
      await queueForKey(tx, customer.id, input.requestKey, { bounded: input.fromApp === true });
      const [again] = await tx.select().from(schema.bookings).where(eq(schema.bookings.requestKey, input.requestKey));
      if (again) {
        if (again.customerId !== customer.id) throw new BookingError(NO.formOutOfDate);
        return again;
      }
      // A key the app was already told "no request was made" for makes nothing now, even if everything else would
      // be in order: this sending may be an early one that was held up on its way, arriving after a later try with
      // the same key was refused for good.
      const [spent] = await tx
        .select({ at: schema.spentRequestKeys.at })
        .from(schema.spentRequestKeys)
        .where(and(eq(schema.spentRequestKeys.customerId, customer.id), eq(schema.spentRequestKeys.requestKey, input.requestKey)));
      if (spent) throw new BookingError(KEY_SPENT);
      // The website's form never makes a request with a key of the app's kind (its own keys are of another kind):
      // an app's key that has grown too old must not find a way in through the form.
      if (!input.fromApp && requestKeyMadeAt(input.requestKey) !== null) throw new BookingError(NO.formOutOfDate);
      await lockCalendars(tx, [input.hostId, customer.id]);
      // What the host offers this person, read with the calendars locked: nothing about it can change under this request now.
      // (Her member, or a person she has invited, is not stopped by a page she has hidden from the public: `offerFor`.)
      const current = await offerFor(customer.id, input.hostId, tx);
      let { startsAt, lengthMinutes } = input;
      let keptTimeId = input.keptTimeId;
      if (current && input.proposalId !== undefined && keptTimeId === undefined) {
        // Chosen out of a proposal: the start is kept here, with the calendars locked, and is then a kept time like any other.
        const chosen = await keptForProposal(tx, { proposalId: input.proposalId, customerId: customer.id, offer: current, startsAt, now });
        if (!chosen) throw new BookingError(NO_LONGER_OPEN);
        keptTimeId = chosen.id;
      }
      if (current && keptTimeId !== undefined) {
        // A kept time says itself when it is and how long: never the link or the form. (Whether it can be booked is the
        // one rule of `keptTimeToBook`, asked again by `checkMayAsk` below like every time is.)
        const kept = await keptTimeToBook(tx, { keptTimeId, customerId: customer.id, offer: current, now });
        // (Only too close, for the person it is kept for: said as that. plans/101, rule 9.)
        if (!kept) throw current.canTakePaid && (await keptTooSoon(tx, { keptTimeId, customerId: customer.id, hostId: input.hostId, now })) ? refused.tooSoonKept() : new BookingError(NO_LONGER_OPEN);
        ({ startsAt, lengthMinutes } = kept);
      }
      // An ordinary request may be sent before Stripe has approved her payout account (plans/176, part 2). A kept
      // time (also one out of a proposal) and a call with member time need the account, as before.
      const ordinary = keptTimeId === undefined && !input.withMemberTime;
      if (!current || !current.lengths.includes(lengthMinutes) || !(ordinary ? current.takesRequests : current.canTakePaid)) throw new BookingError(NO.hostNotBookable);
      // With member time (plans/169): the two parts as they stand at this moment. They must be the parts the page
      // showed, for the host's shortest call, at a time that ends before the paid month does. Never for a kept time
      // or a time out of a proposal: those are booked the ordinary way.
      let part: PartOffer | null = null;
      if (input.withMemberTime) {
        part = keptTimeId === undefined ? await partOfferFor(tx, { customerId: customer.id, hostId: input.hostId, offer: current, now }) : null;
        const shown = input.withMemberTime;
        // Member time's own three refusals: sentences of the area "member-book-refusals" (plans/171, part 4, piece 4c).
        if (!part || part.parts.lengthMinutes !== lengthMinutes || part.parts.memberMinutes !== shown.memberMinutes || part.parts.cardCents !== shown.cardCents) throw new BookingError(PART_WORDS.changed);
        if (startsAt.getTime() + lengthMinutes * 60_000 > part.monthEndsAt.getTime()) throw new BookingError(PART_WORDS.pastMonth);
        // One such request at a time (rule 6). Said here, before a card is typed, and asked again where a request is sent.
        if (await otherPartWaiting(tx, part.monthId)) throw new BookingError(PART_WORDS.oneAtATime);
      }
      const totalCents = part ? part.parts.cardCents : bookedTotalCents(current.pricePer15Cents, lengthMinutes * 60);
      const paid = totalCents > 0;
      if (paid && totalCents < priceLimitsOf(current.currency).minChargeCents) throw new BookingError(NO.tooShortToCharge);
      if (paid && !input.agreedToCardTerms) throw new BookingError(NO.tickTheBox);
      if (current.pricePer15Cents !== input.seen.pricePer15Cents || current.freeCancelMinutes !== input.seen.freeCancelMinutes || (input.seen.currency !== undefined && input.seen.currency !== current.currency)) {
        throw new BookingError(NO.termsChanged);
      }
      await checkMayAsk(tx, current, { customerId: customer.id, startsAt, lengthMinutes, totalCents, keptTimeId }, now);
      // A customer with a chargeback cannot make a new agreement to pay (plans/47, decision 9). Asked here, where the new
      // request is written, and not in the shared check above, which the card step of a request already made uses too.
      // (In the phone app the sentence names no bank and no dispute: plans/45-phone-apps/09a, decision 5.)
      const stopped = totalCents > 0 ? await whyNoNewPayment(tx, customer.id, { forApp: input.fromApp === true }) : null;
      if (stopped) throw refused.stopped(stopped);
      // Say so now, before a card is entered, if the customer is already taken at that time.
      // (The database still has the last word when the request is finally sent.)
      const endsAt = new Date(startsAt.getTime() + lengthMinutes * 60_000);
      if (await customerTakenThen(tx, customer.id, startsAt, endsAt)) throw refused.takenThen();
      if (paid) {
        // The tick is recorded with the version of the words in force. A tick given for other words is not one for these.
        if (input.seen.cardTermsVersion !== undefined && input.seen.cardTermsVersion !== CARD_CONSENT_VERSION) {
          throw new BookingError(NO.cardWordsChanged);
        }
        // A paid request stands at the card step until its card is saved: it takes nobody's time and is not a sent
        // request, so none of the limits above counts it. These two do, whether or not a card is ever saved.
        const drafts = and(eq(schema.bookings.customerId, customer.id), eq(schema.bookings.source, "customer"), gt(schema.bookings.totalCents, 0));
        // Standing at the card step: only those whose time is not up (one past it is over, also before the helper has
        // ended it), judged by the real clock now that the calendars are locked (a request is always made at a real moment).
        const at = Date.now();
        const [{ open }] = await tx
          .select({ open: sql<number>`count(*)::int` })
          .from(schema.bookings)
          .where(and(drafts, eq(schema.bookings.stage, "card"), gt(schema.bookings.createdAt, new Date(at - LIMITS.cardStepMinutes * 60_000))));
        if (open >= LIMITS.cardStepsOpen) throw new BookingError(NO.cardStepsOpen);
        const [{ today }] = await tx.select({ today: sql<number>`count(*)::int` }).from(schema.bookings).where(and(drafts, gt(schema.bookings.createdAt, new Date(now.getTime() - DAY))));
        if (today >= LIMITS.cardStepsPerDay) throw new BookingError(NO.cardStepsToday);
      }
      // The last thing before a request is made: the app's key must still be alive. (A key that was answered "no
      // request was made" is remembered for longer than a key lives, so one that has been forgotten is too old to
      // make anything: together the two close every way back for a sending that was held up.)
      if (input.fromApp && !requestKeyLives(input.requestKey, new Date())) throw new BookingError(KEY_TOO_OLD);
      // Exactly the card the page showed, looked at under the card's lock (removing a card takes the same lock):
      // it must still be the person's, in their list and not expired, or nothing is made.
      const withSaved = paid && Boolean(input.savedCardId);
      const savedCard = withSaved ? await cardToUse(tx, { userId: customer.id, savedCardId: input.savedCardId!, now }) : null;
      if (withSaved && !savedCard) throw new BookingError(CARD_NOT_IN_ACCOUNT);
      const [draft] = await tx
        .insert(schema.bookings)
        .values({
          hostId: input.hostId,
          customerId: customer.id,
          startsAt,
          endsAt,
          lengthMinutes,
          breakMinutes: current.breakMinutes,
          pricePer15Cents: current.pricePer15Cents,
          currency: current.currency,
          totalCents,
          freeCancelMinutes: current.freeCancelMinutes,
          note,
          stage: "card",
          requestKey: input.requestKey,
          keptTimeId: keptTimeId ?? null,
          cardConsentVersion: paid ? CARD_CONSENT_VERSION : null,
          cardConsentAt: paid ? now : null,
          partMonthId: part?.monthId ?? null,
          memberMinutes: part?.parts.memberMinutes ?? null,
          memberCents: part?.parts.memberCents ?? null,
        })
        .returning();
      if (paid && !savedCard) return draft;
      // With a saved card the request is written down as that card's, like every booking's card (never a
      // membership's, never one that is already being deleted), and goes on in this same step.
      if (savedCard && (!(await bookingCardSeen(tx, draft.id, savedCard)) || (await bookingCardRemoved(tx, savedCard)))) throw new BookingError(CARD_NOT_IN_ACCOUNT);
      const sent = await sendToHost(tx, draft, now, savedCard);
      // A request for a kept time becomes a call here, in the step that sends it (plans/56, decision 9): a free one,
      // and a paid one made with a saved card. If that is refused, the refusal undoes this whole step: no request is made at all.
      return sent.keptTimeId ? fixKept(tx, sent, now) : sent;
    });
  } catch (error) {
    // (For a kept time the host is written down as taken in this step too, so the clash may be hers.)
    if (isOverlap(error)) throw input.keptTimeId !== undefined || input.proposalId !== undefined ? new BookingError(KEPT_TAKEN) : refused.takenThen();
    throw error;
  }
  return cardStepFor(booking, customer);
}

/**
 * A customer asks a host who is available now for a call right away. The
 * same path as a booked request (a card is saved first, then the host is
 * asked), with the instant rules and the instant deadlines.
 */
export async function askNow(input: {
  customer: Person;
  hostId: string;
  /** Not given for a call that is paid for afterwards, which has no length (plans/85-call-now-pay-after.md); whatever is given is ignored then. */
  lengthMinutes?: number;
  requestKey: string;
  agreedToCardTerms: boolean;
  /**
   * The price the customer was shown and agreed to. `cardTermsVersion`: which words stood beside the card box that
   * was ticked. A call now that costs something is paid for afterwards, and its sending must name those words
   * (`PAY_AFTER_CARD_VERSION`), from the website and from the phone app alike.
   */
  seen: { pricePer15Cents: number; cardTermsVersion?: string | null; /** The money the price was shown in; as for a request, only an older app leaves it out. */ currency?: string };
  /**
   * The saved card the box showed as chosen (plans/151, part 5; plans/121, decisions 13 and 14), for a call that
   * is paid for afterwards; null or left out for a card typed now. The bank is then asked at once whether the
   * card is good, and the request goes to the host in this same step. With `clientSecret` in the answer the bank
   * wants the person to approve the card first: the browser shows the bank's window, and the card step is finished
   * as for a typed card (`finishCardStep`).
   */
  savedCardId?: string | null;
  /**
   * A sending from the phone app, as for a booked request (`askForCall`): the wait for another sending with the
   * same key has a limit, a key that was answered "no request was made" makes nothing, the key must be one the
   * server made for the app not too long ago, and a refusal for a bank dispute is said in the app's words.
   */
  fromApp?: boolean;
  now: Date;
}): Promise<{ booking: Booking; clientSecret: string | null }> {
  const { customer, now } = input;
  if (!/^[0-9a-f-]{36}$/i.test(input.requestKey)) throw new BookingError(NO.formOutOfDate);
  if (customer.id === input.hostId) throw new BookingError(NO.yourself);
  // A request this key has already made is gone on with as it was made, whatever the host does meanwhile: a
  // sending whose answer got lost finds its request again (and a saved card's check is taken up where it stood).
  const [made] = await db.select().from(schema.bookings).where(eq(schema.bookings.requestKey, input.requestKey));
  if (made && made.customerId === customer.id && made.source === "now" && made.stripePaymentMethodId && made.stage === "card") return savedCardStepFor(made, customer, now);
  const open = await instantOffer(input.hostId, now);
  const payAfter = open?.payAfter ?? false;
  if (!open || (!payAfter && (input.lengthMinutes === undefined || !open.lengths.includes(input.lengthMinutes)))) throw new BookingError(NO.hostNotAvailable);
  // Paid for afterwards: no length is chosen. The request carries its first stretch in place of one, and that
  // stretch's price, which nobody is shown as the price of the call.
  const lengthMinutes = payAfter ? PAY_AFTER.firstMinutes : input.lengthMinutes!;
  const totalCents = bookedTotalCents(open.offer.pricePer15Cents, lengthMinutes * 60);
  const paid = totalCents > 0;
  if (paid && totalCents < priceLimitsOf(open.offer.currency).minChargeCents) throw new BookingError(NO.tooShortToCharge);
  if (paid && !input.agreedToCardTerms) throw new BookingError(NO.tickTheBox);
  // A tick given for other words is not one for these (as for a booked request). A call now that costs something
  // is always paid for afterwards, and the sending must say which words it showed: a page that does not show
  // them (and so sends none) cannot have had them agreed to.
  const cardWords = input.seen.cardTermsVersion;
  if (paid && (!cardWords || !PAY_AFTER_CARD_VERSIONS.includes(cardWords))) {
    throw new BookingError(NO.cardWordsChanged);
  }

  let booking: Booking;
  try {
    booking = await db.transaction(async (tx) => {
      // From the phone app: one sending at a time for one key, taken before the calendars (the order `askForCall` takes them in).
      if (input.fromApp) await queueForKey(tx, customer.id, input.requestKey, { bounded: true });
      await lockCalendars(tx, [input.hostId, customer.id]);
      const [again] = await tx.select().from(schema.bookings).where(eq(schema.bookings.requestKey, input.requestKey));
      if (again) {
        if (again.customerId !== customer.id) throw new BookingError(NO.formOutOfDate);
        return again;
      }
      if (input.fromApp) {
        // A key the app was already told "no request was made" for makes nothing now (see `askForCall`).
        const [spent] = await tx
          .select({ at: schema.spentRequestKeys.at })
          .from(schema.spentRequestKeys)
          .where(and(eq(schema.spentRequestKeys.customerId, customer.id), eq(schema.spentRequestKeys.requestKey, input.requestKey)));
        if (spent) throw new BookingError(KEY_SPENT);
      }
      // Asking again replaces an instant request of theirs that never got past the card step (the form
      // was abandoned, or could not be shown): it never reached a host, and without this the person
      // would be told they "already have a request" until it timed out. It still counts as a try today.
      await tx
        .update(schema.bookings)
        .set({ stage: "ran_out", endedReason: "replaced by a newer request", endedAt: now })
        .where(and(eq(schema.bookings.customerId, customer.id), eq(schema.bookings.source, "now"), eq(schema.bookings.stage, "card")));
      const current = await offerOf(input.hostId, tx);
      if (!current || !current.canTakePaid) throw new BookingError(NO.hostNotAvailable);
      if (current.pricePer15Cents !== input.seen.pricePer15Cents || current.pricePer15Cents !== open.offer.pricePer15Cents || current.currency !== open.offer.currency || (input.seen.currency !== undefined && input.seen.currency !== current.currency)) {
        throw new BookingError(NO.priceChanged);
      }
      // The nominal time: as late as the call could start if the host takes their full time to answer.
      // The real time is set when the host accepts.
      const startsAt = latestInstantStart(now);
      // (For a call that is paid for afterwards `checkMayAsk` also looks at the asker's own time, and the first
      // stretch is cut where the next thing of either person is near: plans/85, decision 13.)
      await checkMayAsk(tx, current, { customerId: customer.id, startsAt, lengthMinutes, totalCents, source: "now", payAfter }, now);
      const endsAt = payAfter
        ? payAfterEnd({ startsAt, from: startsAt, minutes: lengthMinutes, ...(await nextStartsFor(tx, { hostId: input.hostId, customerId: customer.id, from: now })) }).endsAt
        : new Date(startsAt.getTime() + lengthMinutes * 60_000);
      // (As for a booked request: plans/47, decision 9; and in the phone app the sentence names no bank and no dispute.)
      const stopped = totalCents > 0 ? await whyNoNewPayment(tx, customer.id, { forApp: input.fromApp === true }) : null;
      if (stopped) throw refused.stopped(stopped);
      const taken = !payAfter && (await busyOf(tx, customer.id, now)).some((b) => b.start < takenUntil(endsAt) && b.end > now);
      if (taken) throw refused.takenNow();
      // The last thing before a request is made: the app's key must still be alive (see `askForCall`).
      if (input.fromApp && !requestKeyLives(input.requestKey, new Date())) throw new BookingError(KEY_TOO_OLD);
      // Exactly the saved card the box showed, looked at under the card's lock, as for a booked request. It is
      // written on the request in this same step, so that removing the card from the account meanwhile does not
      // delete it at Stripe while the bank is being asked (`removeCard`, `deleteLeftCards`).
      const withSaved = paid && Boolean(input.savedCardId);
      const savedCard = withSaved ? await cardToUse(tx, { userId: customer.id, savedCardId: input.savedCardId!, now }) : null;
      if (withSaved && !savedCard) throw new BookingError(CARD_NOT_IN_ACCOUNT);
      const [draft] = await tx
        .insert(schema.bookings)
        .values({
          hostId: input.hostId,
          customerId: customer.id,
          startsAt,
          endsAt,
          lengthMinutes,
          // The host's break is for booked calls (plans/85, decision 1): after a call that is paid for afterwards
          // she is kept free the 2 minutes everyone is.
          breakMinutes: payAfter ? AFTER_CALL_MINUTES : current.breakMinutes,
          pricePer15Cents: current.pricePer15Cents,
          currency: current.currency,
          totalCents,
          payAfter,
          // An instant call can be cancelled for free until it starts. Never a late-cancellation charge.
          freeCancelMinutes: 0,
          note: "",
          stage: "card",
          source: "now",
          // The period it is asked in, read with the host's calendar locked: the request belongs to it from here on.
          nowPeriod: current.availablePeriod,
          requestKey: input.requestKey,
          // (The words that were shown: a phone app's "this call only" is a wording of its own, and saves no card.)
          cardConsentVersion: paid ? cardWords : null,
          cardConsentAt: paid ? now : null,
          stripePaymentMethodId: savedCard,
        })
        .returning();
      // (Never a membership's or a contribution's card, and never one that is already being deleted.)
      if (savedCard && (!(await bookingCardSeen(tx, draft.id, savedCard)) || (await bookingCardRemoved(tx, savedCard)))) throw new BookingError(CARD_NOT_IN_ACCOUNT);
      return paid ? draft : sendToHost(tx, draft, now, null);
    });
  } catch (error) {
    if (isOverlap(error)) throw refused.takenNow();
    throw error;
  }
  return booking.stage === "card" && booking.stripePaymentMethodId ? savedCardStepFor(booking, customer, now) : cardStepFor(booking, customer);
}

/**
 * A call now that was asked for with a saved card (plans/151-call-now-starts-at-accept.md, part 5): the bank is
 * asked whether the card is still good, with nothing typed (plans/121-saved-cards.md, decision 14), and the
 * request then goes on exactly as after a card typed now (`finishCardStep`: a prepaid card, a card that still
 * owes, the host gone meanwhile). Three ways out:
 *
 * - the bank says yes: the request is sent, or has ended with its reason, and comes back as it stands;
 * - the bank wants the person to approve the card: `clientSecret` for the bank's window in the browser. The
 *   request waits at its card step, and the browser then calls the address a typed card calls;
 * - the bank says no: the request ends here, and the person is told to choose another card.
 *
 * Anything else (Stripe did not answer) is thrown as it is: it cannot be told how the check stands, and the same
 * key asks the same question again (one check at Stripe however often: its own once-only label).
 */
async function savedCardStepFor(found: Booking, customer: Person, now: Date): Promise<{ booking: Booking; clientSecret: string | null }> {
  let booking = found;
  if (booking.stage !== "card" || !booking.stripePaymentMethodId) return { booking, clientSecret: null };
  if (!(await mayStillAct(booking.hostId, booking.customerId))) return { booking, clientSecret: null };
  const refuse = async (setupId: string | null): Promise<never> => {
    await db
      .update(schema.bookings)
      .set({ stage: "ran_out", endedReason: CARD_NOT_CHECKED_REASON, endedAt: new Date(), ...(setupId ? { stripeSetupIntentId: setupId } : {}) })
      .where(and(eq(schema.bookings.id, booking.id), eq(schema.bookings.stage, "card")));
    throw new BookingError(NOW_REFUSALS.cardNotChecked);
  };
  let setup: Stripe.SetupIntent;
  try {
    setup = booking.stripeSetupIntentId
      ? await stripe().setupIntents.retrieve(booking.stripeSetupIntentId)
      : await stripe().setupIntents.create(
          {
            customer: await stripeCustomerFor(customer),
            payment_method: booking.stripePaymentMethodId,
            confirm: true,
            usage: "off_session",
            allowed_payment_method_types: ["card"],
            // The bank's own window, if it wants one, is shown by Stripe's script in the box: never another page.
            use_stripe_sdk: true,
            metadata: { bookingId: booking.id },
          },
          { idempotencyKey: `setup-saved:${booking.id}` },
        );
  } catch (error) {
    // Only the bank's own "no" ends the request. (Stripe hands the check it made back with that refusal.)
    if (!(error instanceof Stripe.errors.StripeCardError)) throw error;
    return refuse((error as { setup_intent?: { id?: string } }).setup_intent?.id ?? null);
  }
  if (!booking.stripeSetupIntentId) {
    await db.update(schema.bookings).set({ stripeSetupIntentId: setup.id }).where(eq(schema.bookings.id, booking.id));
    booking = { ...booking, stripeSetupIntentId: setup.id };
  }
  if (setup.status === "succeeded") return { booking: await finishCardStep({ bookingId: booking.id, customerId: customer.id, now, live: true }), clientSecret: null };
  if (setup.status === "requires_action" && setup.client_secret) return { booking, clientSecret: setup.client_secret };
  // Still on its way at the bank: not a "no". The same press may be tried again.
  if (setup.status === "processing") throw new Error(`the check of a saved card for booking ${booking.id} is still processing`);
  return refuse(null);
}

/** For a paid request still at the card step: Stripe keeps the card. Nothing is held or charged by this. */
async function cardStepFor(found: Booking, customer: Person): Promise<{ booking: Booking; clientSecret: string | null }> {
  let booking = found;
  if (booking.stage !== "card") return { booking, clientSecret: null };
  // Nor while the two may no longer act (the host's account was paused or closed a moment ago, say, and her
  // requests are not tidied up yet): no card is asked for on a request that can no longer be sent. Looked at here,
  // before anything is asked of Stripe, so that every way into the card step shares it: the request's own page, and
  // a sending that finds the request already made (plans/45-phone-apps/09a, decision 6).
  if (!(await mayStillAct(booking.hostId, booking.customerId))) return { booking, clientSecret: null };
  // A call now that was begun with a saved card has its own step (`savedCardStepFor`), and never a second one for
  // a card typed now: two card steps of one request could each save a card, and only one would be known here.
  if (booking.stripePaymentMethodId) return { booking, clientSecret: null };

  const setup = booking.stripeSetupIntentId
    ? await stripe().setupIntents.retrieve(booking.stripeSetupIntentId)
    : await stripe().setupIntents.create(
        {
          customer: await stripeCustomerFor(customer),
          usage: "off_session",
          allowed_payment_method_types: ["card"],
          metadata: { bookingId: booking.id },
        },
        { idempotencyKey: `setup:${booking.id}` },
      );
  if (!booking.stripeSetupIntentId) {
    await db.update(schema.bookings).set({ stripeSetupIntentId: setup.id }).where(eq(schema.bookings.id, booking.id));
    booking = { ...booking, stripeSetupIntentId: setup.id };
  }
  if (!setup.client_secret) throw new BookingError(NO.cardStepNotMade);
  return { booking, clientSecret: setup.client_secret };
}

/**
 * The card step of a paid request that is still at it, for the customer who made it: what
 * Stripe's form needs. If the step could not be made when the request was (Stripe did not
 * answer then), it is made now. Null for anything that is not this person's own request at its
 * card step. Nothing is held or charged by this, and nothing about the request changes.
 */
export async function cardStepOf(input: { bookingId: string; customer: Person; now: Date }): Promise<{ booking: Booking; clientSecret: string } | null> {
  const found = await bookingFor(input.bookingId, input.customer.id);
  if (!found || found.role !== "customer" || found.booking.stage !== "card") return null;
  // Past its time the request is over, also in the moments before the helper has written that down.
  if (!cardStepOpen(found.booking.createdAt, input.now)) return null;
  // (`cardStepFor` hands out nothing while the two may no longer act.)
  const step = await cardStepFor(found.booking, input.customer);
  return step.clientSecret ? { booking: step.booking, clientSecret: step.clientSecret } : null;
}

/**
 * The customer has entered their card. We ask Stripe ourselves whether it was
 * really saved, check everything again, and only then send the request to the
 * host. Safe to call again, and safe to call late: an unfinished request that
 * has ended is never brought back.
 *
 * `live` is set by the two addresses that people's browsers and phones call. Asking Stripe and
 * waiting for the locks take time, so for them everything is judged and dated by the clock at the
 * moment of deciding, with every lock held, not by `now` from when the question came in. A check
 * script that works with a clock of its own leaves `live` out, and is judged by the `now` it
 * hands in. One thing is measured by the real clock for everyone: whether the card step's time is
 * up, since the moment the request was made is always a real one.
 */
export async function finishCardStep(input: { bookingId: string; customerId: string; now: Date; live?: boolean }): Promise<Booking> {
  const [before] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, input.bookingId));
  if (!before || before.customerId !== input.customerId) throw new BookingError(NO.requestNotFound);
  if (before.stage !== "card" || !before.stripeSetupIntentId) return before;
  // The card itself is read too: for a call that is paid for afterwards its kind decides whether it may be used
  // (plans/85, decision 9), and a card that joins the person's cards is written down as Stripe names it (plans/121).
  const setup = await stripe().setupIntents.retrieve(before.stripeSetupIntentId, { expand: ["payment_method"] });
  if (setup.status !== "succeeded" || setup.metadata?.bookingId !== before.id) return before;
  const paymentMethodId = typeof setup.payment_method === "string" ? setup.payment_method : setup.payment_method?.id;
  if (!paymentMethodId) return before;
  const savedCard = typeof setup.payment_method === "object" ? (setup.payment_method?.card ?? null) : null;

  try {
    return await db.transaction(async (tx) => {
      await lockCalendars(tx, [before.hostId, before.customerId]);
      const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.id, before.id)).for("update");
      if (booking.stage !== "card") return booking;
      // A card belongs to a booking or to a membership, never both. From here on it is remembered as a booking's.
      const mine = await bookingCardSeen(tx, booking.id, paymentMethodId);
      // The moment of deciding: Stripe has been asked and every lock is held (the calendars', and the card's just
      // above). Whether the host is still there for a call asked for "now", and from when her time to answer runs,
      // are judged and dated by it.
      const real = new Date();
      const at = input.live ? real : input.now;
      const end = (reason: string) =>
        tx
          .update(schema.bookings)
          // The card is kept on the row so the helper can remove it from Stripe (never a membership's card).
          .set({ stage: "ran_out", endedReason: reason, endedAt: at, stripePaymentMethodId: mine ? paymentMethodId : null })
          .where(eq(schema.bookings.id, booking.id))
          .returning()
          .then((rows) => rows[0]);
      if (!mine) return end("that card is saved for a membership, so it cannot be used for a booking; please ask again with another card");
      // A call now begun with a saved card names that card already (`askNow`): the card the bank was asked about
      // must be that one.
      if (booking.stripePaymentMethodId && booking.stripePaymentMethodId !== paymentMethodId) return end(CARD_NOT_CHECKED_REASON);
      // A saved card of another of this customer's bookings, which that booking's clean-up removed a moment ago
      // (plans/65-approve-with-the-saved-card.md): it can no longer be held, so the request ends here and is not sent.
      if (await bookingCardRemoved(tx, paymentMethodId)) return end("that card is no longer saved, so it cannot be used for this request; please ask again and enter your card");
      // Nor a card that has left someone's cards (plans/121-saved-cards.md): it is used for nothing new, also when
      // its id is handed to Stripe by hand in place of a card typed now. (It may still be at Stripe for an older request.)
      if (await leftACardList(tx, paymentMethodId)) return end("that card is no longer saved, so it cannot be used for this request; please ask again and enter your card");
      // Under a wording that says so, the card joins the person's cards (plans/121-saved-cards.md), whatever becomes
      // of this request: they were told it is saved when they pressed the button. A call now too, since its own
      // wording says so (plans/151, part 5; a card it was asked for with is in the list already, and stays as it is).
      if ((booking.source === "customer" || booking.source === "now") && cardStaysInAccount(booking.cardConsentVersion)) {
        await keepCard(tx, { userId: booking.customerId, paymentMethodId, card: savedCard, version: booking.cardConsentVersion!, now: real });
      }
      // The card step lasts as long as the customer was told, and no longer: past it the request ends here, in the
      // helper's own words, whether or not the helper has been by. (The card is kept on the row so the helper removes it.)
      if (!cardStepOpen(booking.createdAt, real)) return end("the card was not entered in time");
      if (booking.payAfter) {
        // A call that is paid for afterwards (plans/85-call-now-pay-after.md, decision 9): a prepaid card, and one
        // whose kind Stripe cannot tell, is refused here, the first moment the card is known. What Stripe says of it
        // is written down with the request: its kind, and Stripe's mark of the card number (decision 10).
        const funding = savedCard?.funding ?? "unknown";
        await tx.update(schema.bookings).set({ cardFunding: funding, cardFingerprint: savedCard?.fingerprint ?? null }).where(eq(schema.bookings.id, booking.id));
        // (A card without Stripe's mark is refused the same way: it could not be told apart from one that owes.)
        if (!cardAllowedForPayAfter(funding) || !savedCard?.fingerprint) return end(PAY_AFTER_CARD_REFUSED);
        // A card that still owes for such a call, on this account or any other, is not taken for another (decision 10).
        if (await cardOwes(tx, savedCard.fingerprint)) return end(CARD_OWES);
      }
      // (As this person may ask her: her member's request is not stopped by a page she has hidden from the public.)
      const offer = await offerFor(booking.customerId, booking.hostId, tx);
      // A request whose card step is finished must reach her, also before Stripe has approved her (plans/176, part 2).
      if (!offer || !(isOrdinaryRequest(booking) ? offer.takesRequests : offer.canTakePaid)) return end("the host can no longer be booked");
      // Nor in another money than her price is in now (plans/182, part 11): she changed her country while this card
      // form was open, and the money of her price with it. A change of country ends the requests that wait for
      // her; this one had not been sent yet. Its customer asks again at the new price.
      if (offer.currency !== asPriceCurrency(booking.currency)) return end("the host can no longer be booked");
      // The deadlines come from the terms fixed on this request, so the time is checked against those
      // same terms, not against whatever the host's settings are now.
      const asAsked = { ...offer, pricePer15Cents: booking.pricePer15Cents, currency: asPriceCurrency(booking.currency), freeCancelMinutes: booking.freeCancelMinutes, breakMinutes: booking.breakMinutes };
      try {
        await checkMayAsk(tx, asAsked, booking, at);
      } catch (error) {
        if (error instanceof BookingError) return end(error.message);
        throw error;
      }
      // With member time (plans/169, rule 6): another such request of his may have been sent while the card form was open.
      if (await otherPartWaiting(tx, booking.partMonthId, booking.id)) return end(PART_WORDS.oneAtATime);
      if (!booking.keptTimeId) return sendToHost(tx, booking, at, paymentMethodId);
      // A request for a kept time becomes a call in the step that sends it (plans/56, decision 9). The sending and the
      // fixing are one step inside this one: if the fixing is refused, the sending is undone with it, and the request
      // ends at its card step like any other that could not be sent. Nothing half-written stays.
      try {
        return await tx.transaction(async (inner) => fixKept(inner, await sendToHost(inner, booking, at, paymentMethodId), at));
      } catch (error) {
        if (error instanceof BookingError) return end(error.message);
        throw error;
      }
    });
  } catch (error) {
    if (!isOverlap(error)) throw error;
    // The customer took another request or call at that time while entering the card. (For a kept time, which is
    // fixed in that same step, the one who is taken may also be the host.)
    const ended = await db.transaction(async (tx) => {
      // The booking first, then the card: the same order as above, so the two can never wait for each other.
      const [still] = await tx.select({ stage: schema.bookings.stage }).from(schema.bookings).where(eq(schema.bookings.id, before.id)).for("update");
      if (still?.stage !== "card") return undefined;
      const mine = await bookingCardSeen(tx, before.id, paymentMethodId);
      // The card they typed joins their cards all the same, as they were told when they pressed the button
      // (plans/121-saved-cards.md): the step above, which had written it down, was undone as a whole.
      if (mine && (before.source === "customer" || before.source === "now") && cardStaysInAccount(before.cardConsentVersion) && !(await bookingCardRemoved(tx, paymentMethodId)) && !(await leftACardList(tx, paymentMethodId))) {
        await keepCard(tx, { userId: before.customerId, paymentMethodId, card: savedCard, version: before.cardConsentVersion!, now: new Date() });
      }
      const [row] = await tx
        .update(schema.bookings)
        .set({ stage: "ran_out", endedReason: before.keptTimeId ? KEPT_TAKEN_REASON : `you already have a request or a call at that time, or within ${AFTER_CALL_MINUTES} minutes of it`, endedAt: input.live ? new Date() : input.now, stripePaymentMethodId: mine ? paymentMethodId : null })
        .where(and(eq(schema.bookings.id, before.id), eq(schema.bookings.stage, "card")))
        .returning();
      return row;
    });
    return ended ?? before;
  }
}

// ---------------------------------------------------------------------------
// Answering
// ---------------------------------------------------------------------------

/** Ends a waiting request without a call, frees the customer's time, and tells them. */
export async function endWaiting(
  tx: Tx,
  where: ReturnType<typeof and>,
  stage: "declined" | "passed_over" | "ran_out" | "taken_back",
  reason: string,
  now: Date,
): Promise<Booking[]> {
  const ended = await tx
    .update(schema.bookings)
    .set({ stage, endedReason: reason, endedAt: now })
    .where(and(eq(schema.bookings.stage, "waiting"), where))
    .returning();
  if (ended.length === 0) return ended;
  await tx.delete(schema.busyEntries).where(
    inArray(
      schema.busyEntries.bookingId,
      ended.map((b) => b.id),
    ),
  );
  // A request the host replaced with a time she proposed gets no email here: its customer is told once, about the
  // proposed time, in the step that ends it (`proposeTime`, plans/69, choice P).
  if (stage !== "taken_back" && reason !== PASSED_OVER.proposed) for (const booking of ended) await queueBookingEmails(tx, booking, stage);
  // An instant request that another one overtook gets no email (its page says so at once), and still an answer on
  // the customer's phones (plans/45-phone-apps/12-notifications.md).
  if (stage === "passed_over") {
    for (const booking of ended.filter((one) => one.source === "now")) {
      await queueNotice(tx, { to: booking.customerId, kind: "request_answered", key: `passed_over:${booking.id}:customer`, aboutId: booking.id, variant: "passed_over", expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) });
    }
  }
  return ended;
}

/**
 * The waiting requests of this host that a booked call of hers gets in the way of: a call she takes as a host (with
 * the break after it), or one she booked for herself as a customer (with the time kept free after it). Asked of the
 * rows that hold her time: one of hers that belongs to a call and touches the request's time or the break after it.
 *
 * Such a request does not end by itself (plans/135-a-clashing-request-stays.md): it stays on her list without
 * "Accept", and she proposes another time or declines. If the call goes away, the request can be accepted again.
 */
function timeTaken() {
  // The request's own columns are written out with their table: inside the inner question a bare "id" or
  // "starts_at" would be read as the inner rows' own.
  const request = (column: string) => sql.raw(`"bookings"."${column}"`);
  return sql`exists (
    select 1 from ${schema.busyEntries} taken
    join ${schema.bookings} theirs on theirs.id = taken.booking_id
    where taken.user_id = ${request("host_id")}
      and taken.booking_id <> ${request("id")}
      and theirs.stage = 'accepted'
      and tstzrange(taken.starts_at, taken.ends_at, '[)') && tstzrange(${request("starts_at")}, ${request("ends_at")} + make_interval(mins => ${request("break_minutes")}), '[)')
  )`;
}

/** Which of these waiting requests can no longer be accepted, because a call of their host has taken the time (`timeTaken`). */
export async function requestsWithTimeTaken(bookingIds: string[], tx: Pick<Tx, "select"> = db): Promise<Set<string>> {
  if (bookingIds.length === 0) return new Set();
  const rows = await tx.select({ id: schema.bookings.id }).from(schema.bookings).where(and(inArray(schema.bookings.id, bookingIds), eq(schema.bookings.stage, "waiting"), timeTaken()));
  return new Set(rows.map((row) => row.id));
}

/**
 * A call has just taken this time (its break included). A waiting request for a call right now that it gets in the
 * way of ends at once: it lives for two minutes, nobody can propose another time for it, and its customer is waiting
 * on a screen for the answer. Its customer reads that the host is no longer available.
 *
 * A booked request is left alone (plans/135-a-clashing-request-stays.md): it loses only "Accept" (`timeTaken`).
 *
 * With the reason PASSED_OVER.ownCall it is used for the *customer* of a call that was just fixed, who may be a
 * host too (plans/42): the requests for a call right now that her own call makes impossible.
 */
export async function endRequestsInTheWay(
  tx: Tx,
  input: { hostId: string; exceptBookingId: string; from: Date; until: Date; now: Date; reason?: (typeof PASSED_OVER)[keyof typeof PASSED_OVER] },
): Promise<void> {
  await endWaiting(
    tx,
    and(
      eq(schema.bookings.hostId, input.hostId),
      eq(schema.bookings.source, "now"),
      ne(schema.bookings.id, input.exceptBookingId),
      sql`tstzrange(${schema.bookings.startsAt}, ${schema.bookings.endsAt} + make_interval(mins => ${schema.bookings.breakMinutes}), '[)') && tstzrange(${input.from.toISOString()}::timestamptz, ${input.until.toISOString()}::timestamptz, '[)')`,
    ),
    "passed_over",
    input.reason ?? PASSED_OVER.taken,
    input.now,
  );
}

/**
 * Ends one waiting request because its host proposed another time to its customer (plans/69-home-page-in-order.md,
 * choice P), inside the step that keeps that time, with both calendars locked. The customer's time at the old slot is
 * free again, and the card saved for it is removed by the usual clean-up. Not a decline, and no "passed over" email.
 * False when the request was no longer waiting there: then the caller keeps nothing.
 */
export async function endForProposal(tx: Tx, input: { bookingId: string; hostId: string; now: Date }): Promise<boolean> {
  const ended = await endWaiting(tx, and(eq(schema.bookings.id, input.bookingId), eq(schema.bookings.hostId, input.hostId)), "passed_over", PASSED_OVER.proposed, input.now);
  return ended.length > 0;
}

/** The customer takes a request back before it is answered. Always free. */
export async function takeBack(input: { bookingId: string; customerId: string; now: Date }): Promise<void> {
  const ended = await db.transaction((tx) =>
    endWaiting(tx, and(eq(schema.bookings.id, input.bookingId), eq(schema.bookings.customerId, input.customerId)), "taken_back", "taken back by the customer", input.now),
  );
  if (ended.length === 0) throw new BookingError(NO.cannotCancel);
}

/**
 * The host says no: to that time, not to the person, who can ask her again at once (plans/101, rule 10).
 *
 * Once the time to answer has passed she can no longer decline either (rule 2): the request ends as "not answered"
 * at the helper's next pass. (A request for a call now keeps its own rules: declining it is offered with a block.)
 */
export async function decline(input: { bookingId: string; hostId: string; now: Date; /** Her own words with the "no" (plans/155, rule 23): optional. Not for a call asked for right now (rule 29). */ note?: string | null }): Promise<void> {
  const note = hostNoteOf(input.note);
  // (In English this is `HOST_NOTE_WORDS.tooLong` of ./host-note.ts, to the letter: a test holds the two together.)
  if (note === undefined) throw new BookingError(NO_HOST.noteTooLong, { max: LIMITS.noteMax });
  const ended = await db.transaction(async (tx) => {
    const mine = and(eq(schema.bookings.id, input.bookingId), eq(schema.bookings.hostId, input.hostId));
    const [asked] = await tx.select({ stage: schema.bookings.stage, source: schema.bookings.source, respondBy: schema.bookings.respondBy }).from(schema.bookings).where(mine).for("update");
    if (asked?.stage === "waiting" && asked.source !== "now" && asked.respondBy && asked.respondBy <= input.now) throw new BookingError(ANSWER_TIME_PASSED);
    // Declined while a call of hers has its time (plans/135): the customer reads that she is no longer available, not a "no".
    const taken = asked?.stage === "waiting" && asked.source !== "now" && (await requestsWithTimeTaken([input.bookingId], tx)).size > 0;
    const done = await endWaiting(tx, mine, "declined", taken ? TIME_TAKEN : DECLINED_BY_HOST, input.now);
    // Her words are kept on the request, apart from the message about the "no", which stays as it is.
    if (note !== null && done.length > 0 && asked?.source !== "now") await tx.update(schema.bookings).set({ hostNote: note }).where(mine);
    return done;
  });
  if (ended.length === 0) throw new BookingError(NOT_WAITING);
}

/**
 * The host says yes. In one step: the request becomes a call (with its
 * payment, for a paid call), and the host is now taken for that time. Another
 * waiting request that the call or its break gets in the way of stays, without
 * "Accept" (plans/135-a-clashing-request-stays.md); only one for a call right now ends.
 *
 * `live` is set by the addresses that people's browsers and phones call: see `finishCardStep`.
 */
export async function accept(input: { bookingId: string; hostId: string; now: Date; live?: boolean }): Promise<{ callId: string }> {
  const [seen] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, input.bookingId));
  if (!seen || seen.hostId !== input.hostId) throw new BookingError(NO.requestNotFound);
  try {
    return await db.transaction(async (tx) => {
      await lockCalendars(tx, [seen.hostId, seen.customerId]);
      const [booking] = await tx.select().from(schema.bookings).where(eq(schema.bookings.id, seen.id)).for("update");
      // The moment of deciding. For the addresses people call (`live`), the clock is read here, with the calendars
      // locked and the request in hand: getting this far can take a while, and the time to answer may have run out
      // meanwhile. A check script that works with a clock of its own is judged by the `now` it hands in.
      // One card, one acceptance of a call now at a time, whoever's account it is on (plans/152, part 3: see `known`
      // in `acceptInStep`). Waited for here, before the clock is read, so that the wait counts against the time to answer.
      if (booking.source === "now" && booking.payAfter && booking.cardFingerprint) await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`card:${booking.cardFingerprint}`}))`);
      // (So are the membership and the month of a request with a member's part, plans/169: a step that settles that month may hold them.)
      await lockPartRows(tx, booking);
      const at = input.live ? new Date() : input.now;
      return { callId: (await acceptInStep(tx, booking, at)).callId };
    });
  } catch (error) {
    if (isOverlap(error)) throw new BookingError(NO_HOST.ownTaken);
    if (error instanceof PartGoneError) {
      // The month can no longer give the member's part (plans/169, rule 7). The step above was undone as a whole, so
      // the request is ended here, in a step of its own, and its customer is told. She reads only that it is over.
      await db.transaction(async (tx) => {
        await lockCalendars(tx, [seen.hostId, seen.customerId]);
        await endWaiting(tx, eq(schema.bookings.id, seen.id), "passed_over", MEMBER_TIME_GONE, input.live ? new Date() : input.now);
      });
      // (The sentence she reads when a request can no longer be accepted for any other reason: the area
      // "host-request-refusals", so a refusal's lookup says it in her language.)
      throw new BookingError(PART_NO_LONGER);
    }
    if (error instanceof NoPlaceForMoneyError) {
      // The request's money can be paid in no place of hers any more (plans/182, part 11: she changed her country
      // and kept no account where that money was agreed). A change of country ends such requests itself; this is
      // the net behind it. The request ends in a step of its own, as above, and its customer can ask again.
      await db.transaction(async (tx) => {
        await lockCalendars(tx, [seen.hostId, seen.customerId]);
        await endWaiting(tx, eq(schema.bookings.id, seen.id), "declined", "the host is no longer available", input.live ? new Date() : input.now);
      });
      throw new BookingError(PART_NO_LONGER);
    }
    throw error;
  }
}

/**
 * What the host's yes does, inside a step that is already running, with both calendars locked and the request
 * read in that step; `at` is the moment of deciding. Used by `accept`, and by the two steps that send a request
 * for a time the host kept for this customer (plans/56, decision 9: keeping the time was her yes, so the request
 * becomes a call in the step that sends it). A refusal is thrown as a BookingError, and the caller's step decides
 * what is undone. Gives the call and the request as it now stands.
 *
 * Every refusal here is worded for the host who answers (the area "host-request-refusals"); a customer who sends
 * a request for a kept time never reads one (`fixKept` gives them a sentence of their own).
 */
async function acceptInStep(tx: Tx, booking: Booking, at: Date): Promise<{ callId: string; booking: Booking }> {
  if (booking.stage !== "waiting") throw new BookingError(NOT_WAITING);
  if (!booking.respondBy || booking.respondBy <= at) throw new BookingError(ANSWER_TIME_PASSED);

  // Both people must still be able to take part. (A hidden profile can still accept what it was asked.)
  const [parties] = await tx
    .select({ hostClosed: schema.user.closedAt, status: schema.hostProfiles.status, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt, payoutsReady: schema.hostSettings.payoutsReady })
    .from(schema.user)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.user.id))
    .where(eq(schema.user.id, booking.hostId));
  const [customer] = await tx.select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, booking.customerId));
  const [me] = await tx.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, booking.hostId));
  if (!parties || parties.hostClosed || parties.status !== "approved" || me?.pausedAt) throw new BookingError(NO_HOST.profileNotActive);
  // (On hold, plans/179, part 3: her waiting requests stay, and she cannot accept one until the hold is lifted.)
  if (parties.callsPausedAt || (await holdCounts(tx, parties.onHoldAt))) throw new BookingError(NO_HOST.notTakingCalls);
  if (!customer || customer.closedAt || customer.pausedAt) throw new BookingError(NO_HOST.customerNotActive);
  if (await isBlockedEitherWay(booking.hostId, booking.customerId, tx)) throw new BookingError(NOT_ACCEPTED_NOW);
  // Her page may be live before the identity check, but no call is fixed for a host who has not passed it
  // (plans/82-id-check-before-the-first-call.md). Asked here, in the step that makes the call.
  // (The ID check's own refusal, the area "id-check-refusals": whoever catches it says it in the reader's language.)
  if (!(await identityState(booking.hostId, tx)).passed) throw new BookingError(HOST_ID_WORDS.refusedAccept);
  const paid = booking.totalCents > 0;
  if (paid && !(stripeConfigured() && parties.payoutsReady)) {
    throw new BookingError(NO_HOST.payoutNotReady);
  }

  // A request with a member's part (plans/169): the membership and the month are locked now, after the calendars and
  // before anything is written, and the month must still be able to give that part. (Null for every other request.)
  const partMonth = await lockPartMonth(tx, booking, booking.endsAt, at);

  const instant = booking.source === "now";
  let { startsAt, endsAt } = booking;
  if (instant) {
    // The host must still be available, in the very period this request was asked in, and the call is timed from
    // this moment. A request left over from an earlier period is not accepted into a newer one (and so cannot end it).
    const offer = await offerOf(booking.hostId, tx);
    if (!offer || !isAvailableNow(offer, at) || offer.availablePeriod !== booking.nowPeriod) throw new BookingError(NO_HOST.noLongerAvailable);
    startsAt = instantStart(at);
    endsAt = new Date(startsAt.getTime() + booking.lengthMinutes * 60_000);
    if (booking.payAfter) {
      // A call that is paid for afterwards (plans/85-call-now-pay-after.md) gets its first stretch, and ends 2 minutes
      // before the next thing either of the two is taken for (decision 13). Looked at again here, at the moment she
      // accepts: something may have been booked since the request was sent, and a call that could not run 5 minutes
      // is not started.
      // A known card is spared the bank's first question near minute 12 (plans/152-one-payment-for-a-call-now.md,
      // part 3): its first stretch is 75 minutes. Decided here and nowhere else, from the payments as they stand at
      // this moment, and only for a request whose own card words said so.
      // (With the card locked, in `accept`: of two calls fixed in the same second with one card, the second sees
      // the first still waiting to be charged, and is tested near minute 12.)
      const known = Boolean(booking.cardFingerprint) && knownCardSaid(booking.cardConsentVersion) && (await cardIsKnown(tx, { customerId: booking.customerId, fingerprint: booking.cardFingerprint!, pricePer15Cents: booking.pricePer15Cents, currency: booking.currency }));
      const first = payAfterEnd({ startsAt, from: startsAt, minutes: known ? PAY_AFTER.knownFirstMinutes : PAY_AFTER.firstMinutes, ...(await nextStartsFor(tx, { hostId: booking.hostId, customerId: booking.customerId, exceptBookingId: booking.id, from: at })) });
      if (first.endsAt.getTime() - startsAt.getTime() < PAY_AFTER.shortestMinutes * 60_000) throw new BookingError(TOO_NEAR);
      endsAt = first.endsAt;
      // Looked at again too: whether he, or his card on another account, owes for an earlier call (decisions 8 and
      // 10). That can have been written down in the two minutes his request waited. She is told no more than that
      // the request is over.
      if ((await whyOwes(tx, booking.customerId)) || (booking.cardFingerprint && (await cardOwes(tx, booking.cardFingerprint)))) throw new BookingError(NOT_ACCEPTED_NOW);
    }
    await tx.update(schema.busyEntries).set({ startsAt, endsAt: takenUntil(endsAt) }).where(and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, booking.customerId)));
    // One instant call at a time: being available ends with accepting. (And with it an announcement to followers that was still waiting, plans/31.)
    await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null, updatedAt: at }).where(eq(schema.hostCalendars.userId, booking.hostId));
  }

  // The host is now taken for the call and the break after it. If they already are, the database refuses.
  const busyUntil = new Date(endsAt.getTime() + booking.breakMinutes * 60_000);
  // A time she keeps for someone holds her as well, and the database's rule knows nothing of kept times (plans/56,
  // decision 5): looked at here, for the call's final start to the end of its break. Only the kept time this very
  // request is for is left out. (For a call "now" things were already written above; the refusal undoes the step.)
  const inTheWay = (await keptStretchesOf(tx, booking.hostId, at, await breakOfToday(tx, booking.hostId))).find((kept) => kept.id !== booking.keptTimeId && touches(kept, startsAt, busyUntil));
  if (inTheWay) {
    const [keptFor] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, inTheWay.customerId));
    // (Without a name the sentence is whole too: no word stands in for a name.)
    const keptName = keptFor?.name ?? null;
    throw keptName === null ? new BookingError(NO_HOST.keptForSomeone) : new BookingError(NO_HOST.keptFor, { name: keptName });
  }
  await tx.insert(schema.busyEntries).values({ bookingId: booking.id, userId: booking.hostId, startsAt, endsAt: busyUntil });

  const [call] = await tx
    .insert(schema.calls)
    .values({
      hostId: booking.hostId,
      customerId: booking.customerId,
      startsAt,
      endsAt,
      roomName: `call-${randomUUID()}`,
      pricePer15Cents: booking.pricePer15Cents,
      // The money that was agreed to in the request (plans/182, part 6): the call, and every payment of it, is in it.
      currency: booking.currency,
      freeCancelMinutes: booking.freeCancelMinutes,
      // An instant call charges the time both people were in; a booked call the host's time.
      billing: instant ? "together" : "host",
      payAfter: booking.payAfter,
    })
    .returning();
  // With a member's part (plans/169) the card pays for the first minutes and the member's time for the last: the
  // call's own payment is the card's, for its minutes alone, and the member's minutes are set aside in this same step.
  const cardUntil = partMonth ? new Date(endsAt.getTime() - booking.memberMinutes! * 60_000) : undefined;
  if (paid) await createPaymentForCall(tx, { ...call, cardUntil });
  if (partMonth) await writeMemberPart(tx, { callId: call.id, month: partMonth, from: cardUntil!, until: endsAt, minutes: booking.memberMinutes!, cents: booking.memberCents!, now: at });
  // Accepting switched her off, above. When this call is over she is available again (plans/151, part 6).
  if (instant) await tx.update(schema.hostCalendars).set({ againAfterCall: call.id }).where(eq(schema.hostCalendars.userId, booking.hostId));
  // A call that is paid for afterwards has no time to pay by: nothing is held before it (plans/85, decision 4). Its
  // request now carries the first stretch as it was really fixed.
  const firstStretch = booking.payAfter ? { lengthMinutes: Math.floor((endsAt.getTime() - startsAt.getTime()) / 60_000), totalCents: bookedTotalCents(booking.pricePer15Cents, Math.floor((endsAt.getTime() - startsAt.getTime()) / 1000)) } : {};
  // By when the money must be held (plans/101, rule 3): written down here, at her yes, for every booked call with a
  // price. The job that holds the card and the one that cancels an unpaid call both look for it, so a paid call
  // must never be without one. A call now has none: it is free, or paid for after the call (plans/85).
  const payBy = paid && !instant ? payByAtYes({ startsAt, at }) : null;
  const [accepted] = await tx
    .update(schema.bookings)
    .set({ stage: "accepted", callId: call.id, decidedAt: at, startsAt, endsAt, payBy, ...firstStretch })
    .where(eq(schema.bookings.id, booking.id))
    .returning();
  await queueBookingEmails(tx, accepted, "accepted");
  // He has booked a call with her: "Tell me when a time opens" ends (plans/149-tell-me-when-a-time-opens.md, choice G).
  await endWaitInStep(tx, booking.customerId, booking.hostId);
  // The kept time this request was for has done its work: it ends as booked, and a later cancelling of the call
  // does not bring it back (plans/56, decision 11).
  if (booking.keptTimeId) await tx.update(schema.keptTimes).set({ endedAt: at, endedHow: "booked" }).where(eq(schema.keptTimes.id, booking.keptTimeId));
  // And if that kept time was a start chosen out of a proposal, the proposal has been answered (plans/131).
  if (booking.keptTimeId) await proposalChosen(tx, booking.keptTimeId, at);

  await endRequestsInTheWay(tx, { hostId: booking.hostId, exceptBookingId: booking.id, from: startsAt, until: busyUntil, now: at });
  // The customer may be a host too: requests to her that this call of her own makes impossible end as well.
  await endRequestsInTheWay(tx, { hostId: booking.customerId, exceptBookingId: booking.id, from: startsAt, until: takenUntil(endsAt), now: at, reason: PASSED_OVER.ownCall });
  return { callId: call.id, booking: accepted };
}

/**
 * Fixes a request for a kept time in the step that sent it. `acceptInStep`'s refusals are worded for a host who
 * is answering a request ("Your payout account is not ready..."); here the one who reads the refusal is the
 * customer, so they get a sentence of their own.
 */
async function fixKept(tx: Tx, sent: Booking, at: Date): Promise<Booking> {
  try {
    const { booking } = await acceptInStep(tx, sent, at);
    // The host is told on her phone that the time she kept was booked (plans/45-phone-apps/15b, decision 7).
    await queueNotice(tx, { to: booking.hostId, kind: "kept_booked", key: `kept-booked:${booking.id}`, aboutId: booking.id, expiresAt: booking.startsAt });
    return booking;
  } catch (error) {
    if (error instanceof BookingError) throw new BookingError(NO.cannotBook);
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Other ways in and out
// ---------------------------------------------------------------------------

/**
 * For the check scripts only (no page uses it): a call between any two people, created as an
 * already-accepted booking so it obeys the same "never two calls at once" rule. It is marked
 * source "admin", which keeps it out of ratings, contacts and reminders.
 * (So its two refusals are read by nobody but a check script: English.)
 */
export async function createTestCall(input: {
  hostId: string;
  customerId: string;
  startsAt: Date;
  endsAt: Date;
  pricePer15Cents: number;
  freeCancelMinutes: number;
  /** The money of the price (plans/182); US dollars when it is not said. */
  currency?: PriceCurrency;
}): Promise<{ callId: string }> {
  // A host can collect 24 hours after a call's end, and the customer can ask for a refund until 24 hours and
  // 3 minutes after its start (payments/rules.ts). A paid call shorter than that grace would turn the order round.
  if (input.pricePer15Cents > 0 && input.endsAt.getTime() - input.startsAt.getTime() < 5 * 60_000) {
    throw new BookingError("A paid call lasts at least 5 minutes.");
  }
  const lengthMinutes = Math.max(1, Math.round((input.endsAt.getTime() - input.startsAt.getTime()) / 60_000));
  try {
    return await db.transaction(async (tx) => {
      await lockCalendars(tx, [input.hostId, input.customerId]);
      const [call] = await tx
        .insert(schema.calls)
        .values({ ...input, roomName: `call-${randomUUID()}` })
        .returning();
      if (input.pricePer15Cents > 0) await createPaymentForCall(tx, call);
      const [booking] = await tx
        .insert(schema.bookings)
        .values({
          hostId: input.hostId,
          customerId: input.customerId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          lengthMinutes,
          breakMinutes: AFTER_CALL_MINUTES,
          pricePer15Cents: input.pricePer15Cents,
          ...(input.currency ? { currency: input.currency } : {}),
          totalCents: bookedTotalCents(input.pricePer15Cents, Math.floor((input.endsAt.getTime() - input.startsAt.getTime()) / 1000)),
          freeCancelMinutes: input.freeCancelMinutes,
          stage: "accepted",
          source: "admin",
          // As a paid booking made today would carry it: the words that say what "End call now" costs (rules.ts, WHOLE_BOOKING_SAID).
          cardConsentVersion: input.pricePer15Cents > 0 ? CARD_CONSENT_VERSION : null,
          requestKey: randomUUID(),
          callId: call.id,
          decidedAt: new Date(),
        })
        .returning();
      await tx.insert(schema.busyEntries).values([
        { bookingId: booking.id, userId: input.hostId, startsAt: input.startsAt, endsAt: takenUntil(input.endsAt) },
        { bookingId: booking.id, userId: input.customerId, startsAt: input.startsAt, endsAt: takenUntil(input.endsAt) },
      ]);
      return { callId: call.id };
    });
  } catch (error) {
    if (isOverlap(error)) throw new BookingError("One of those two people already has a call or a request at that time.");
    throw error;
  }
}

/**
 * Ends everything a person has waiting: used when the founder suspends a host
 * (their requests as a host) or closes or pauses an account (as host and as customer).
 * Calls that were already accepted are cancelled by the caller.
 */
export async function endWaitingRequestsOf(userId: string, roles: { asHost: boolean; asCustomer: boolean }, now: Date, madeBy?: Date): Promise<void> {
  // `madeBy`: only requests made up to that moment (the moment the account was paused). One made after a pause was
  // lifted is the person's to keep, also when this runs a moment late.
  const old = madeBy ? lte(schema.bookings.requestedAt, madeBy) : undefined;
  await db.transaction(async (tx) => {
    if (roles.asHost) await endWaiting(tx, and(eq(schema.bookings.hostId, userId), old), "declined", "the host is no longer available", now);
    if (roles.asCustomer) await endWaiting(tx, and(eq(schema.bookings.customerId, userId), old), "taken_back", "the customer's account was closed or paused", now);
  });
}

/**
 * The pause for being away, inside its own step and under her calendar's lock (plans/155, rule 5): "Available now"
 * goes off and every request that waits for her answer ends, with the ending reason she can later invite those
 * people by. In the one step with the pause, so she can never come back, lift it and accept a request it should
 * have ended, and nothing is left for a later pass that could switch off what she started after lifting it.
 */
export async function endRequestsOfAwayHostIn(tx: Tx, hostId: string, now: Date): Promise<void> {
  await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null, againAfterCall: null, updatedAt: now }).where(eq(schema.hostCalendars.userId, hostId));
  await endWaiting(tx, eq(schema.bookings.hostId, hostId), "declined", HOST_AWAY, now);
}

/**
 * Requests the host did not answer in time end by themselves.
 *
 * A request for a call now that runs out this way also switches the host's "available now" off, if it belongs to
 * the period that is running (plans/84-available-now-slide.md, decision 2): she is not there to answer, and since
 * "available now" has no end time nothing else would keep the next customer from waiting two minutes for nobody.
 * Whoever else is waiting for her is told at once. (A request left over from an earlier period switches nothing
 * off: the period that runs now is not the one she left unanswered.)
 */
export async function endUnanswered(now: Date, /** For the check scripts: only this host's requests. */ onlyHostId?: string): Promise<number> {
  const overdue = sql`${schema.bookings.respondBy} <= ${now.toISOString()}::timestamptz`;
  const hosts = await db.selectDistinct({ hostId: schema.bookings.hostId }).from(schema.bookings).where(and(eq(schema.bookings.stage, "waiting"), overdue, onlyHostId ? eq(schema.bookings.hostId, onlyHostId) : undefined));
  let ended = 0;
  // One host at a time, holding that host's calendar lock, so this never crosses paths with the host accepting.
  for (const { hostId } of hosts) {
    ended += await db.transaction(async (tx) => {
      await lockCalendars(tx, [hostId]);
      // First the booked requests she could no longer have accepted, because a call of hers took the time
      // (plans/135): their customers read that she is no longer available, not that she did not answer.
      const taken = await endWaiting(tx, and(eq(schema.bookings.hostId, hostId), overdue, ne(schema.bookings.source, "now"), timeTaken()), "ran_out", TIME_TAKEN, now);
      const ranOut = [...taken, ...(await endWaiting(tx, and(eq(schema.bookings.hostId, hostId), overdue), "ran_out", NOT_ANSWERED, now))];
      const instant = ranOut.filter((booking) => booking.source === "now");
      if (instant.length === 0) return ranOut.length;
      const [calendar] = await tx.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
      if (!calendar || !isAvailableNow(calendar, now) || !instant.some((booking) => (booking.nowPeriod ?? null) === (calendar.availablePeriod ?? null))) return ranOut.length;
      await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null, updatedAt: now }).where(eq(schema.hostCalendars.userId, hostId));
      const others = await endWaiting(tx, and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.source, "now")), "ran_out", "the host is no longer available", now);
      return ranOut.length + others.length;
    });
  }
  return ended;
}

/**
 * Instant requests still waiting for a host who is no longer available (they
 * closed their page, switched off, accepted another call, or their connection
 * dropped) end at once, so no customer waits out the clock for someone who
 * has gone. So does a request left over from an earlier period of a host who
 * has switched on again since: it is not part of the period that runs now
 * (plans/45-phone-apps/11-available-now.md, decision 2). Pass a host to do it
 * for that host only.
 */
export async function endInstantRequestsOfAbsentHosts(now: Date, onlyHostId?: string): Promise<number> {
  const waitingNow = and(eq(schema.bookings.stage, "waiting"), eq(schema.bookings.source, "now"));
  const rows = await db
    .selectDistinct({
      hostId: schema.bookings.hostId,
      nowPeriod: schema.bookings.nowPeriod,
      availableUntil: schema.hostCalendars.availableUntil,
      availableSeenAt: schema.hostCalendars.availableSeenAt,
      availablePeriod: schema.hostCalendars.availablePeriod,
    })
    .from(schema.bookings)
    .leftJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, schema.bookings.hostId))
    .where(and(waitingNow, onlyHostId ? eq(schema.bookings.hostId, onlyHostId) : undefined));
  // The hosts with a request that is not part of a period that is running.
  const hosts = [...new Set(rows.filter((row) => !(isAvailableNow(row, now) && row.nowPeriod === row.availablePeriod)).map((row) => row.hostId))];
  let ended = 0;
  for (const hostId of hosts) {
    ended += await db.transaction(async (tx) => {
      // Under the host's calendar lock, like every other answer, and looked at again there:
      // the host may have come back, or accepted, a moment ago.
      await lockCalendars(tx, [hostId]);
      const [calendar] = await tx.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
      const running = calendar && isAvailableNow(calendar, now) ? calendar : null;
      // While a period runs, its own requests go on waiting; only what is left over from another period ends.
      const leftOver = running ? sql`${schema.bookings.nowPeriod} is distinct from ${running.availablePeriod}::uuid` : undefined;
      return (await endWaiting(tx, and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.source, "now"), leftOver), "ran_out", "the host is no longer available", now)).length;
    });
  }
  return ended;
}

/** A paid request whose card was never entered is dropped. It never reached the host. */
export async function endUnfinishedCardSteps(now: Date): Promise<number> {
  const ended = await db
    .update(schema.bookings)
    .set({ stage: "ran_out", endedReason: "the card was not entered in time", endedAt: now })
    .where(and(eq(schema.bookings.stage, "card"), sql`${schema.bookings.createdAt} <= ${new Date(now.getTime() - LIMITS.cardStepMinutes * 60_000).toISOString()}::timestamptz`))
    .returning({ id: schema.bookings.id });
  return ended.length;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** A booking, for one of its two people (or null). */
export async function bookingFor(bookingId: string, userId: string): Promise<{ booking: Booking; role: "host" | "customer" } | null> {
  // Only an id as the database makes them is ever asked for: anything else is nobody's booking.
  if (!isUuid(bookingId)) return null;
  const [booking] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
  if (!booking) return null;
  if (booking.hostId === userId) return { booking, role: "host" };
  if (booking.customerId === userId) return { booking, role: "customer" };
  return null;
}

/**
 * The request this customer made with this once-only key, if there is one: so that a request whose
 * answer was lost on the way is found again as it was made, whatever has changed since.
 */
export async function requestWithKey(customerId: string, requestKey: string): Promise<Booking | null> {
  if (!isUuid(requestKey)) return null;
  const [booking] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.requestKey, requestKey), eq(schema.bookings.customerId, customerId)));
  return booking ?? null;
}

/**
 * The same question, asked once every sending with this key is through: it takes the key's place
 * in the queue first (see `askForCall`), so a sending that is being written down at this very
 * moment is waited for (a few seconds at most) and then seen. This is what is asked before a
 * customer is told "nothing was sent". One short step on one connection.
 */
/**
 * A used-up key is remembered for a day: twice as long as a key for the app can make a request at all
 * (`REQUEST_KEY_LIFE_MS`). So when it is forgotten, the key is too old to make anything.
 */
const SPENT_KEYS_KEPT_MS = DAY;
if (SPENT_KEYS_KEPT_MS < 2 * REQUEST_KEY_LIFE_MS) throw new Error("A used-up request key must be remembered for longer than a key lives.");
/** How many used-up keys one person can have at a time. Nobody refused in good faith comes near it. */
export const SPENT_KEYS_MAX = 200;

/**
 * Writes down that this key is used up, with the key's place in the queue held. This person's old ones are tidied
 * away first, so the list cannot grow without end. If it is full all the same (somebody sending refusals by the
 * hundred), this throws: the caller then cannot say "no request was made" for good, and says "it cannot be told".
 */
async function spendKey(tx: Tx, customerId: string, requestKey: string): Promise<void> {
  const mine = eq(schema.spentRequestKeys.customerId, customerId);
  // One of this person's refusals at a time (taken after the key's own place, never before it): two that come
  // together must not both find one row's room and both take it.
  await tx.execute(sql`select pg_advisory_xact_lock(${KEY_SPACE}::int, hashtext(${`used-up-keys:${customerId}`}))`);
  const [known] = await tx.select({ at: schema.spentRequestKeys.at }).from(schema.spentRequestKeys).where(and(mine, eq(schema.spentRequestKeys.requestKey, requestKey)));
  if (known) return;
  // Forgotten: what was written down more than a day ago by the database's own clock (the clock that dated it),
  // unless the key could still make a request, now or later (a key that names a moment still to come is kept
  // until that moment is long past).
  const old = await tx
    .select({ requestKey: schema.spentRequestKeys.requestKey })
    .from(schema.spentRequestKeys)
    .where(and(mine, lt(schema.spentRequestKeys.at, sql`now() - make_interval(secs => ${SPENT_KEYS_KEPT_MS / 1000})`)));
  const dead = old.map((row) => row.requestKey).filter((key) => (requestKeyMadeAt(key)?.getTime() ?? 0) + REQUEST_KEY_LIFE_MS < Date.now());
  if (dead.length > 0) await tx.delete(schema.spentRequestKeys).where(and(mine, inArray(schema.spentRequestKeys.requestKey, dead)));
  const [{ kept }] = await tx.select({ kept: sql<number>`count(*)::int` }).from(schema.spentRequestKeys).where(mine);
  if (kept >= SPENT_KEYS_MAX) throw new Error(`too many used-up request keys for one person (${kept}): this refusal cannot be written down`);
  await tx.insert(schema.spentRequestKeys).values({ customerId, requestKey }).onConflictDoNothing();
}

export async function requestWithKeySettled(customerId: string, requestKey: string, options: { spend?: boolean } = {}): Promise<Booking | null> {
  if (!isUuid(requestKey)) return null;
  return db.transaction(async (tx) => {
    await queueForKey(tx, customerId, requestKey, { bounded: true });
    const [booking] = await tx.select().from(schema.bookings).where(and(eq(schema.bookings.requestKey, requestKey), eq(schema.bookings.customerId, customerId)));
    // `spend`: the caller is about to say "no request was made" for good. That is written down here, in the key's
    // own place in the queue, so that no sending with this key can make one afterwards (see `askForCall`).
    if (!booking && options.spend) await spendKey(tx, customerId, requestKey);
    return booking ?? null;
  });
}

/**
 * The requests a host has to answer, soonest call first. (The lists that show them put them in their own order:
 * the times newest first, `byTime` in waiting-list.ts, and inside a time her regular first, `regularsFirst` there.)
 *
 * A request whose two people may no longer act (an account closed or paused, or a block between them) is not on
 * the list at all, nor in its number: as if the tidying-up that ends such a request had already run
 * (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6). So a host whose own account is paused has
 * an empty list.
 */
export async function waitingForHost(hostId: string) {
  const waiting = await db
    .select({ booking: schema.bookings, customerName: schema.user.name })
    .from(schema.bookings)
    .innerJoin(schema.user, eq(schema.user.id, schema.bookings.customerId))
    .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.stage, "waiting")))
    .orderBy(asc(schema.bookings.startsAt), asc(schema.bookings.requestedAt));
  const may = await mayActWith(
    hostId,
    waiting.map((row) => row.booking.customerId),
  );
  return waiting.filter((row) => may.has(row.booking.customerId));
}

/** A customer's requests that are still open or ended lately. */
export async function requestsOfCustomer(customerId: string, now: Date) {
  return db
    .select({ booking: schema.bookings, hostName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle, hostStatus: schema.hostProfiles.status, hostHidden: schema.hostProfiles.hidden })
    .from(schema.bookings)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.bookings.hostId))
    .where(
      and(
        eq(schema.bookings.customerId, customerId),
        inArray(schema.bookings.source, ["customer", "now", "member"]),
        or(
          inArray(schema.bookings.stage, ["card", "waiting", "paying"]),
          and(isNull(schema.bookings.callId), gt(schema.bookings.endedAt, new Date(now.getTime() - 7 * DAY))),
        ),
      ),
    )
    .orderBy(asc(schema.bookings.startsAt));
}
