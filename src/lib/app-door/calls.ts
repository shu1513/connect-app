/**
 * A call's page before the call, and a person's calls a page at a time, for the phone app
 * (plans/45-phone-apps/08-the-calls-page.md): what the website's pages show, from the very same
 * gathering (src/lib/call-page/gather.ts, src/lib/home/list-calls.ts) and with the very same
 * sentences (src/lib/call-page/words.ts).
 *
 * The answers are built field by field. No account id travels, no card or Stripe detail, and
 * nothing about a customer beyond what the home page's own rules hand a host.
 */
import { moveForCallPage } from "./proposals";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { calendarFilePage, fileKeyFor, googleCalendarLink, outlookCalendarLink } from "@/lib/calendar/button";
import { gatherCallPage, type CallPage } from "@/lib/call-page/gather";
import { APP_ROOM_WORDS } from "@/lib/call-page/room-words";
import { END_WORDS } from "@/lib/call-page/end-words";
import { CALL_WORDS, cancelRuleSentence, cancelWords, hostCancelMemberWords, owedPoints, paidHowWords, payPoints } from "@/lib/call-page/words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { ENGLISH } from "@/lib/home/languages";
import { comingCallRows, listCalls, pastCallRows } from "@/lib/home/list-calls";
import { refundStatusOf } from "@/lib/refunds/requests";
import { payOpensAt } from "@/lib/payments/rules";
import { ownRatingsOf } from "@/lib/ratings/ratings";
import { mayStillAct } from "@/lib/safety/may-act";
import { bothSides, callFor } from "./home";
import { contactKey } from "./people";
import type { AppCallPage, AppCalls } from "./types";

/** How often the app asks again while a hold may land any second, and while a page can otherwise change by itself. */
const FOLLOW_SECONDS = 3;
const WATCH_SECONDS = 30;
/** While what is owed for a call is being worked out (a few minutes after its end): as often as the website's page asks. */
const OWED_SOON_SECONDS = 15;

/**
 * Whether a person's details have been removed after they deleted their account (their name then reads "A deleted
 * account"). Nobody is left to report, block or write to, so the app offers none of the three (plans/61-walk-findings.md).
 */
export async function detailsRemoved(userId: string): Promise<boolean> {
  const [row] = await db.select({ at: schema.user.wipeFinishedAt }).from(schema.user).where(eq(schema.user.id, userId));
  return Boolean(row?.at);
}

/** The state's own sentence and the smaller one under it, in the website's words. */
function stateWords(page: CallPage): Pick<AppCallPage, "words" | "small"> {
  const { call, state } = page;
  if (state === "cancelled") return { words: [CALL_WORDS.cancelled], small: null };
  if (state === "ended") return { words: [CALL_WORDS.ended], small: null };
  if (state === "blocked") return { words: [CALL_WORDS.blocked], small: null };
  if (state === "too_early") return { words: [CALL_WORDS.tooEarlyBefore, { time: payOpensAt(call.startsAt).toISOString() }, CALL_WORDS.tooEarlyAfter], small: CALL_WORDS.tooEarlySmall };
  if (state === "host_waits") return { words: [CALL_WORDS.hostWaits(page.otherName ?? "the customer")], small: `${CALL_WORDS.hostWaitsSmall(page.bookedPrice ?? "")}${CALL_WORDS.updatesByItself}` };
  // The customer, once the hold is in place: what is held, said above the countdown (plans/63-three-small-decisions.md).
  if (state === "room" && page.heldWords) return { words: [page.heldWords], small: null };
  return { words: null, small: null };
}

/**
 * One call's page, for one of its two people; null for anyone else, whether or not the call
 * exists. Only ever reads: a hold that waits at Stripe is asked about with the step "pay-check".
 */
