/**
 * The requests a host has to answer, for the phone app
 * (plans/45-phone-apps/07-a-hosts-requests.md): the website's own list, from the very same
 * gathering (src/lib/booking/waiting-list.ts) and with the very same sentences
 * (the areas "host-requests", "host-request-terms" and "invite"). The answer is built field by field: no account
 * id travels, and nothing about a customer whose account is closed or who is across a block.
 *
 * Every sentence is said in `language`, the language of the one who asks
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o): a door address hands in what its app asked
 * for; a caller that hands in none gets English. What stays English says why at its place.
 */
import { hourOf } from "@/lib/home/hourly-price";
import { partPrice, partPriceInside, partsOfBooking } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { offerOf, waitingForHost, requestsWithTimeTaken } from "@/lib/booking/bookings";
import { acceptSureParts, HOST_REQUEST_TERMS } from "@/lib/booking/host-request-terms";
import { hostRequestsSaid, type HostRequestsSaid } from "@/lib/booking/host-requests-said";
import { keptChosenLengthSaid, keptStartSaid } from "@/lib/booking/kept-said";
import { keepWeekFor } from "@/lib/booking/kept-times";
import { INVITE, PROPOSAL } from "@/lib/booking/proposal-rules";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { invitableFor } from "@/lib/booking/proposals";
import { LIMITS, PROPOSAL_HOURS } from "@/lib/booking/rules";
import { aboutWaiting, byTime, regularsFirst, type Waiting, type WaitingAbout } from "@/lib/booking/waiting-list";
import { aroundWhen } from "@/lib/home/home-words";
import { HOST_REQUESTS_WORDS, requestLineSaid, requestNoLengthSaid, requestsTitleSaid } from "@/lib/home/host-requests-words";
import { inviteHintSaid, inviteTitleSaid } from "@/lib/home/invite-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import { formatMoney } from "@/lib/payments/access";
import { acceptNeedsOf, idAgreement, startButtonSaid, type AcceptNeeds } from "@/lib/profiles/accept-needs";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { idNeededSaid } from "@/lib/safety/identity-said";
import { words } from "@/words/areas";
import { keepWeekForApp } from "./calendar";
import { proposedByHost, requestTimesFor } from "./proposals";
import type { AppAcceptSetup, AppAnswer, AppEarlierOne, AppIdNeeded, AppNoteField, AppProposeWeek, AppRequests, AppWaitingOne } from "./types";

/** The field for a host's own words (plans/155, part 4), as the apps are handed it. */
const noteField = (said: HostRequestsSaid): AppNoteField => ({ add: said.own.noteAdd, field: said.own.noteField, max: LIMITS.noteMax });

/** How often the app asks again while the list is in front: a request for a call right now needs its answer within minutes. */
const LIST_REFRESH_SECONDS = 15;

/** The time zone of a host's calendar, in which a day and time she proposes is read; null for someone with no calendar. */
export async function calendarZoneOf(hostId: string): Promise<string | null> {
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId));
  return calendar?.timeZone ?? null;
}

/**
 * A request's price in a few words: "$40.00", or both parts of a call with member time and the rest by card
 * (plans/169): "10 min member time + $6.67". For a phone app from before piece 3o, which makes the row's line out
 * of it; an app since then is sent the whole line (`requestLine`), and the home screen's rows still read this.
 */
// English, as an app from before piece 3o glues its own English line around it: the price with member time in it,
// and the bare word for a request with nothing to pay. No app since then draws either.
export function requestPriceShort(booking: { totalCents: number; currency?: string; partMonthId?: string | null; memberMinutes?: number | null }): string {
  const parts = partsOfBooking(booking);
  return parts ? partPrice(parts) : booking.totalCents > 0 ? formatMoney(booking.totalCents, booking.currency) : "free";
}

/**
 * What a request costs, as its sentences take it: the amount written out, or null for a request with nothing to pay.
 * `inside`: the sentence the price goes into, as the reader gets it and as the code writes it. A price with member
 * time in it is a sentence itself, and follows the one that holds it.
 */
