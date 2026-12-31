/**
 * A call's page before the call, and a person's calls a page at a time, for the phone app
 * (plans/45-phone-apps/08-the-calls-page.md): what the website's pages show, from the very same
 * gathering (src/lib/call-page/gather.ts, src/lib/home/list-calls.ts) and with the very same
 * sentences (src/lib/call-page/words.ts), said in the asker's language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k), for a call's customer and for its host
 * (part 3, piece 3k). What stays English here says why, at its place: a proposal to move the call (part 3), member
 * time (part 4), and what follows a call that is over (piece 2n). A refund request's status is said in the asker's
 * language (part 4, piece 4f).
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
import { callSaid } from "@/lib/call-page/call-said";
import { reportOrBlockSaid } from "@/lib/safety/block-words";
import { blockSaidIn } from "@/lib/safety/said";
import { callTitle, cancelRuleSentence, cancelWords, heldSaid, hostCancelMemberWords, inCalendarSaid, owedForHostSaid, owedPoints, paidHowWords, payPoints, type CallSaid } from "@/lib/call-page/words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { noteShown } from "@/lib/home/note-page";
import { notesWithSaid } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";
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
function stateWords(page: CallPage, said: CallSaid): Pick<AppCallPage, "words" | "small"> {
  const { call, state } = page;
  const { call: W, language } = said;
  if (state === "cancelled") return { words: [W.cancelled], small: null };
  if (state === "ended") return { words: [W.ended], small: null };
  if (state === "blocked") return { words: [W.blocked], small: null };
  if (state === "too_early") return { words: sentenceParts(W.tooEarly, {}, { when: payOpensAt(call.startsAt).toISOString() }, language), small: W.tooEarlySmall };
  if (state === "host_waits") return { words: [say(W.hostWaits, { name: page.otherName ?? W.theCustomer }, language)], small: say(W.hostWaitsSmallApp, { price: page.bookedPrice ?? "" }, language) };
  // The customer, once the hold is in place: what is held, said above the countdown (plans/63-three-small-decisions.md).
  if (state === "room" && page.heldNow && page.bookedPrice) return { words: [heldSaid(said, page.bookedPrice)], small: null };
  return { words: null, small: null };
}

/**
 * One call's page, for one of its two people; null for anyone else, whether or not the call
 * exists. Only ever reads: a hold that waits at Stripe is asked about with the step "pay-check".
 *
 * `language`: the asker's. An address that hands none gets English.
 */