export async function callPageFor(person: { id: string }, callId: string, now: Date, notice: string | null = null): Promise<AppCallPage | null> {
  const page = await gatherCallPage(person.id, callId, now, { sync: false });
  if (!page) return null;
  const { call, role, payment } = page;
  // The step that pays and the way into the room are refused once the call's two people may no longer act (an account
  // closed or paused, or a block between them; the step that cancels such a call may not have run yet). So neither is
  // offered then: the page says that the call can no longer go ahead, in the state that offers nothing
  // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6). Both people read that same sentence, also where
  // the page would only speak of paying: the host who waits for the customer to pay, and the customer who is told
  // from when the call can be paid for. Cancelling stays. (A call that is not over has no "Report" and no "Block" on
  // this page, here as before: those hang on a call that has ended.)
  const stopped = (page.state === "pay" || page.state === "room" || page.state === "host_waits" || page.state === "too_early") && !(await mayStillAct(call.hostId, call.customerId));
  // A call whose booked end has passed is over, whatever else was open about it (unpaid, or its room simply
  // empty now): the page then says so and offers nothing more. (The website's page finds this out by its own clock.)
  // What is owed for a call that was paid for afterwards (plans/85-call-now-pay-after.md, decision 8) is paid on this
  // page though the call is over: the customer's step to pay, in its own words. (The state is "pay", which every
  // copy of the app knows.)
  const owes = page.state === "owes" && page.owed !== null;
  // The time to confirm the card is over (plans/101-booking-on-short-notice.md): no card is asked for any more. Said
  // with the state every app knows for a call that cannot go ahead, and its own sentence.
  const payOver = page.state === "pay" && page.payOver;
  const state = owes ? "pay" : (page.state !== "cancelled" && roomState(call, now) === "closed") || page.state === "owes" ? "ended" : stopped || payOver ? "blocked" : page.state;
  const over = state === "cancelled" || state === "ended";
  // The call itself is over also while its customer still owes for it: no note to read while waiting, no cancelling.
  // (The ways on from a call that is over, `details` and `afterEnd`, come with the states "ended" and "cancelled" and
  // with no other, which is what every copy of the app checks: while he owes, the page is the step to pay. The call's
  // results are reached from "Past calls", and lead back here: `payOwed` in results.ts.)
  const callOver = over || owes;
  const owedNote =
    role === "host" && page.owed && !page.owed.paid
      ? CALL_WORDS.owedForHost(page.owed.amount, page.otherName ?? "The customer")
      : role === "customer" && page.owed?.paid
        ? CALL_WORDS.owedPaid(page.owed.amount)
        : page.owedSoon
          ? CALL_WORDS.owedSoon
          : null;
  return {
    id: call.id,
    role,
    title: CALL_WORDS.title(page.otherName ?? "Unknown"),
    // Empty since 21 December 2026 (less to read). The key stays for apps from before.
    roleWords: "",
    startsAt: call.startsAt.toISOString(),
    endsAt: call.endsAt.toISOString(),
    paidHow: paidHowWords({ kind: payment?.kind ?? null, role, pricePer15: page.pricePer15, upTo: page.upTo, perMinute: page.payAfter?.perMinute, memberMinutes: page.memberMinutes }),
    // A call now that is paid for afterwards has no booked end (plans/85): only its start is shown.
    ...(page.payAfter ? { noLength: { label: CALL_WORDS.callNowLabel } } : {}),
    ...(owedNote ? { owedNote } : {}),
    serverNow: now.toISOString(),
    state,
    ...(stopped && state === "blocked" ? { words: [CALL_WORDS.cannotGoAhead], small: null } : payOver && state === "blocked" ? { words: [CALL_WORDS.payOver], small: null } : stateWords({ ...page, state })),
    pay:
      owes && page.owed
        ? {
            title: CALL_WORDS.owedTitle(page.owed.amount),
            points: owedPoints({ amount: page.owed.amount, pricePer15: page.pricePer15 ?? "", hostName: page.otherName ?? "the host" }),
            button: CALL_WORDS.owedButton(page.owed.amount),
            givenUp: CALL_WORDS.owedGivenUp,
            notHeld: CALL_WORDS.owedNotPaid,
            notConfirmed: `${CALL_WORDS.owedNotConfirmed} Please try again in a moment.`,
            checkAgain: CALL_WORDS.payCheckAgain,
          }
        : state === "pay" && page.bookedPrice && page.pricePer15
        ? {
            title: CALL_WORDS.payTitle,
            points: payPoints({ pricePer15: page.pricePer15, bookedPrice: page.bookedPrice, cancelRule: cancelRuleSentence(call.freeCancelMinutes, page.bookedPrice), wholeBookingSaid: page.wholeBookingSaid, cardKept: page.cardKept, payBy: page.payBy, memberMinutes: page.memberMinutes }),
            button: CALL_WORDS.payButton(page.bookedPrice),
            givenUp: CALL_WORDS.payGivenUp,
            notHeld: CALL_WORDS.payNotHeld,
            notConfirmed: `${CALL_WORDS.payNotConfirmed} Please try again in a moment.`,
            checkAgain: CALL_WORDS.payCheckAgain,
          }
        : null,
    room: state === "room" ? { opensAt: roomOpensAt(call).toISOString(), open: roomState(call, now) === "open", enter: APP_ROOM_WORDS.goToCall } : null,
    // Only for the host, only when there is a note, and never once the call is over.
    about: role === "host" && !callOver && page.about?.text ? { title: CALL_WORDS.aboutTitle(page.otherName ?? "this customer"), text: page.about.text } : null,
    // For an app that knows "We talked 7 times" (plans/164, rule 6a): the two photos and the count, and her latest note.
    together:
      role === "host" && !callOver && page.together
        ? { times: page.together.talked.times, firstAt: page.together.talked.firstAt, lastAt: page.together.talked.lastAt, ownPhotoId: page.together.ownPhotoId, photoId: page.together.photoId, name: page.otherName ?? "this customer", person: page.together.personId ? contactKey(person.id, page.together.personId) : null }
        : null,
    latestNote: role === "host" && !callOver && page.latestNote ? { ...page.latestNote, title: CALL_WORDS.aboutTitle(page.otherName ?? "this customer") } : null,
    cancel:
      !callOver && page.cancel !== "not_allowed"
        ? {
            // A host cancelling a member's call is told what it means for her pay (plans/130). The app shows these words above the button and in its question.
            words: page.hostMemberCancel ? hostCancelMemberWords({ name: page.otherName, ...page.hostMemberCancel }) : cancelWords({ member: payment?.kind === "member_call", outcome: page.cancel, bookedPrice: page.bookedPrice, frozen: page.memberFrozen, memberMinutes: page.memberMinutes }),
            button: CALL_WORDS.cancelButton,
            shown: page.cancel,
            yes: CALL_WORDS.cancelYes,
            no: CALL_WORDS.cancelNo,
          }
        : null,
    // "Propose another time", and a proposal that is open either way (plans/131, parts 2 and 3). Not once the call is over.
    ...(!callOver && call.startsAt > now ? { move: await moveForCallPage(call, person.id, payment ?? null, page.otherName ?? (role === "host" ? "The customer" : "The host"), now) } : {}),
    // "Add to calendar", where the website's page has it (plans/145, part 2a). The file's address carries a key for
    // this call and this person: the phone's browser, which fetches the file, has no sign-in of ours.
    ...(page.calendar
      ? {
          calendar: {
            button: CALL_WORDS.addToCalendar,
            google: { label: CALL_WORDS.calendarGoogle, address: googleCalendarLink(page.calendar) },
            outlook: { label: CALL_WORDS.calendarOutlook, address: outlookCalendarLink(page.calendar) },
            file: { label: CALL_WORDS.calendarFile, page: calendarFilePage(call.id, fileKeyFor(call.id, person.id, now)) },
            notOpened: CALL_WORDS.calendarNotOpened,
          },
        }
      : {}),
    // In the button's place, for a person whose connected calendar holds this call (plans/145, part 3).
    ...(page.inCalendar ? { inCalendar: page.inCalendar } : {}),
    // A call that is over, or was cancelled, leads to its results, as the website's page does.
    details: over ? { label: CALL_WORDS.details } : null,
    // Once the call is over, the two can still report or block each other: the screen that follows "End call now" does it.
    // Not for someone whose details have been removed: there is nobody left to report or block.
    afterEnd: state === "ended" && !(await detailsRemoved(role === "host" ? call.customerId : call.hostId)) ? { label: END_WORDS.reportOrBlock(page.otherName ?? (role === "host" ? "the customer" : "the host")) } : null,
    // (While what he owes is being worked out, or waits to be paid, the page can still change by itself. So can the
    // page of an ended call now whose last part his bank has not answered yet: a no turns it into the step to pay.)
    refreshSeconds: page.owedSoon || (over && page.settling) ? OWED_SOON_SECONDS : owes ? WATCH_SECONDS : over ? null : page.follows ? FOLLOW_SECONDS : WATCH_SECONDS,
    notice,
  };
}