function priceOf(booking: { totalCents: number; currency?: string; partMonthId?: string | null; memberMinutes?: number | null }, language: Language, inside: readonly [sentence: string, english: string]): string | null {
  const parts = partsOfBooking(booking);
  // (A price with member time in it, "10 min member time + $6.67": a sentence of the area "member-time", plans/171, part 4, piece 4c.)
  if (parts) return partPriceInside(parts, memberTimeSaid(language), inside[0], inside[1]);
  return booking.totalCents > 0 ? formatMoney(booking.totalCents, booking.currency) : null;
}

/** What a host is told in the one-time form before she proposes: "Their request for this time ends at once, …" (the area "kept-time"). */
const proposeHintSaid = (language: Language): string => say(words(language, "kept-time").proposeHint, { hours: PROPOSAL_HOURS }, language);

/**
 * The money a request's line names, written as the line writes it, so a screen can colour it (the founder, 29
 * December 2026: green, so it stands out): the call's price (for a call with member time, the part by card), or what
 * an hour costs for a call now that has no length (her price per hour, as the line names it: plans/194, part 5).
 * Null for a request with nothing to pay.
 */
export function requestAmount(booking: Pick<Waiting[number]["booking"], "payAfter" | "pricePer15Cents" | "totalCents" | "currency">): string | null {
  if (booking.payAfter) return formatMoney(hourOf(booking.pricePer15Cents), booking.currency);
  return booking.totalCents > 0 ? formatMoney(booking.totalCents, booking.currency) : null;
}

/** After the name of the person who asks: "30 minutes, $40.00", or the line of a call now that has no length (plans/85). */
function requestLine(booking: Waiting[number]["booking"], said: HostRequestsSaid): string {
  if (booking.payAfter) return requestNoLengthSaid(said.own, formatMoney(hourOf(booking.pricePer15Cents), booking.currency), said.language);
  return requestLineSaid(said.own, booking.lengthMinutes, priceOf(booking, said.language, [said.own.line, HOST_REQUESTS_WORDS.line]), said.language);
}

/**
 * How a host answers a waiting request: the buttons, and the question the app asks before it accepts. `zone`: her
 * calendar's time zone, for "Propose another time" (plans/69, decision 4), which is on every waiting request but
 * one for a call right now, as on the website. `idNeeded`: for a host who has not passed the identity check
 * (`acceptNeeds`), who is offered neither Accept nor another time, as on the website (plans/82, part 2).
 */
export function answerFor(booking: { source: string; lengthMinutes: number; startsAt: Date; totalCents: number; currency?: string; payAfter?: boolean; pricePer15Cents?: number; partMonthId?: string | null; memberMinutes?: number | null }, /** Who asked: the box "Decline" opens names them. */ name: string, zone: string | null, idNeeded: AppIdNeeded | null, /** A call of hers has taken this request's time (`requestsWithTimeTaken`, plans/135): no Accept, and a line that says so. */ taken = false, language: Language = ENGLISH, /** What she still needs before she can accept, with the one button for it (`setupFor`; plans/176, parts 2 and 3). Left out: nothing. */ needs: { payoutsOpen: boolean; setup: AppAcceptSetup | null } = { payoutsOpen: false, setup: null }): AppAnswer {
  const said = hostRequestsSaid(language);
  const instant = booking.source === "now";
  // A call now that has no length and is paid for after the call (plans/85): the question names no length and no total.
  const noLength = booking.payAfter && booking.pricePer15Cents ? formatMoney(hourOf(booking.pricePer15Cents), booking.currency) : null;
  return {
    kind: instant ? "now" : "booked",
    accept: idNeeded || taken ? null : said.accept,
    taken: taken ? said.own.taken : null,
    decline: said.decline,
    // The question she agrees to with a press (the area "host-request-terms"), with the call's time for the phone to write.
    sure: acceptSureParts(said.terms, { minutes: booking.lengthMinutes, startsAt: booking.startsAt.toISOString(), price: priceOf(booking, language, [said.terms.acceptSure, HOST_REQUEST_TERMS.acceptSure]), perHour: noLength }, language),
    yes: said.accept,
    no: said.notNow,
    elsewhere: instant ? said.own.nowElsewhere : null,
    // (The field's label and the hint of the one-time form are the words of "A time for one person": the area "kept-time".)
    // (Not while her payout account is not approved either: keeping a time for someone needs it, plans/176, part 2.)
    propose: !instant && zone && !idNeeded && !needs.payoutsOpen ? { label: said.propose, start: keptStartSaid(language, zone), zone, send: said.own.proposeSend, hint: proposeHintSaid(language) } : null,
    // Her own words with a "no" or with times she proposes (plans/155, rules 23 and 29): not for a call asked for right now.
    note: instant ? null : noteField(said),
    // "Decline" asks first, in a box that holds the field for her own words (the founder, 21 December 2026).
    declineSure: { title: say(said.own.declineSure, { name }, language), yes: said.decline, no: said.cancel, note: instant ? null : { label: said.own.noteBox, max: LIMITS.noteMax } },
    idNeeded,
    // The one button, in the place of Accept: only where she cannot accept THIS request (a paid one needs her payout
    // account, every one her ID check), and never where a call of hers has taken its time.
    setup: !taken && (idNeeded !== null || (needs.payoutsOpen && booking.totalCents > 0)) ? needs.setup : null,
  };
}

