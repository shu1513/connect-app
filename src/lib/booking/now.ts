/**
 * "Available now": a host says they can take a call right away, and keeps
 * their page open. It has no end time: it is on until she slides it off, her
 * page or app goes, she accepts a call, or a request runs out unanswered
 * (plans/84-available-now-slide.md). Customers on their page see it and can ask for a
 * call that starts within minutes. Everything that creates or answers such a
 * request is in bookings.ts; this file is the switch, the sign of life, what
 * the live pages read, and the host's answer as her page and the phone app send it.
 */
import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { accept, BookingError, bookingFor, decline, endInstantRequestsOfAbsentHosts, lockCalendars, offerOf, takenAsHost } from "./bookings";
import { hostNotesAbout } from "@/lib/people/contacts";
import { accountsForHost, photosForHost } from "@/lib/profiles/photo";
import { averagesFor } from "@/lib/ratings/ratings";
import { averageText } from "@/lib/ratings/rules";
import { AVAILABLE_NOW_WORDS } from "@/lib/home/available-now-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { identityState, verifiedAmong } from "@/lib/safety/identity";
import { ID_CHECK_REFUSALS } from "@/lib/safety/identity-words";
import { words } from "@/words/areas";
import { block } from "@/lib/safety/blocks";
import { mayActWith } from "@/lib/safety/may-act";
import { AVAILABLE_NOW_REFUSALS as NO } from "./available-now-refusals";
import { bookedSoonRefusal } from "./available-now-said";
import { bookedSoon, isAvailableNow, NO_END, NOW, startedHere } from "./now-rules";
import { PASSED_OVER } from "./rules";
import { EMAILS, followEmailsOn } from "@/lib/follows/rules";
import { holdCounts } from "@/lib/safety/hold";

/**
 * How a host's "available now" stands, for the place that asks. `period`: the name of the period that is running
 * (null while off). `mine`: this place started it, so this place keeps it alive and its closing ends it; any other
 * place only shows it, and can switch it off on purpose (plans/45-phone-apps/11-available-now.md, decision 2).
 */
export type AvailabilityState = {
  on: boolean;
  period: string | null;
  mine: boolean;
  /**
   * Only on the answer that found her slid off because something of hers starts within 10 minutes
   * (plans/85-call-now-pay-after.md, decision 12): the start of that thing, so her screen can say why.
   */
  bookedAt?: string;
};

type Calendar = { availableUntil: Date | null; availableSeenAt: Date | null; availablePeriod: string | null; availablePlace: string | null };

function stateOf(calendar: Calendar | undefined, now: Date, place: string | null): AvailabilityState {
  const on = Boolean(calendar && isAvailableNow(calendar, now));
  return { on, period: on ? calendar!.availablePeriod : null, mine: Boolean(calendar && startedHere(calendar, place, now)) };
}

/**
 * Whether a call of hers is under way at this moment, as host or as customer. A call whose room is written down as
 * closed is over, also before its booked end (both left early).
 */
async function callUnderWay(reader: Pick<typeof db, "select">, hostId: string, now: Date): Promise<boolean> {
  const [underWay] = await reader
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .where(and(or(eq(schema.calls.hostId, hostId), eq(schema.calls.customerId, hostId)), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), isNull(schema.calls.closedAt), lte(schema.calls.startsAt, now), gt(schema.calls.endsAt, now)))
    .limit(1);
  return Boolean(underWay);
}

/**
 * The start of the next thing she is taken for (a call as host, a call or request of her own as a customer, a time
 * she keeps for someone) when it starts within 10 minutes, or null: then "available now" goes off and cannot be
 * slid on (plans/85-call-now-pay-after.md, decision 12).
 */
async function startsSoon(reader: Pick<typeof db, "select">, hostId: string, now: Date): Promise<Date | null> {
  return bookedSoon(await takenAsHost(reader, hostId, now), now);
}

