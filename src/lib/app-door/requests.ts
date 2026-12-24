/**
 * The requests a host has to answer, for the phone app
 * (plans/45-phone-apps/07-a-hosts-requests.md): the website's own list, from the very same
 * gathering (src/lib/booking/waiting-list.ts) and with the very same sentences
 * (waiting-words.ts). The answer is built field by field: no account id travels, and nothing
 * about a customer whose account is closed or who is across a block.
 */
import { partPrice, partsOfBooking } from "@/lib/membership/part-words";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, waitingForHost, requestsWithTimeTaken } from "@/lib/booking/bookings";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { INVITE } from "@/lib/booking/proposal-rules";
import { INVITE_WORDS, PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { invitableFor } from "@/lib/booking/proposals";
import { HOST_NOTE_WORDS } from "@/lib/booking/host-note";
import { LIMITS, lengthWords } from "@/lib/booking/rules";
import { aboutWaiting, byTime, regularsFirst, type Waiting, type WaitingAbout } from "@/lib/booking/waiting-list";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { dayOf } from "@/lib/home/rules";
import { formatMoney } from "@/lib/payments/access";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS, hostIdNeededWords } from "@/lib/safety/identity-words";
import { keepWeekForApp } from "./calendar";
import { proposedByHost, requestTimesFor } from "./proposals";
import type { AppAnswer, AppEarlierOne, AppIdNeeded, AppProposeWeek, AppRequests, AppWaitingOne } from "./types";

/** The field for a host's own words (plans/155, part 4), as the apps are handed it. */
const NOTE_FIELD = { add: HOST_NOTE_WORDS.add, field: HOST_NOTE_WORDS.field, max: LIMITS.noteMax } as const;

/** How often the app asks again while the list is in front: a request for a call right now needs its answer within minutes. */
const LIST_REFRESH_SECONDS = 15;

/** The time zone of a host's calendar, in which a day and time she proposes is read; null for someone with no calendar. */
export async function calendarZoneOf(hostId: string): Promise<string | null> {
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  return calendar?.timeZone ?? null;
}

/** A request's price in a few words: "$40.00", or both parts of a call with member time and the rest by card (plans/169): "10 min member time + $6.67". */
export function requestPriceShort(booking: { totalCents: number; partMonthId?: string | null; memberMinutes?: number | null }): string {
  const parts = partsOfBooking(booking);
  return parts ? partPrice(parts) : booking.totalCents > 0 ? formatMoney(booking.totalCents) : "free";
}

/**
 * How a host answers a waiting request: the buttons, and the question the app asks before it accepts. `zone`: her
 * calendar's time zone, for "Propose another time" (plans/69, decision 4), which is on every waiting request but
 * one for a call right now, as on the website. `idNeeded`: for a host who has not passed the identity check
 * (`acceptNeeds`), who is offered neither Accept nor another time, as on the website (plans/82, part 2).
 */
export function answerFor(booking: { source: string; lengthMinutes: number; startsAt: Date; totalCents: number; payAfter?: boolean; pricePer15Cents?: number; partMonthId?: string | null; memberMinutes?: number | null }, /** Who asked: the box "Decline" opens names them. */ name: string, zone: string | null, idNeeded: AppIdNeeded | null, /** A call of hers has taken this request's time (`requestsWithTimeTaken`, plans/135): no Accept, and a line that says so. */ taken = false): AppAnswer {
  const instant = booking.source === "now";
  const price = requestPriceShort(booking);
  // A call now that has no length and is paid for after the call (plans/85): the question names no length and no total.
  const noLength = booking.payAfter && booking.pricePer15Cents ? formatMoney(booking.pricePer15Cents) : null;
  return {
    kind: instant ? "now" : "booked",
    accept: idNeeded || taken ? null : WAITING_WORDS.accept,
    taken: taken ? WAITING_WORDS.taken : null,
    decline: WAITING_WORDS.decline,
    sure: noLength
      ? [WAITING_WORDS.acceptSurePayAfterBefore, { time: booking.startsAt.toISOString() }, WAITING_WORDS.acceptSurePayAfterAfter(noLength)]
      : [WAITING_WORDS.acceptSureBefore(booking.lengthMinutes), { time: booking.startsAt.toISOString() }, WAITING_WORDS.acceptSureAfter(price)],
    yes: WAITING_WORDS.acceptYes,
    no: WAITING_WORDS.acceptNo,
    elsewhere: instant ? WAITING_WORDS.nowElsewhere : null,
    propose: !instant && zone && !idNeeded ? { label: WAITING_WORDS.propose, start: KEPT_WORDS.start(zone), zone, send: WAITING_WORDS.proposeSend, hint: KEPT_WORDS.proposeHint } : null,
    // Her own words with a "no" or with times she proposes (plans/155, rules 23 and 29): not for a call asked for right now.
    note: instant ? null : NOTE_FIELD,
    // "Decline" asks first, in a box that holds the field for her own words (the founder, 21 December 2026).
    declineSure: { title: WAITING_WORDS.declineSure(name), yes: WAITING_WORDS.declineYes, no: WAITING_WORDS.declineNo, note: instant ? null : { label: HOST_NOTE_WORDS.box, max: LIMITS.noteMax } },
    idNeeded,
  };
}