/** A person's calls, a page at a time: the coming ones (the soonest first) or the past ones (the newest first, each with this person's own rating). */
export async function callsFor(person: { id: string }, kind: "coming" | "past", page: number, now: Date): Promise<AppCalls> {
  if (kind === "coming") {
    const { calls, later } = await comingCallRows(person.id, page, now);
    // plans/171, part 2: this screen is moved by a later piece.
    const listed = await listCalls(person.id, calls, now, ENGLISH);
    return { kind, serverNow: new Date().toISOString(), title: CALL_WORDS.comingTitle, calls: listed.map((call) => ({ ...callFor(call, bothSides(listed), person.id), status: null, ownRating: null })), page, more: later, empty: calls.length === 0 ? (page === 1 ? CALL_WORDS.noComing : CALL_WORDS.noMore) : null };
  }
  const { calls, older } = await pastCallRows(person.id, page, now);
  // plans/171, part 2: this screen is moved by a later piece.
  const listed = await listCalls(person.id, calls, now, ENGLISH);
  const cancelled = new Set(calls.filter((call) => call.cancelledAt).map((call) => call.id));
  // A refund request's short status stands in the place of "Finished" (the founder, 24 December 2026), as on the website's list.
  const refundOf = await refundStatusOf(calls.map((call) => call.id));
  // "Your rating" (plans/69-home-page-in-order.md, choice T), from the function the website's "Past calls" asks: the
  // stars this person gave, or "open" while they can still rate the call. Never what the other person gave.
  const ratingOf = await ownRatingsOf(person.id, calls, now);
  const ownRating = (callId: string) => {
    const rating = ratingOf.get(callId);
    return rating === "open" ? ("open" as const) : (rating?.stars ?? null);
  };
  return {
    kind,
    serverNow: new Date().toISOString(),
    title: CALL_WORDS.pastTitle,
    // A past call is never open and is always over, also one that was cancelled before its time.
    calls: listed.map((call) => ({ ...callFor(call, bothSides(listed)), open: false, finished: true, status: cancelled.has(call.id) ? CALL_WORDS.statusCancelled : (refundOf.get(call.id) ?? CALL_WORDS.statusEnded), ownRating: ownRating(call.id) })),
    page,
    more: older,
    empty: calls.length === 0 ? (page === 1 ? CALL_WORDS.noPast : CALL_WORDS.noMore) : null,
  };
}