/** Whether this host is paused for missed calls (plans/99-host-misses-calls.md), or on hold (plans/179, part 3). */
async function notTakingCalls(reader: Pick<typeof db, "select">, hostId: string): Promise<boolean> {
  const [row] = await reader.select({ callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return Boolean(row?.callsPausedAt) || (await holdCounts(reader, row?.onHoldAt));
}

/**
 * Switches "available now" on, or off. Only a host who can be booked at all can switch it on.
 *
 * `place`: the browser tab or the phone that asks (`placeFrom`). Switching on starts a period with a name of its
 * own, written down with that place. (The same place switching on again while its period runs changes nothing:
 * the period goes on under its name.) Switching off on purpose ends whatever period is running, from any place.
 *
 * `closing` is for the place saying "gone" as it closes (the page being left, the app leaving the front): that
 * ends only the period it names, and only if this very place started it. The message may arrive late, after the
 * host has switched on again, here or elsewhere, and must not end that newer period.
 *
 * `againFor` is for `availableAgain`: she is switched on only while that call still stands on her calendar.
 */
export async function setAvailableNow(input: { hostId: string; on: boolean; now: Date; place?: string | null; closing?: { period: string | null }; againFor?: string }): Promise<AvailabilityState> {
  const { hostId, now } = input;
  const place = input.place ?? null;
  /** Her calendar's time zone, for the sentence about a booked call that is near. */
  let zone: string | undefined;
  if (input.on) {
    const offer = await offerOf(hostId);
    // Paused for missed calls (plans/99-host-misses-calls.md): said as what it is, not as a profile that is not set up.
    if (!offer && (await notTakingCalls(db, hostId))) throw new BookingError(NO.notTakingCalls);
    if (!offer) throw new BookingError(NO.notApproved);
    zone = offer.timeZone;
    if (!offer.canTakePaid) throw new BookingError(NO.noPayout);
    // Two minutes to answer is too short for an identity check: only a host who has passed switches it on (plans/82).
    // (The check's own refusal, of the area "id-check-refusals".)
    if (!(await identityState(hostId)).passed) throw new BookingError(ID_CHECK_REFUSALS.beforeNow);
    // Not while a call of hers is under way, as host or as customer: she would be told she is available, and nobody
    // would be offered "Call now" (plans/61-walk-findings.md). A call whose room is written down as closed is over,
    // also before its booked end (both left early): it does not stand in the way.
    if (await callUnderWay(db, hostId, now)) throw new BookingError(NO.callUnderWay);
  }
  // On: the date far ahead that stands for "no end" (plans/84-available-now-slide.md, decision 6). Off: nothing.
  const until = input.on ? NO_END : null;
  // The followers who asked are told a minute after a host who was off switches on (plans/31). A host who is
  // already on and presses on again keeps what they have: a wait that is still running, or nothing once it was told.
  // Switching off empties it, and so does switching on while those emails are off.
  const announce = until && followEmailsOn() ? new Date(now.getTime() + EMAILS.announceAfterSeconds * 1000) : null;
  const seenSince = new Date(now.getTime() - NOW.presenceSeconds * 1000);
  const running = sql`${schema.hostCalendars.availableUntil} > ${now.toISOString()}::timestamptz and ${schema.hostCalendars.availableSeenAt} > ${seenSince.toISOString()}::timestamptz`;
  const announceAt = announce ? sql`case when ${running} then ${schema.hostCalendars.announceAt} else ${announce.toISOString()}::timestamptz end` : null;
  // The period's name: the one that runs, if this same place started it; a new one in every other case.
  const period = until
    ? sql<string | null>`case when ${running} and ${schema.hostCalendars.availablePlace} is not distinct from ${place}::text then ${schema.hostCalendars.availablePeriod} else ${randomUUID()}::uuid end`
    : null;
  const closing = !until && input.closing ? input.closing : null;
  // Every change to a host's availability is made under their calendar lock, one after the other,
  // so a late sign of life can never undo a switch-on, and the clean-up below sees a settled state.
  const calendar = await db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId]);
    if (until) {
      // Asked again under her calendar's lock: the pause for missed calls is made under that lock too, so a
      // switch-on can never land after it.
      if (await notTakingCalls(tx, hostId)) throw new BookingError(NO.notTakingCalls);
      // Not in the 10 minutes before something she is taken for (plans/85, decision 12). Read under her calendar's
      // lock: a call accepted a moment ago is seen, and its sliding her off is not undone by this. The time is said by her calendar's clock.
      const soon = await startsSoon(tx, hostId, now);
      if (soon) throw bookedSoonRefusal(soon, zone);
    }
    const [row] = await tx
      .update(schema.hostCalendars)
      // (`againAfterCall`: her own switch, on or off, is the last word. A call she accepted before it switches nothing.)
      .set({ availableUntil: until, availableSeenAt: until ? now : null, availablePeriod: period, availablePlace: until ? place : null, announceAt, againAfterCall: null, updatedAt: now })
      .where(
        and(
          eq(schema.hostCalendars.userId, hostId),
          closing ? sql`${schema.hostCalendars.availablePeriod} is not distinct from ${closing.period}::uuid and ${schema.hostCalendars.availablePlace} is not distinct from ${place}::text` : undefined,
          // Available again after a call: only while that call still stands on her calendar. Her own switch a
          // moment ago, or another place that asked first, took it off, and then nothing is changed.
          input.againFor ? eq(schema.hostCalendars.againAfterCall, input.againFor) : undefined,
        ),
      )
      .returning();
    return row;
  });
  if (!calendar) {
    // A "gone" for a period that is already over, or that another place started: nothing to end. (Or "available
    // again" for a call that no longer stands on her calendar.) Say how things stand now.
    const [current] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
    return stateOf(current, now, place);
  }
  // Switched off (the button, or the place closing): anyone still waiting for an answer is told at once. Switched
  // on: a request left over from an earlier period is not part of this one, and ends the same way.
  // (The switch itself is done by now: if the tidying-up fails, the helper's next pass does it, and the switch is not
  // answered as failed.)
  await endInstantRequestsOfAbsentHosts(now, hostId).catch((error) => console.error(`[now] the requests left over for host ${hostId} could not be ended at the switch; the helper will`, error));
  return stateOf(calendar, now, place);
}