/**
 * The calendar on which she chooses the time she proposes in place of this request (plans/102-propose-on-a-calendar.md,
 * part 2): the numbers a proposal is itself checked against (`keepWeekFor`), the length that was asked for, and the
 * times of every request that still waits for her. For the host of the request only: the caller has made sure of that.
 * Null where no time can be proposed: the request no longer waits, is for a call right now, or she has no calendar.
 * A hint for her eye: `proposeAsTyped` decides when she sends the time.
 *
 * Also for a request that has ended and whose person she can invite (plans/155, part 3; `invitableFor`, which the
 * sending asks again): the same calendar, for the times of an invitation.
 */
export async function proposeWeekFor(hostId: string, booking: { id: string; customerId: string; stage: string; source: string; startsAt: Date; lengthMinutes: number }, now: Date, customerName = "them"): Promise<AppProposeWeek | null> {
  if (booking.source === "now") return null;
  const invite = booking.stage !== "waiting";
  const zone = await calendarZoneOf(hostId);
  if (!zone) return null;
  if (invite) {
    // Only where "Invite" is offered (`earlierFor`): his request is on her list, and the sending would go through.
    if (!(await invitableFor(db, hostId, now, booking.customerId)).some((one) => one.booking.id === booking.id)) return null;
    const [offer, idNeeded] = await Promise.all([offerOf(hostId), acceptNeeds(hostId)]);
    if (!offer || !offer.canTakePaid || idNeeded !== null || !offer.lengths.includes(booking.lengthMinutes)) return null;
  }
  const [keepWeek, waiting, times] = await Promise.all([keepWeekFor(hostId, now), waitingForHost(hostId), requestTimesFor(hostId, booking, customerName, now, invite)]);
  return {
    // The form with every time that works (plans/131, part 3); the rest is the one-time form's, for an app from before it.
    ...(times ? { times } : {}),
    screen: {
      title: invite ? INVITE_WORDS.boxTitle(customerName) : PROPOSAL_WORDS.boxTitle(customerName),
      asked: INVITE_WORDS.askedFor,
      invite,
      one: invite ? null : { start: KEPT_WORDS.start(zone), zone, send: WAITING_WORDS.proposeSend, hint: KEPT_WORDS.proposeHint },
      note: { label: HOST_NOTE_WORDS.box, max: LIMITS.noteMax },
    },
    week: keepWeekForApp(zone, dayOf(now, zone), keepWeek),
    minutes: booking.lengthMinutes,
    lengthWords: lengthWords(booking.lengthMinutes),
    askedFor: booking.startsAt.toISOString(),
    asked: waiting.map((one) => ({ startsAt: one.booking.startsAt.toISOString(), endsAt: one.booking.endsAt.toISOString() })),
    askedKey: KEPT_WORDS.keyAsked,
  };
}

/** What stands in the place of Accept for this host: null once she has passed the identity check. */
export async function acceptNeeds(hostId: string): Promise<AppIdNeeded | null> {
  return hostIdNeededWords(hostIdStand(await identityState(hostId)), HOST_ID_WORDS.toAccept);
}

/** One waiting request as the host's list shows it. */
export function waitingOne(row: Waiting[number], about: WaitingAbout, zone: string | null, idNeeded: AppIdNeeded | null, taken = false): AppWaitingOne {
  const { booking } = row;
  return {
    id: booking.id,
    kind: booking.source === "now" ? "now" : "booked",
    name: row.customerName,
    minutes: booking.lengthMinutes,
    price: requestPriceShort(booking),
    // No length and no total to name (plans/85): the line the website's list shows for such a request.
    ...(booking.payAfter ? { line: NOW_WORDS.payAfterRequest(formatMoney(booking.pricePer15Cents)) } : {}),
    respondBy: booking.respondBy ? booking.respondBy.toISOString() : null,
    known: about.known,
    rating: about.rating ? { average: about.rating.average, count: about.rating.count } : null,
    ratingWords: about.known && !about.rating ? WAITING_WORDS.newCustomer : null,
    idConfirmed: about.idConfirmed,
    words: about.words,
    note: about.note,
    photoId: about.photoId,
    // A request to call right now: the words without a link (see `AppShownAccount`).
    accounts: booking.source === "now" ? about.accounts.map((one) => ({ ...one, url: null })) : about.accounts,
    callsBefore: about.callsBefore,
    lastCallAt: about.lastCallAt ? about.lastCallAt.toISOString() : null,
    answer: answerFor(booking, row.customerName, zone, idNeeded, taken),
  };
}

