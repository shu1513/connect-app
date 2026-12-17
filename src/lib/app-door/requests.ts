/**
 * The requests a host has to answer, for the phone app
 * (plans/45-phone-apps/07-a-hosts-requests.md): the website's own list, from the very same
 * gathering (src/lib/booking/waiting-list.ts) and with the very same sentences
 * (waiting-words.ts). The answer is built field by field: no account id travels, and nothing
 * about a customer whose account is closed or who is across a block.
 */
import { choicesWaitingFor } from "@/lib/booking/waiting-choices";
import { appChoices } from "./choices";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { waitingForHost, requestsWithTimeTaken } from "@/lib/booking/bookings";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { lengthWords } from "@/lib/booking/rules";
import { aboutWaiting, byTime, regularsFirst, type Waiting, type WaitingAbout } from "@/lib/booking/waiting-list";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { dayOf } from "@/lib/home/rules";
import { formatMoney } from "@/lib/payments/access";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS, hostIdNeededWords } from "@/lib/safety/identity-words";
import { keepWeekForApp } from "./calendar";
import { proposedByHost, requestTimesFor } from "./proposals";
import type { AppAnswer, AppIdNeeded, AppProposeWeek, AppRequests, AppWaitingOne } from "./types";

/** How often the app asks again while the list is in front: a request for a call right now needs its answer within minutes. */
const LIST_REFRESH_SECONDS = 15;

/** The time zone of a host's calendar, in which a day and time she proposes is read; null for someone with no calendar. */
export async function calendarZoneOf(hostId: string): Promise<string | null> {
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  return calendar?.timeZone ?? null;
}

/**
 * How a host answers a waiting request: the buttons, and the question the app asks before it accepts. `zone`: her
 * calendar's time zone, for "Propose another time" (plans/69, decision 4), which is on every waiting request but
 * one for a call right now, as on the website. `idNeeded`: for a host who has not passed the identity check
 * (`acceptNeeds`), who is offered neither Accept nor another time, as on the website (plans/82, part 2).
 */
export function answerFor(booking: { source: string; lengthMinutes: number; startsAt: Date; totalCents: number; payAfter?: boolean; pricePer15Cents?: number }, zone: string | null, idNeeded: AppIdNeeded | null, /** A call of hers has taken this request's time (`requestsWithTimeTaken`, plans/135): no Accept, and a line that says so. */ taken = false): AppAnswer {
  const instant = booking.source === "now";
  const price = booking.totalCents > 0 ? formatMoney(booking.totalCents) : "free";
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
    idNeeded,
  };
}

/**
 * The calendar on which she chooses the time she proposes in place of this request (plans/102-propose-on-a-calendar.md,
 * part 2): the numbers a proposal is itself checked against (`keepWeekFor`), the length that was asked for, and the
 * times of every request that still waits for her. For the host of the request only: the caller has made sure of that.
 * Null where no time can be proposed: the request no longer waits, is for a call right now, or she has no calendar.
 * A hint for her eye: `proposeAsTyped` decides when she sends the time.
 */
export async function proposeWeekFor(hostId: string, booking: { stage: string; source: string; startsAt: Date; lengthMinutes: number }, now: Date, customerName = "them"): Promise<AppProposeWeek | null> {
  if (booking.stage !== "waiting" || booking.source === "now") return null;
  const zone = await calendarZoneOf(hostId);
  if (!zone) return null;
  const [keepWeek, waiting, times] = await Promise.all([keepWeekFor(hostId, now), waitingForHost(hostId), requestTimesFor(hostId, booking, customerName, now)]);
  return {
    // The form with every time that works (plans/131, part 3); the rest is the one-time form's, for an app from before it.
    ...(times ? { times } : {}),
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
    price: booking.totalCents > 0 ? formatMoney(booking.totalCents) : "free",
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
    answer: answerFor(booking, zone, idNeeded, taken),
  };
}

/** The list for this host. For someone nobody has asked, it is simply empty. */
export async function requestsFor(host: { id: string }, now: Date): Promise<AppRequests> {
  const waiting = await waitingForHost(host.id);
  const about = await aboutWaiting(host.id, waiting, now);
  const zone = waiting.length > 0 ? await calendarZoneOf(host.id) : null;
  const idNeeded = waiting.length > 0 ? await acceptNeeds(host.id) : null;
  const proposed = await proposedByHost(host.id, now);
  // The requests a call of hers has taken the time of: they stay, without Accept (plans/135-a-clashing-request-stays.md).
  const taken = await requestsWithTimeTaken(waiting.map((row) => row.booking.id));
  // Times a customer proposed for a booked call, which wait for her choice (plans/142, rule C): on top, and counted.
  // If they cannot be read, the requests that wait for her answer are still sent: only those rows are missing.
  const waitingChoices = await choicesWaitingFor(host.id, now).catch((error: unknown) => {
    console.error("[app requests] the times that wait for her choice could not be read", error);
    return null;
  });
  const choices = appChoices(waitingChoices?.asHost ?? []);
  return {
    title: WAITING_WORDS.title(waiting.length),
    // No lines of explanation under the title any more (the founder, 15 December 2026). The part stays, empty, for apps built before.
    intro: [],
    empty: waiting.length === 0 ? WAITING_WORDS.empty : null,
    // Inside a time: whoever has had the most calls with her first, as on the website (plans/100).
    groups: regularsFirst(byTime(waiting), about).map(([startsAt, rows]) => ({
      startsAt,
      // "Choose one." only where one can still be chosen: not where a call of hers has that time (plans/135).
      many: rows.length > 1 && !rows.some((row) => taken.has(row.booking.id)) ? WAITING_WORDS.many(rows.length) : null,
      // "Accepting one ends the others" is no longer true (plans/135). The part stays, empty, for apps built before.
      proposeFirst: null,
      requests: rows.map((row) => waitingOne(row, about.get(row.booking.id)!, zone, idNeeded, taken.has(row.booking.id))),
    })),
    refreshSeconds: LIST_REFRESH_SECONDS,
    ...(proposed ? { proposed } : {}),
    ...(choices.length > 0 ? { withChoices: { title: WAITING_WORDS.title(waiting.length + choices.length), choices } } : {}),
  };
}