/**
 * When the call now that is written on her calendar was over: a moment; null while it still runs; "gone" when it
 * is not a call of hers (any more).
 */
async function overSince(callId: string, hostId: string, now: Date): Promise<Date | null | "gone"> {
  const [call] = await db
    .select({ endsAt: schema.calls.endsAt, closedAt: schema.calls.closedAt, cancelledAt: schema.calls.cancelledAt, safetyEndedAt: schema.calls.safetyEndedAt })
    .from(schema.calls)
    .where(and(eq(schema.calls.id, callId), eq(schema.calls.hostId, hostId)));
  if (!call) return "gone";
  // Cancelled, ended with the call's button, run to its end, or its room closed before that.
  return call.cancelledAt ?? call.safetyEndedAt ?? (call.endsAt <= now ? call.endsAt : call.closedAt);
}

/** Whether a call now she accepted is over and may still make her available again: what her places are told, so that one of them asks. */
async function mayBeOnAgain(calendar: (Calendar & { userId: string; againAfterCall: string | null }) | undefined, now: Date): Promise<boolean> {
  if (!calendar?.againAfterCall || isAvailableNow(calendar, now)) return false;
  const over = await overSince(calendar.againAfterCall, calendar.userId, now);
  return over instanceof Date && now.getTime() - over.getTime() <= NOW.againWithinMinutes * 60_000;
}

/**
 * After a call now she accepted is over, she is available again without sliding it on (plans/151, part 6; the
 * founder, 20 December 2026. Before, she stayed off: plans/84, decision 9, which still holds for a booked call).
 *
 * Accepting writes the call on her calendar (`againAfterCall`); every switch of her own takes it off again. Asked
 * by a place of hers that is open and in view (a browser tab or a phone), so being available again is, like every
 * period, some place's that is there at that moment. It is a switch-on by every rule of one: not while another
 * call of hers runs, not in the 10 minutes before something she is taken for, not while she is paused. A refusal
 * is no news to her: she is simply not switched on. One try for each call: the first place to ask takes it.
 *
 * `wait`: the call is still running; the place asks again later.
 */