/**
 * Her waiting requests as groups, one for each time asked for, each request with how she answers it. `times`: the
 * times in their order, with their people (`regularsFirst`); `about`: what `aboutWaiting` said of those requests.
 * The one place that makes them, for her list of requests and for "Requests for you" on the home screen, which
 * shows the first few times (plans/143-home-rows-say-what-they-are.md, rule B): so a request has the same buttons,
 * the same question and the same lines on both.
 */
export async function requestGroups(hostId: string, times: Array<[string, Waiting]>, about: Map<string, WaitingAbout>): Promise<AppRequests["groups"]> {
  const rows = times.flatMap(([, people]) => people);
  if (rows.length === 0) return [];
  const [zone, idNeeded, taken] = await Promise.all([
    calendarZoneOf(hostId),
    acceptNeeds(hostId),
    // The requests a call of hers has taken the time of: they stay, without Accept (plans/135-a-clashing-request-stays.md).
    requestsWithTimeTaken(rows.map((row) => row.booking.id)),
  ]);
  return times.map(([startsAt, people]) => ({
    startsAt,
    // "Choose one." only where one can still be chosen: not where a call of hers has that time (plans/135).
    many: people.length > 1 && !people.some((row) => taken.has(row.booking.id)) ? WAITING_WORDS.many(people.length) : null,
    // "Accepting one ends the others" is no longer true (plans/135). The part stays, empty, for apps built before.
    proposeFirst: null,
    requests: people.map((row) => waitingOne(row, about.get(row.booking.id)!, zone, idNeeded, taken.has(row.booking.id))),
  }));
}

/**
 * "Earlier requests" (plans/155-away-pause-invitation-and-note.md, part 3): the website's list
 * (src/app/host/requests/earlier-requests.tsx), from the same reader (`invitableFor`) and with the same lines about
 * each person (`aboutWaiting`). "Invite" only where the sending would go through, as there. Null when there is nobody.
 */
export async function earlierFor(hostId: string, now: Date): Promise<NonNullable<AppRequests["earlier"]> | null> {
  const people = (await invitableFor(db, hostId, now)).slice(0, INVITE.listed);
  if (people.length === 0) return null;
  const [about, zone, offer, idNeeded] = await Promise.all([aboutWaiting(hostId, people, now), calendarZoneOf(hostId), offerOf(hostId), acceptNeeds(hostId)]);
  const hostCan = zone !== null && offer !== null && offer.canTakePaid && idNeeded === null;
  const rows: AppEarlierOne[] = people.map(({ booking, customerName }) => {
    const them = about.get(booking.id)!;
    return {
      id: booking.id,
      name: customerName,
      minutes: booking.lengthMinutes,
      askedWords: INVITE_WORDS.askedFor,
      askedFor: booking.startsAt.toISOString(),
      known: them.known,
      rating: them.rating ? { average: them.rating.average, count: them.rating.count } : null,
      ratingWords: them.known && !them.rating ? WAITING_WORDS.newCustomer : null,
      // (No "ID confirmed": the website's list has no such mark for a request that has ended.)
      words: them.words,
      photoId: them.photoId,
      accounts: them.accounts,
      callsBefore: them.callsBefore,
      lastCallAt: them.lastCallAt ? them.lastCallAt.toISOString() : null,
      note: NOTE_FIELD,
      // The form is the one of "Propose another time", with every time that works: the app draws the calendar it is sent for this request.
      invite: hostCan && offer.lengths.includes(booking.lengthMinutes) ? { label: INVITE_WORDS.button, start: KEPT_WORDS.start(zone), zone, send: PROPOSAL_WORDS.send(customerName), hint: INVITE_WORDS.hint } : null,
    };
  });
  return { title: INVITE_WORDS.listTitle, rows };
}

/** The list for this host. For someone nobody has asked, it is simply empty. */
export async function requestsFor(host: { id: string }, now: Date): Promise<AppRequests> {
  const waiting = await waitingForHost(host.id);
  const about = await aboutWaiting(host.id, waiting, now);
  const [proposed, earlier] = await Promise.all([proposedByHost(host.id, now), earlierFor(host.id, now)]);
  // Times a customer proposed for a booked call are not here (plans/143, rule A): they are on that call, under
  // "Upcoming calls" on the home screen. The title counts only requests.
  return {
    title: WAITING_WORDS.title(waiting.length),
    // No lines of explanation under the title any more (the founder, 15 December 2026). The part stays, empty, for apps built before.
    intro: [],
    empty: waiting.length === 0 ? WAITING_WORDS.empty : null,
    // Inside a time: whoever has had the most calls with her first, as on the website (plans/100).
    groups: await requestGroups(host.id, regularsFirst(byTime(waiting), about), about),
    refreshSeconds: LIST_REFRESH_SECONDS,
    ...(proposed ? { proposed } : {}),
    ...(earlier ? { earlier } : {}),
  };
}