export async function callPageFor(person: { id: string }, callId: string, now: Date, notice: string | null = null, language: Language = ENGLISH): Promise<AppCallPage | null> {
  const page = await gatherCallPage(person.id, callId, now, { sync: false });
  if (!page) return null;
  const { call, role, payment } = page;
  const said = callSaid(language);
  const W = said.call;
  // For the host: her customer by name, or "this customer" in her language, and the heading of her notes about
  // them, "My notes with Sam" (the area "person").
  const thisCustomer = page.otherName ?? standIns(language).customer.this;
  const notesTitle = notesWithSaid(words(language, "person"), thisCustomer, language);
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
      ? owedForHostSaid(said, page.owed.amount, page.otherName ?? W.customerFirst)
      : role === "customer" && page.owed?.paid
        ? say(W.owedPaid, { amount: page.owed.amount }, language)
        : page.owedSoon
          ? W.owedSoon
          : null;
  return {
    id: call.id,
    role,
    title: callTitle(W, page.otherName ?? said.small.unknown, language),
    // Empty since 21 December 2026 (less to read). The key stays for apps from before.
    roleWords: "",
    startsAt: call.startsAt.toISOString(),
    endsAt: call.endsAt.toISOString(),
    paidHow: paidHowWords(said, { kind: payment?.kind ?? null, role, pricePer15: page.pricePer15, upTo: page.upTo, perMinute: page.payAfter?.perMinute, perHour: page.payAfter?.perHour, memberMinutes: page.memberMinutes }),
    // A call now that is paid for afterwards has no booked end (plans/85): only its start is shown.
    ...(page.payAfter ? { noLength: { label: W.callNowLabel } } : {}),
    ...(owedNote ? { owedNote } : {}),
    serverNow: now.toISOString(),
    state,
    ...(stopped && state === "blocked" ? { words: [W.cannotGoAhead], small: null } : payOver && state === "blocked" ? { words: [W.payOver], small: null } : stateWords({ ...page, state }, said)),
    pay:
      owes && page.owed
        ? {
            title: say(W.owedTitle, { amount: page.owed.amount }, language),
            points: owedPoints(said, { amount: page.owed.amount, pricePer15: page.pricePer15 ?? "", hostName: page.otherName ?? W.theHost }),
            button: say(W.owedButton, { amount: page.owed.amount }, language),
            givenUp: W.owedGivenUp,
            notHeld: W.owedNotPaid,
            notConfirmed: W.owedNotConfirmedApp,
            checkAgain: W.payCheckAgain,
          }
        : state === "pay" && page.bookedPrice && page.pricePer15
        ? {
            title: W.payTitle,
            points: payPoints(said, { pricePer15: page.pricePer15, bookedPrice: page.bookedPrice, cancelRule: cancelRuleSentence(said, call.freeCancelMinutes, page.bookedPrice), wholeBookingSaid: page.wholeBookingSaid, cardKept: page.cardKept, payBy: page.payBy, memberMinutes: page.memberMinutes }),
            button: say(W.payButton, { price: page.bookedPrice }, language),
            givenUp: W.payGivenUp,
            notHeld: W.payNotHeld,
            notConfirmed: W.payNotConfirmedApp,
            checkAgain: W.payCheckAgain,
          }
        : null,
    room: state === "room" ? { opensAt: roomOpensAt(call).toISOString(), open: roomState(call, now) === "open", enter: W.goToCall } : null,
    // Only for the host, only when there is a note, and never once the call is over.
    // (A note is only shown here: the date lines in it are written her way, `noteShown`; what is stored stays as it is.)
    about: role === "host" && !callOver && page.about?.text ? { title: notesTitle, text: noteShown(page.about.text, language) } : null,
    // For an app that knows "We talked 7 times" (plans/164, rule 6a): the two photos and the count, and her latest note.
    together:
      role === "host" && !callOver && page.together
        ? { times: page.together.talked.times, firstAt: page.together.talked.firstAt, lastAt: page.together.talked.lastAt, ownPhotoId: page.together.ownPhotoId, photoId: page.together.photoId, name: thisCustomer, person: page.together.personId ? contactKey(person.id, page.together.personId) : null }
        : null,
    latestNote: role === "host" && !callOver && page.latestNote ? { ...page.latestNote, text: noteShown(page.latestNote.text, language), title: notesTitle } : null,
    cancel:
      !callOver && page.cancel !== "not_allowed"
        ? {
            // A host cancelling a member's call is told what it means for her pay (plans/130). The app shows these words above the button and in its question.
            // (She agrees to them by the question's button: the area "host-cancel-terms".)
            words: page.hostMemberCancel ? hostCancelMemberWords(words(language, "host-cancel-terms"), { name: page.otherName, ...page.hostMemberCancel }, language) : cancelWords(said, { member: payment?.kind === "member_call", outcome: page.cancel, bookedPrice: page.bookedPrice, frozen: page.memberFrozen, memberMinutes: page.memberMinutes }),
            button: W.cancelButton,
            shown: page.cancel,
            yes: W.cancelYes,
            no: W.cancelNo,
          }
        : null,
    // "Propose another time", and a proposal that is open either way (plans/131, parts 2 and 3). Not once the call is over.
    ...(!callOver && call.startsAt > now ? { move: await moveForCallPage(call, person.id, payment ?? null, page.otherName ?? (role === "host" ? standIns(language).customer.theFirst : standIns(language).host.theFirst), now, language) } : {}),
    // "Add to calendar", where the website's page has it (plans/145, part 2a). The file's address carries a key for
    // this call and this person: the phone's browser, which fetches the file, has no sign-in of ours.
    ...(page.calendar
      ? {
          calendar: {
            button: W.addToCalendar,
            google: { label: W.calendarGoogle, address: googleCalendarLink(page.calendar) },
            outlook: { label: W.calendarOutlook, address: outlookCalendarLink(page.calendar) },
            file: { label: W.calendarFile, page: calendarFilePage(call.id, fileKeyFor(call.id, person.id, now)) },
            notOpened: W.calendarNotOpened,
          },
        }
      : {}),
    // In the button's place, for a person whose connected calendar holds this call (plans/145, part 3).
    ...(page.inCalendar ? { inCalendar: inCalendarSaid(W, page.inCalendar) } : {}),
    // A call that is over, or was cancelled, leads to its results, as the website's page does.
    // ("See the details" stands once, with the calendar: the area "home-calendar", piece 2d.)
    details: over ? { label: words(language, "home-calendar").seeDetails } : null,
    // Once the call is over, the two can still report or block each other: the screen that follows "End call now" does it.
    // Not for someone whose details have been removed: there is nobody left to report or block.
    // plans/171, part 2: this screen is moved by a later piece (2n).
    // ("Report or block Sam" is a block's sentence, in the asker's language: the area "block", part 4, piece 4g.)
    afterEnd: state === "ended" && !(await detailsRemoved(role === "host" ? call.customerId : call.hostId)) ? { label: reportOrBlockSaid(blockSaidIn(language), page.otherName ?? ((inside: Language) => standIns(inside)[role === "host" ? "customer" : "host"].the)) } : null,
    // (While what he owes is being worked out, or waits to be paid, the page can still change by itself. So can the
    // page of an ended call now whose last part his bank has not answered yet: a no turns it into the step to pay.)
    refreshSeconds: page.owedSoon || (over && page.settling) ? OWED_SOON_SECONDS : owes ? WATCH_SECONDS : over ? null : page.follows ? FOLLOW_SECONDS : WATCH_SECONDS,
    notice,
  };
}