export async function availableAgain(input: { hostId: string; now: Date; place: string | null }): Promise<{ wait: boolean; state: AvailabilityState }> {
  const { hostId, now, place } = input;
  const asItStands = async (): Promise<AvailabilityState> => {
    const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
    return stateOf(calendar, now, place);
  };
  const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  const callId = calendar?.againAfterCall;
  if (!callId) return { wait: false, state: stateOf(calendar, now, place) };
  const over = await overSince(callId, hostId, now);
  if (over === null) return { wait: true, state: stateOf(calendar, now, place) };
  // This call's one try is used up without a switch: the call is taken off her calendar, if it still stands there.
  const usedUp = async (): Promise<{ wait: boolean; state: AvailabilityState }> => {
    await db.update(schema.hostCalendars).set({ againAfterCall: null }).where(and(eq(schema.hostCalendars.userId, hostId), eq(schema.hostCalendars.againAfterCall, callId)));
    return { wait: false, state: await asItStands() };
  };
  // Not hers, too long ago, or on already: nothing is changed.
  if (over === "gone" || now.getTime() - over.getTime() > NOW.againWithinMinutes * 60_000 || isAvailableNow(calendar, now)) return usedUp();
  try {
    // Taking the try and switching her on are one step under her calendar's lock (`againFor`): a switch of her own
    // that lands in between is the last word, and of two places that ask, one starts the period.
    return { wait: false, state: await setAvailableNow({ hostId, on: true, now, place, againFor: callId }) };
  } catch (error) {
    if (!(error instanceof BookingError)) throw error;
    return usedUp();
  }
}

/**
 * A place saying "still here". Counts only from the place that started the period that is running, and only
 * while the last sign of life is recent: after a lapse (the tab slept, the phone lost its connection)
 * availability is over, and the host switches it on again. From any other place it changes nothing.
 */
export async function stillHere(hostId: string, now: Date, place: string | null = null): Promise<AvailabilityState> {
  const recent = new Date(now.getTime() - NOW.presenceSeconds * 1000);
  // Renewing, or finding it lapsed and clearing it, is one step under the host's calendar lock:
  // a switch-on that lands in between is either seen (and renewed) or comes wholly after.
  const { calendar, lapsed, bookedAt } = await db.transaction(async (tx): Promise<{ calendar: Calendar | undefined; lapsed: boolean; bookedAt?: Date }> => {
    await lockCalendars(tx, [hostId]);
    // A call of hers has started, booked or not (plans/84-available-now-slide.md, decision 9): "available now" is
    // over, whichever place switched it on, and it stays off after the call until she slides it on again. The
    // website's page ends it anyway when she goes to her call; this makes the phone apps, which stay open, the same.
    if (await callUnderWay(tx, hostId, now)) {
      const [cleared] = await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null }).where(eq(schema.hostCalendars.userId, hostId)).returning();
      return { calendar: cleared, lapsed: true };
    }
    // She is not taking calls: on hold (plans/179, part 3), with a period that began while staff had the face check
    // switched off and the hold was not in effect. Switched on again, the period ends at her next sign of life.
    if (await notTakingCalls(tx, hostId)) {
      const [cleared] = await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null }).where(eq(schema.hostCalendars.userId, hostId)).returning();
      return { calendar: cleared, lapsed: true };
    }
    // Something she is taken for starts within 10 minutes (plans/85-call-now-pay-after.md, decision 12): "available
    // now" is over, whichever place switched it on, and stays off until she slides it on again after it.
    const soon = await startsSoon(tx, hostId, now);
    if (soon) {
      const [cleared] = await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null }).where(eq(schema.hostCalendars.userId, hostId)).returning();
      return { calendar: cleared, lapsed: true, bookedAt: soon };
    }
    const [renewed] = await tx
      .update(schema.hostCalendars)
      // Never moved back: this sign of life may have waited for the lock behind a newer one (or a switch-on).
      .set({ availableSeenAt: sql`greatest(${schema.hostCalendars.availableSeenAt}, ${now.toISOString()}::timestamptz)` })
      .where(
        and(
          eq(schema.hostCalendars.userId, hostId),
          gt(schema.hostCalendars.availableUntil, now),
          gt(schema.hostCalendars.availableSeenAt, recent),
          sql`${schema.hostCalendars.availablePlace} is not distinct from ${place}::text`,
        ),
      )
      .returning();
    if (renewed) return { calendar: renewed, lapsed: false };
    // A period that another place started is running: this place's sign of life neither keeps it alive nor ends it.
    const [current] = await tx.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
    if (current && isAvailableNow(current, now) && current.availablePlace !== place) return { calendar: current, lapsed: false };
    // Lapsed or over: make the switch-off explicit, so nothing later can revive it.
    const [cleared] = await tx.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null, announceAt: null }).where(eq(schema.hostCalendars.userId, hostId)).returning();
    return { calendar: cleared, lapsed: true };
  });
  if (lapsed) await endInstantRequestsOfAbsentHosts(now, hostId);
  return { ...stateOf(calendar, now, place), ...(bookedAt ? { bookedAt: bookedAt.toISOString() } : {}) };
}