/**
 * The one button for what this host still needs before she can accept (plans/176, part 3), as the app draws it,
 * and whether her payout account is still open. For her list of requests and for "Getting started".
 */
export async function setupFor(hostId: string, language: Language = ENGLISH): Promise<{ payoutsOpen: boolean; idStand: AcceptNeeds["idStand"]; setup: AppAcceptSetup | null }> {
  const needs = await acceptNeedsOf(hostId);
  return { payoutsOpen: needs.payoutsOpen, idStand: needs.idStand, setup: appSetup(needs, language) };
}

/** The button of `AcceptNeeds` as the app is sent it; null when no button helps. */
export function appSetup(needs: AcceptNeeds, language: Language): AppAcceptSetup | null {
  if (needs.button === null) return null;
  const agreement = needs.button === "payouts" ? null : idAgreement(language);
  return { does: needs.button, button: startButtonSaid({ button: needs.button, payoutsBegun: needs.payoutsBegun }, language), agree: agreement, ...(agreement && needs.noticeAgreed ? { agreed: true as const } : {}) };
}

/**
 * The same button for the top of her Home (the founder, 29 December 2026), as on the website's home page: for both
 * steps it carries the step's own name, "Verify who I am and set up payouts", as at the top of her Hosting page.
 */
export function homeSetup(needs: AcceptNeeds, language: Language): AppAcceptSetup | null {
  const setup = appSetup(needs, language);
  return setup?.does === "both" ? { ...setup, button: words(language, "hosting").three.accept } : setup;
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
export async function proposeWeekFor(hostId: string, booking: { id: string; customerId: string; stage: string; source: string; startsAt: Date; lengthMinutes: number }, now: Date, customerName = "them", language: Language = ENGLISH): Promise<AppProposeWeek | null> {
  if (booking.source === "now") return null;
  const said = hostRequestsSaid(language);
  const asked = aroundWhen(said.invite.askedFor);
  const invite = booking.stage !== "waiting";
  const zone = await calendarZoneOf(hostId);
  if (!zone) return null;
  if (invite) {
    // Only where "Invite" is offered (`earlierFor`): his request is on her list, and the sending would go through.
    if (!(await invitableFor(db, hostId, now, booking.customerId)).some((one) => one.booking.id === booking.id)) return null;
    const [offer, idNeeded] = await Promise.all([offerOf(hostId), acceptNeeds(hostId, language)]);
    if (!offer || !offer.canTakePaid || idNeeded !== null || !offer.lengths.includes(booking.lengthMinutes)) return null;
  }
  const [keepWeek, waiting, times] = await Promise.all([keepWeekFor(hostId, now), waitingForHost(hostId), requestTimesFor(hostId, booking, customerName, now, invite, language)]);
  return {
    // The form with every time that works (plans/131, part 3); the rest is the one-time form's, for an app from before it.
    ...(times ? { times } : {}),
    screen: {
      title: invite ? inviteTitleSaid(said.invite, customerName, language) : say(proposalSaid(language).proposal.boxTitle, { name: customerName }, language),
      // "Asked for " before the moment, and what follows it in a language that puts the moment first.
      asked: asked.before,
      askedAfter: asked.after,
      invite,
      // (The one-time form's label and hint are the words of "A time for one person", the area "kept-time"; so are `lengthWords` and `askedKey` below.)
      one: invite ? null : { start: keptStartSaid(language, zone), zone, send: said.own.proposeSend, hint: proposeHintSaid(language) },
      note: { label: said.own.noteBox, max: LIMITS.noteMax },
    },
    week: keepWeekForApp(zone, dayOf(now, zone), keepWeek, language),
    minutes: booking.lengthMinutes,
    // The length as the line under the calendar takes it ("Monday, December 21, 3:00 PM, for 30 minutes."), which the app says from the area "kept-time".
    lengthWords: keptChosenLengthSaid(language, booking.lengthMinutes),
    askedFor: booking.startsAt.toISOString(),
    asked: waiting.map((one) => ({ startsAt: one.booking.startsAt.toISOString(), endsAt: one.booking.endsAt.toISOString() })),
    askedKey: words(language, "kept-time").keyAsked,
  };
}

/** What stands in the place of Accept for this host, in the asker's language (the area "id-check"): null once she has passed the identity check. */
export async function acceptNeeds(hostId: string, language: Language = ENGLISH): Promise<AppIdNeeded | null> {
  return idNeededSaid(hostIdStand(await identityState(hostId)), "toAccept", language);
}

/** One waiting request as the host's list shows it. */
export function waitingOne(row: Waiting[number], about: WaitingAbout, zone: string | null, idNeeded: AppIdNeeded | null, taken = false, language: Language = ENGLISH, needs?: { payoutsOpen: boolean; setup: AppAcceptSetup | null }): AppWaitingOne {
  const { booking } = row;
  const said = hostRequestsSaid(language);
  return {
    id: booking.id,
    kind: booking.source === "now" ? "now" : "booked",
    name: row.customerName,
    minutes: booking.lengthMinutes,
    price: requestPriceShort(booking),
    // The whole line after the name, as the website's list says it: for a call with no length and no total to name
    // (plans/85), and since piece 3o for every request, so that the server says it in the asker's language.
    line: requestLine(booking, said),
    amount: requestAmount(booking),
    respondBy: booking.respondBy ? booking.respondBy.toISOString() : null,
    known: about.known,
    rating: about.rating ? { average: about.rating.average, count: about.rating.count } : null,
    ratingWords: about.known && !about.rating ? said.own.ratingNew : null,
    idConfirmed: about.idConfirmed,
    words: about.words,
    note: about.note,
    photoId: about.photoId,
    // A request to call right now: the words without a link (see `AppShownAccount`).
    accounts: booking.source === "now" ? about.accounts.map((one) => ({ ...one, url: null })) : about.accounts,
    callsBefore: about.callsBefore,
    lastCallAt: about.lastCallAt ? about.lastCallAt.toISOString() : null,
    answer: answerFor(booking, row.customerName, zone, idNeeded, taken, language, needs),
  };
}

/**
 * Her waiting requests as groups, one for each time asked for, each request with how she answers it. `times`: the
 * times in their order, with their people (`regularsFirst`); `about`: what `aboutWaiting` said of those requests.
 * The one place that makes them, for her list of requests and for "Requests for me" on the home screen, which
 * shows the first few times (plans/143-home-rows-say-what-they-are.md, rule B): so a request has the same buttons,
 * the same question and the same lines on both.
 */
export async function requestGroups(hostId: string, times: Array<[string, Waiting]>, about: Map<string, WaitingAbout>, language: Language = ENGLISH): Promise<AppRequests["groups"]> {
  const rows = times.flatMap(([, people]) => people);
  if (rows.length === 0) return [];
  const many = hostRequestsSaid(language).own.many;
  const [zone, idNeeded, needs, taken] = await Promise.all([
    calendarZoneOf(hostId),
    acceptNeeds(hostId, language),
    setupFor(hostId, language),
    // The requests a call of hers has taken the time of: they stay, without Accept (plans/135-a-clashing-request-stays.md).
    requestsWithTimeTaken(rows.map((row) => row.booking.id)),
  ]);
  return times.map(([startsAt, people]) => ({
    startsAt,
    // "Choose one." only where one can still be chosen: not where a call of hers has that time (plans/135).
    many: people.length > 1 && !people.some((row) => taken.has(row.booking.id)) ? say(many, { people: people.length }, language) : null,
    // "Accepting one ends the others" is no longer true (plans/135). The part stays, empty, for apps built before.
    proposeFirst: null,
    requests: people.map((row) => waitingOne(row, about.get(row.booking.id)!, zone, idNeeded, taken.has(row.booking.id), language, needs)),
  }));
}

/**
 * "Earlier requests" (plans/155-away-pause-invitation-and-note.md, part 3): the website's list
 * (src/app/host/requests/earlier-requests.tsx), from the same reader (`invitableFor`) and with the same lines about
 * each person (`aboutWaiting`). "Invite" only where the sending would go through, as there. Null when there is nobody.
 */
export async function earlierFor(hostId: string, now: Date, language: Language = ENGLISH): Promise<NonNullable<AppRequests["earlier"]> | null> {
  const people = (await invitableFor(db, hostId, now)).slice(0, INVITE.listed);
  if (people.length === 0) return null;
  const [about, zone, offer, idNeeded] = await Promise.all([aboutWaiting(hostId, people, now), calendarZoneOf(hostId), offerOf(hostId), acceptNeeds(hostId, language)]);
  const hostCan = zone !== null && offer !== null && offer.canTakePaid && idNeeded === null;
  const said = hostRequestsSaid(language);
  const asked = aroundWhen(said.invite.askedFor);
  const send = proposalSaid(language).proposal.send;
  const rows: AppEarlierOne[] = people.map(({ booking, customerName }) => {
    const them = about.get(booking.id)!;
    return {
      id: booking.id,
      name: customerName,
      minutes: booking.lengthMinutes,
      // "Asked for " before the moment, and what follows it in a language that puts the moment first.
      askedWords: asked.before,
      askedAfter: asked.after,
      askedFor: booking.startsAt.toISOString(),
      known: them.known,
      rating: them.rating ? { average: them.rating.average, count: them.rating.count } : null,
      ratingWords: them.known && !them.rating ? said.own.ratingNew : null,
      // (No "ID confirmed": the website's list has no such mark for a request that has ended.)
      words: them.words,
      photoId: them.photoId,
      accounts: them.accounts,
      callsBefore: them.callsBefore,
      lastCallAt: them.lastCallAt ? them.lastCallAt.toISOString() : null,
      note: noteField(said),
      // The form is the one of "Propose another time", with every time that works: the app draws the calendar it is sent for this request.
      // (The field's label is the word of "A time for one person": the area "kept-time".)
      invite: hostCan && offer.lengths.includes(booking.lengthMinutes) ? { label: said.invite.button, start: keptStartSaid(language, zone), zone, send: say(send, { name: customerName }, language), hint: inviteHintSaid(said.invite, PROPOSAL.answerHours, language) } : null,
    };
  });
  return { title: said.invite.listTitle, rows };
}

/** The list for this host. For someone nobody has asked, it is simply empty. */
export async function requestsFor(host: { id: string }, now: Date, language: Language = ENGLISH): Promise<AppRequests> {
  const waiting = await waitingForHost(host.id);
  const about = await aboutWaiting(host.id, waiting, now);
  const [proposed, earlier] = await Promise.all([proposedByHost(host.id, now, language), earlierFor(host.id, now, language)]);
  const own = hostRequestsSaid(language).own;
  // Times a customer proposed for a booked call are not here (plans/143, rule A): they are on that call, under
  // "Upcoming calls" on the home screen. The title counts only requests.
  return {
    title: requestsTitleSaid(own, waiting.length, language),
    // No lines of explanation under the title any more (the founder, 15 December 2026). The part stays, empty, for apps built before.
    intro: [],
    empty: waiting.length === 0 ? own.empty : null,
    // Inside a time: whoever has had the most calls with her first, as on the website (plans/100).
    groups: await requestGroups(host.id, regularsFirst(byTime(waiting), about), about, language),
    refreshSeconds: LIST_REFRESH_SECONDS,
    ...(proposed ? { proposed } : {}),
    ...(earlier ? { earlier } : {}),
  };
}