/**
 * A person's calls, a page at a time: the coming ones (the soonest first) or the past ones (the newest first, each
 * with this person's own rating). `language`: the asker's; an address that hands none gets English.
 */
export async function callsFor(person: { id: string }, kind: "coming" | "past", page: number, now: Date, language: Language = ENGLISH): Promise<AppCalls> {
  const W = words(language, "call");
  const home = words(language, "home");
  if (kind === "coming") {
    const { calls, later } = await comingCallRows(person.id, page, now);
    const listed = await listCalls(person.id, calls, now, language);
    return { kind, serverNow: new Date().toISOString(), title: W.comingTitle, calls: listed.map((call) => ({ ...callFor(call, bothSides(listed), person.id), status: null, ownRating: null })), page, more: later, empty: calls.length === 0 ? (page === 1 ? home.noCall : W.noMore) : null };
  }
  const { calls, older } = await pastCallRows(person.id, page, now);
  const listed = await listCalls(person.id, calls, now, language);
  const cancelled = new Set(calls.filter((call) => call.cancelledAt).map((call) => call.id));
  // A refund request's short status stands in the place of "Finished" (the founder, 24 December 2026), as on the website's list.
  const refundOf = await refundStatusOf(calls.map((call) => call.id), language);
  // "My rating" (plans/69-home-page-in-order.md, choice T), from the function the website's "Past calls" asks: the
  // stars this person gave, or "open" while they can still rate the call. Never what the other person gave.
  const ratingOf = await ownRatingsOf(person.id, calls, now);
  const ownRating = (callId: string) => {
    const rating = ratingOf.get(callId);
    return rating === "open" ? ("open" as const) : (rating?.stars ?? null);
  };
  return {
    kind,
    serverNow: new Date().toISOString(),
    title: home.pastCalls,
    // A past call is never open and is always over, also one that was cancelled before its time.
    calls: listed.map((call) => ({ ...callFor(call, bothSides(listed)), open: false, finished: true, status: cancelled.has(call.id) ? W.statusCancelled : (refundOf.get(call.id) ?? words(language, "home-calendar").finished), ownRating: ownRating(call.id) })),
    page,
    more: older,
    empty: calls.length === 0 ? (page === 1 ? W.noPast : W.noMore) : null,
  };
}