/**
 * What the host's live page shows: their availability and the instant requests waiting for them. `place`: the
 * tab or phone that asks, so the answer can say whether the period that runs is its own. `language`: the reader's,
 * for the one text in the answer (a person's average, as the website's box writes it into its line).
 */
export async function liveForHost(hostId: string, now: Date, place: string | null = null, language: Language = ENGLISH) {
  const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  const rows = await db
    .select({ booking: schema.bookings, customerName: schema.user.name })
    .from(schema.bookings)
    .innerJoin(schema.user, eq(schema.user.id, schema.bookings.customerId))
    .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.source, "now"), eq(schema.bookings.stage, "waiting")))
    .orderBy(asc(schema.bookings.requestedAt));
  // As on the list of booked requests (`waitingForHost`): a request whose two people may no longer act (an account
  // closed or paused, or a block between them) is not shown, as if the tidying-up had already run. Asked before
  // anything about a customer is gathered (plans/45-phone-apps/09a, decision 6).
  const may = await mayActWith(
    hostId,
    rows.map(({ booking }) => booking.customerId),
  );
  // And only the requests of the period that runs: one left over from an earlier period can no longer be accepted,
  // and is ended by the tidying-up. (A request and a period from before periods had names both have none.)
  const waiting = rows.filter(({ booking }) => may.has(booking.customerId) && (booking.nowPeriod ?? null) === (calendar?.availablePeriod ?? null));
  // How other hosts have rated these customers (at most a handful of requests wait at once): one indexed question.
  const customers = [...new Set(waiting.map(({ booking }) => booking.customerId))];
  const ratings = await averagesFor(customers, "customer", now);
  const idConfirmed = await verifiedAmong(customers);
  // This host's own notes about them (plans/32). The lookup asks every rule itself for each customer.
  const notes = await hostNotesAbout(hostId, customers);
  // Their photos (plans/35): the ids only, and only of those this host is handed a photo of. The lookup asks the rule for each of them.
  const photoIds = await photosForHost(hostId, customers);
  // Their connected accounts (plans/132), by the photo's own rule.
  const accounts = await accountsForHost(hostId, customers);
  // The average stands inside the box's sentence "As a customer: …" (plans/171, piece 3q): while that sentence
  // still waits in English for its translation, the average inside it is English too.
  // (A person whose ID is confirmed is written with the sentence of its own, "As a customer: … · ID confirmed".)
  const boxWords = words(language, "available-now");
  const ratingIn = (confirmed: boolean) => (confirmed ? sentenceLanguage(boxWords.asCustomerId, AVAILABLE_NOW_WORDS.asCustomerId, language) : sentenceLanguage(boxWords.asCustomer, AVAILABLE_NOW_WORDS.asCustomer, language));
  return {
    ...stateOf(calendar, now, place),
    // A call now she accepted is over (plans/151, part 6): the place that reads this asks for her to be available again.
    ...((await mayBeOnAgain(calendar, now)) ? { again: true as const } : {}),
    requests: waiting.map(({ booking, customerName }) => ({
      id: booking.id,
      customerName,
      /** "4.9 from 12 ratings", or "New", as the reader's language writes it. */
      customerRating: ((inside) => averageText(words(inside, "small"), ratings.get(booking.customerId) ?? null, inside))(ratingIn(idConfirmed.has(booking.customerId))),
      /** The same as numbers, or null when there are too few ratings: the phone app writes it its own way, and the website's box draws a star only before an average. */
      rating: ratings.get(booking.customerId) ?? null,
      /** Only a yes or no leaves the server: never the ID or the name on it. */
      idConfirmed: idConfirmed.has(booking.customerId),
      /** The host's private note about this customer, or null. This answer only ever goes to that host. */
      about: notes.get(booking.customerId) ?? null,
      /** The id of the customer's photo, or null. Not the picture: that comes from its own address. */
      photoId: photoIds.get(booking.customerId) ?? null,
      /** The accounts the customer has connected, only if this host is handed them (as the photo). */
      accounts: accounts.get(booking.customerId) ?? [],
      lengthMinutes: booking.lengthMinutes,
      totalCents: booking.totalCents,
      /** A call that is paid for afterwards (plans/85): it has no length and no total to show, only its price for 15 minutes. */
      payAfter: booking.payAfter,
      pricePer15Cents: booking.pricePer15Cents,
      respondBy: booking.respondBy!.toISOString(),
    })),
  };
}

