/**
 * The home page for the phone app (plans/45-phone-apps/04-the-home-page.md): what the website's
 * page shows, minus projects, from the very same gathering (src/lib/home/gather.ts).
 *
 * The answer is built field by field, never by handing over whole records. So nothing the app
 * must not have can travel inside something it may: not a customer's email, not the diary choice
 * that sits in a followed host's line, not a field added to a record later.
 */
import "server-only";
import type { ListedCall } from "@/components/call-row";
import { keptTimeOver } from "@/lib/booking/kept-times";
import { byTime } from "@/lib/booking/waiting-list";
import { roomOpensAt } from "@/lib/calls";
import { FOLLOW } from "@/lib/follows/rules";
import { CALENDAR } from "@/lib/home/calendar";
import { gatherHome } from "@/lib/home/gather";
import { notPaidYet } from "@/lib/home/payment-line";
import { HOME } from "@/lib/home/rules";
import { noCallWords, requestWords } from "@/lib/home/words";
import { formatMoney } from "@/lib/payments/access";
import { hostHeading } from "@/lib/profiles/host-page-words";
import { languageNames } from "@/lib/profiles/languages";
import { SUGGEST, SUGGEST_WHY } from "@/lib/suggestions/rules";
import { waitingDisputeFor } from "./disputes";
import type { AppCall, AppHome, AppSwitches } from "./types";

/** One call, field by field. `about` is only ever there when the gathering attached it: for a call this person hosts that is not over. */
export function callFor(call: ListedCall): AppCall {
  return {
    id: call.id,
    startsAt: call.startsAt,
    endsAt: call.endsAt,
    minutes: call.minutes,
    name: call.name,
    photoId: call.photoId,
    hosting: call.hosting,
    // A call that is over is never "open", also when it was ended early and its booked time still runs.
    open: call.open && !call.finished,
    finished: call.finished,
    payment: call.payment,
    ...(call.earned ? { earned: { text: call.earned.text, cents: call.earned.cents, soFar: call.earned.soFar } } : {}),
    ...(call.moneyOpen ? { moneyOpen: true as const } : {}),
    ...(call.about
      ? { about: { words: call.about.words, idConfirmed: call.about.idConfirmed, member: call.about.member, callsBefore: call.about.callsBefore, lastCallAt: call.about.lastCallAt, note: call.about.note } }
      : {}),
  };
}

/**
 * How one of a person's own requests stands, in words. A request for a time the host kept for this person
 * (plans/45-phone-apps/15b-a-time-kept-for-one-person.md, decision 4) has words of its own: she has said yes
 * already, so a card books the call (nothing is sent for an answer); once the kept time is over no card is asked
 * for, as on the request's page; and one that did not go through was not booked (nobody left it unanswered).
 */
async function requestWordsFor(booking: { source: string; stage: string; endedReason: string | null; keptTimeId: string | null }, now: Date): Promise<string> {
  if (booking.keptTimeId && booking.stage === "card") return (await keptTimeOver(booking.keptTimeId, now)) ? "the host is no longer keeping this time, so it cannot be booked" : "card details needed to book it";
  if (booking.keptTimeId && booking.stage === "ran_out") return "not booked";
  return requestWords(booking);
}

export async function homeFor(person: { id: string; name: string; paused: boolean }, dayAsked: unknown, switches: AppSwitches): Promise<AppHome> {
  // Never the diary: projects are not in the apps, and nothing of one is read for them.
  const home = await gatherHome(person, dayAsked, { diary: false });
  // The times asked for, newest first, each with the people who asked for it; the first few times are listed. The
  // order is the website's own, from the one function that groups them (plans/69, choice E).
  const times = byTime(home.toAnswer);
  return {
    serverNow: home.drawn.toISOString(),
    firstName: person.name.trim().split(/\s+/)[0] ?? "",
    hosting: home.hosts ? { page: home.ownProfile?.status === "approved" && !home.ownProfile.hidden ? home.ownProfile.handle : null } : null,
    calls: home.listed.map(callFor),
    next: home.next ? { id: home.next.id, opensAt: roomOpensAt(home.next).toISOString(), notPaid: notPaidYet(home.paymentsOf.get(home.next.id) ?? []) } : null,
    noCall: home.next ? null : noCallWords(home.followed.length === 0 && home.requests.length === 0, person.paused),
    calendar: {
      shown: home.hasCalls || home.toAnswer.length > 0,
      day: home.day,
      asks: home.asks.map((ask) => ({ startsAt: ask.startsAt, endsAt: ask.endsAt, count: ask.count })),
      cut: home.cut,
      most: CALENDAR.most,
    },
    toAnswer: {
      count: home.toAnswer.length,
      times: times.length,
      shown: times
        .slice(0, HOME.requestTimesShown)
        .flatMap(([, rows]) => rows)
        .map(({ booking, customerName }) => ({
          id: booking.id,
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
          minutes: booking.lengthMinutes,
          price: booking.totalCents > 0 ? formatMoney(booking.totalCents) : "free",
          name: customerName,
          respondBy: booking.respondBy ? booking.respondBy.toISOString() : null,
        })),
    },
    toRate: home.toRate.map((call) => ({ callId: call.callId, otherName: call.otherName, endsAt: call.endsAt.toISOString() })),
    requests: await Promise.all(home.requests.map(async ({ booking, hostName }) => ({ id: booking.id, hostName, startsAt: booking.startsAt.toISOString(), words: await requestWordsFor(booking, home.drawn) }))),
    followed: {
      total: home.followed.length,
      // Name, page, "available now" and photo, and nothing else of the line: the host's account id, the diary choice and the email hours stay on the server.
      hosts: home.shownHosts.map((host) => ({
        name: host.name,
        handle: host.handle,
        available: switches.availableNow && host.available && Boolean(host.handle),
        photoId: host.handle ? (home.photos.get(host.hostId) ?? null) : null,
      })),
    },
    suggested: home.suggested
      ? {
          day: home.suggested.day,
          made: home.suggested.made,
          shownFirst: SUGGEST.shown,
          why: SUGGEST_WHY,
          hosts: home.suggested.hosts.map((host) => ({
            place: host.place,
            handle: host.handle,
            name: host.displayName,
            heading: hostHeading(host.displayName, host.firstAccount),
            price: host.pricePer15Cents === 0 ? "Free calls" : `${formatMoney(host.pricePer15Cents)} per 15 minutes`,
            languages: languageNames(host.languages),
            seen: host.seen,
            rating: host.rating ? { average: host.rating.average, count: host.rating.count } : null,
            photoId: host.photoId,
            availableNow: switches.availableNow && host.open.availableNow,
            nextOpen: host.open.nextOpen ? host.open.nextOpen.toISOString() : null,
          })),
        }
      : null,
    // A bank dispute that waits for her choice (part 16c): the apps show no messages "From Connect", so this line stands in for the one that has a deadline.
    dispute: await waitingDisputeFor(person.id, home.drawn),
    takeCalls: home.soonest.length === 0,
    refreshSeconds: FOLLOW.refreshSeconds,
  };
}