/** What the customer's waiting page shows: where their instant request stands. */
export async function liveForCustomer(bookingId: string, customerId: string) {
  const [booking] = await db
    .select({ stage: schema.bookings.stage, callId: schema.bookings.callId, respondBy: schema.bookings.respondBy, endedReason: schema.bookings.endedReason, source: schema.bookings.source })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.customerId, customerId), inArray(schema.bookings.source, ["now"])));
  if (!booking) return null;
  // A request that ended the old way, before plan 135: the reason is handed out in today's words, never "accepted another request".
  const endedReason = booking.endedReason === PASSED_OVER.anotherRequest ? PASSED_OVER.taken : booking.endedReason;
  return { stage: booking.stage, callId: booking.callId, respondBy: booking.respondBy?.toISOString() ?? null, endedReason };
}

export type NowAnswer = "accept" | "decline" | "block";

/**
 * The host answers an instant request: the one step behind the website's live page and the phone app's screen
 * (plans/45-phone-apps/11-available-now.md, decision 6). "block" declines and blocks the person in one go: they
 * cannot ask this host for anything again. Accepting books the call. Nothing is held then: a call now is free, or
 * paid for after the call (plans/85-call-now-pay-after.md, decision 4).
 *
 * Only for a request for a call "now" that was sent to this host: anything else is "not_found" (booked requests
 * are answered on the Requests page). A refusal the host can read is thrown as a BookingError. "block_failed":
 * the decline went through and the block did not; asking for "block" again then only does the block.
 */
export async function answerNow(input: { hostId: string; bookingId: string; answer: NowAnswer; now: Date }): Promise<
  { kind: "not_found" } | { kind: "declined" } | { kind: "block_failed" } | { kind: "accepted"; callId: string }
> {
  const { hostId, bookingId, now } = input;
  const found = await bookingFor(bookingId, hostId);
  if (!found || found.role !== "host" || found.booking.source !== "now") return { kind: "not_found" };
  if (input.answer === "decline" || input.answer === "block") {
    const blocking = input.answer === "block";
    try {
      await decline({ bookingId, hostId, now });
    } catch (error) {
      // "Decline and block" asked for again after the decline went through (or the request ended
      // some other way): the block is what is left to do. A plain decline reports the problem.
      if (!(blocking && error instanceof BookingError)) throw error;
    }
    // The decline is the answer the customer sees; the block itself is silent, as everywhere else.
    if (blocking) {
      try {
        await block({ blockerId: hostId, blockedId: found.booking.customerId, now });
      } catch (error) {
        console.error(`[now] booking ${bookingId} was declined but the block did not go through`, error);
        return { kind: "block_failed" };
      }
    }
    return { kind: "declined" };
  }
  const { callId } = await accept({ bookingId, hostId, now, live: true });
  return { kind: "accepted", callId };
}
