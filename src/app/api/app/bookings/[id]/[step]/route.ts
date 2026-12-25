import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { bookingPageFor, detailsWithheld, mayBlockThrough, mayEnterCard } from "@/lib/app-door/booking";
import { proposeWeekFor } from "@/lib/app-door/requests";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppCardStep, AppNoteSaved } from "@/lib/app-door/types";
import { accept, BookingError, cardStepOf, decline, finishCardStep, takeBack } from "@/lib/booking/bookings";
import { gatherRequest } from "@/lib/booking/request-page";
import { CalendarError } from "@/lib/booking/calendar";
import { hostRequestsSaid } from "@/lib/booking/host-requests-said";
import { keptTimeOver, proposeAsTyped } from "@/lib/booking/kept-times";
import { inviteAfterRequest, proposeTimes } from "@/lib/booking/proposals";
import { bookSaid } from "@/lib/booking/book-said";
import { requestSaid } from "@/lib/booking/request-said";
import { stageWords } from "@/lib/booking/request-words";
import { cardStepOpen } from "@/lib/booking/rules";
import { continueMemberBooking } from "@/lib/membership/member-steps";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { NoteError, saveHostNote } from "@/lib/people/contacts";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { blockAfterSaid } from "@/lib/safety/block-words";
import { blockSaidIn } from "@/lib/safety/said";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { block, BlockError } from "@/lib/safety/blocks";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";

/** What the customer of a request does, what its host does, and what either of them can do. */
const FOR_CUSTOMER = ["card", "card-saved", "take-back", "finish"];
const FOR_HOST = ["accept", "decline", "propose", "propose-week", "propose-times", "invite", "note"];
const FOR_EITHER = ["block"];

/**
 * What the two people of a request do with it, from the phone app
 * (plans/45-phone-apps/06-asking-for-a-call.md and 07-a-hosts-requests.md), on the very functions
 * the website uses.
 *
 * The customer who made it:
 *   POST /api/app/bookings/[id]/card         what Stripe's card sheet needs (also when it must be made again)
 *   POST /api/app/bookings/[id]/card-saved   "the sheet is closed": the server asks Stripe whether the card
 *                                            really was saved, checks everything again, and only then sends the request
 *   POST /api/app/bookings/[id]/take-back    take a waiting request back
 *   POST /api/app/bookings/[id]/finish       a member's booking that waits for its month's payment: carry on
 *                                            from wherever it stopped (plans/45-phone-apps/13-memberships.md)
 * The host it was sent to:
 *   POST /api/app/bookings/[id]/accept       accept it: the call is booked (not for a call asked for "now")
 *   POST /api/app/bookings/[id]/decline      decline it; { note }: her own words with the "no", optional (plans/155,
 *                                            part 4; "propose-times" and "invite" take the same)
 *   POST /api/app/bookings/[id]/propose      { start, zone }: propose another time (plans/69-home-page-in-order.md,
 *                                            decision 4). `start` is a day and time as she chose them
 *                                            ("2026-12-05T17:00"), read in her calendar's time zone; `zone` is the
 *                                            time zone her screen named beside the field. The request ends, the new
 *                                            time is kept for the person, and they are told
 *   POST /api/app/bookings/[id]/propose-times { zone, stretches: [{ start, end }] }: answer it with every time that
 *                                            works (plans/131-propose-all-free-times.md, part 3): her open hours,
 *                                            and the times she added, each read on the clock of `zone`. The request
 *                                            ends and the person is told which times they can choose from
 *   POST /api/app/bookings/[id]/invite       { zone, stretches: [{ start, end }] }: for a request that ended without a
 *                                            call and whose person she can invite (plans/155, part 3): the times he
 *                                            can choose from, as "propose-times" sends them. Nothing about the old
 *                                            request changes
 *   POST /api/app/bookings/[id]/propose-week the calendar she chooses that time on (plans/102-propose-on-a-calendar.md,
 *                                            part 2): what she is taken for, the first and last start, the length
 *                                            that was asked for, the requests that still wait. It changes nothing
 *   POST /api/app/bookings/[id]/note         { text, shown }: save her private note about the customer
 * Either of them, once the request was sent:
 *   POST /api/app/bookings/[id]/block        block the other person
 *
 * Who is asking comes from the sign-in, and which of the two they are from the request itself.
 * A request that does not exist, one that is somebody else's, one the host was never sent, and a
 * step that is the other person's are all the same "not found". While the request's two people
 * may no longer act, no card is asked for and the host's note is neither sent nor changed
 * (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6). What the app says happened in
 * Stripe's sheet is never believed, and nothing here holds or charges money. Every step but
 * "card", "note" and "propose-week" answers with the request's page as it stands afterwards.
 *
 * The customer's steps answer in the asker's language (plans/171, piece 2i): the request's own sentences, and what
 * booking refuses with as it arrives. So do the host's steps (part 3, pieces 3k, 3p and 3o): the request's page as
 * she reads it, what her answer, her proposal and her invitation are refused with, the sentence that says it was
 * sent, what a kept time's rules refuse a proposal with (the area "kept-time-refusals"), and what is said about her
 * note. A member's booking and "Block" stay English until part 4; the door's own sentences ("not found") follow
 * the asker.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/bookings/[id]/[step]">) {
  const { id, step } = await ctx.params;
  if (![...FOR_CUSTOMER, ...FOR_HOST, ...FOR_EITHER].includes(step)) {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found", undefined, undefined, anyone.language);
  }
  // Entering a card and accepting a request are for someone who may act. Finishing what is under way, taking a
  // request back, declining, the note and blocking are also for a paused person, as on the website. So is the step
  // "propose", as far as this door goes: a paused host is refused by the shared function, in the website's own sentence.
  // The calendar for a proposal is for someone who may make one: a paused host is not offered the form, and is not sent it.
  const asked = await appRequest(request, step === "card" || step === "accept" || step === "finish" || step === "propose-week" ? "active" : "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const now = new Date();
  const { language } = asked;
  // The request's words in the asker's language, for the customer's steps and the host's.
  const said = requestSaid(language);
  const own = said.request;
  // The one sentence made while gathering is the customer's too (a time that has become too close, at the card step).
  const inWords = { book: bookSaid(language), thisHost: own.thisHost };
  // What the host's steps say (the areas "host-requests" and "invite", and the words they share).
  const hers = hostRequestsSaid(language);
  const notFound = () => refuse("not_found", undefined, undefined, language);
  // The request as this person may see it: null for somebody else's, and for a host who was never sent it.
  const found = await gatherRequest(me.id, id, now, inWords);
  if (!found) return notFound();
  const { booking, role } = found;
  if ((FOR_CUSTOMER.includes(step) && role !== "customer") || (FOR_HOST.includes(step) && role !== "host")) return notFound();
  const switches = switchesForApps(asked.switches);
  const page = async (notice: string | null = null, options: { blockAgain?: boolean } = {}) => {
    const body = await bookingPageFor(me, id, switches, new Date(), notice, options, language);
    return body ? answer(body) : notFound();
  };

  if (step === "finish") {
    // Carrying on a member's first booking of a month takes the month's money: only where the apps may take a
    // monthly payment (the one rule, src/lib/app-door/rules.ts). The request's page offers the button by the same rule.
    if (booking.source !== "member") return notFound();
    if (!mayInApp(switches.memberships, "book_held")) return refuse("switched_off", undefined, undefined, language);
    try {
      // The booking's own key and terms, on the function the website's "Finish booking" calls.
      const result = await continueMemberBooking({ customer: me, bookingId: id, now });
      if (!result) return notFound();
      // What the press answered with is English as the booking keeps it: looked up, and said to the asker (plans/171, part 4, piece 4c).
      const member = memberBookSaidIn(language);
      return page(result.outcome === "booked" ? member.booked : result.message ? member.reason(result.message) : member.notMade);
    } catch (error) {
      if (error instanceof BookingError) return refuseWith("not_valid", error, language);
      console.error(`[membership] could not continue a member's booking for the app (${error instanceof Error ? error.message : "unknown error"})`);
      // What became of it cannot be told: said as the server not being reached, and the app reads the request again.
      return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
    }
  }

  if (step === "card" || step === "card-saved") {
    // A call asked for "now" (begun on the website) is not sent on from the app while "available now" is switched
    // off for the apps. Reading the request, and taking it back, stay possible.
    if (booking.stage === "card" && !mayEnterCard(booking, switches)) return refuse("switched_off", undefined, undefined, language);
    if (step === "card") {
      // No card is asked for on a request that can no longer be sent (the host's account was paused or closed a
      // moment ago, say). The step itself refuses too (`cardStepFor`); here it is said in the page's own sentence.
      if (await detailsWithheld(me, booking)) return refuse("not_valid", own.noLongerAvailable);
      // Nor for a time the host kept and is no longer keeping: the request can no longer become a call.
      if (booking.stage === "card" && booking.keptTimeId && (await keptTimeOver(booking.keptTimeId, now))) return refuse("not_valid", stageWords({ ...booking, keptOver: true }, "customer", said));
      // Nor for a time that has meanwhile become too close to ask for (plans/101-booking-on-short-notice.md, rule 9).
      if (booking.stage === "card") {
        const tooSoon = (await gatherRequest(me.id, id, now, inWords))?.cardClock?.tooSoon;
        if (tooSoon) return refuse("not_valid", tooSoon);
      }
      try {
        const card = await cardStepOf({ bookingId: id, customer: me, now });
        // Past its time the request is over, also before the helper has written that down. (Saying "the card is
        // saved" then ends it, and the request's page says why.)
        if (!card) return refuse("not_valid", booking.stage === "card" && !cardStepOpen(booking.createdAt, now) ? own.cardTooLate : said.refusals.cardNotNeeded);
        const body: AppCardStep = { clientSecret: card.clientSecret, publishableKey: stripePublishableKey(), merchant: APP_NAME };
        return answer(body);
      } catch (error) {
        if (!(error instanceof BookingError)) console.error("[bookings] could not make the card step for the app", error);
        return refuse("not_valid", own.cardNotLoaded);
      }
    }
    try {
      await finishCardStep({ bookingId: id, customerId: me.id, now, live: true });
    } catch (error) {
      if (!(error instanceof BookingError)) console.error("[bookings] could not finish the card step for the app", error);
      // What booking refuses with says its own sentence in the asker's language (from the day piece 2h names it).
      return error instanceof BookingError ? refuseWith("not_valid", error, language) : refuse("not_valid", words(language, "booking-refusals").cardCheckFailed);
    }
    return page();
  }

  if (step === "take-back" || step === "accept" || step === "decline") {
    // A call asked for right away is answered where such calls arrive.
    if (step !== "take-back" && booking.source === "now") return refuse("not_valid", hers.own.nowElsewhere);
    try {
      if (step === "take-back") await takeBack({ bookingId: id, customerId: me.id, now });
      else if (step === "accept") await accept({ bookingId: id, hostId: me.id, now, live: true });
      else {
        // { note }: her own words with the "no", if she added any (plans/155, part 4).
        const sent: unknown = await request.json().catch(() => null);
        const note = sent !== null && typeof sent === "object" ? (sent as { note?: unknown }).note : null;
        await decline({ bookingId: id, hostId: me.id, now, note: typeof note === "string" ? note : null });
      }
    } catch (error) {
      if (!(error instanceof BookingError)) console.error(`[bookings] the step "${step}" failed for the app`, error);
      // Each of the three is refused in the asker's language: "Cancel request" is the customer's step, accepting
      // and declining are the host's (the area "host-request-refusals").
      return error instanceof BookingError ? refuseWith("not_valid", error, language) : refuse("not_valid", said.refusals.wentWrong);
    }
    return page(step === "take-back" ? own.takenBack : step === "accept" ? null : hers.own.declined);
  }

  if (step === "propose-week") {
    // Her own calendar, for her eye: never for the customer of the request (the roles were told apart above).
    const week = await proposeWeekFor(me.id, booking, now, found.otherName ?? "them", language);
    // (What a kept time's rules say: the area "kept-time-refusals".)
    const refusals = words(language, "kept-time-refusals");
    return week ? answer(week) : refuse("not_valid", booking.source === "now" ? refusals.proposeNotNow : refusals.proposeNotWaiting);
  }

  if (step === "propose") {
    const sent: unknown = await request.json().catch(() => null);
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { start?: unknown; zone?: unknown };
    try {
      // Everything is decided where the website's form sends it: whether the request still waits, the time zone, the
      // time, her other calls and kept times, and that her account is not paused.
      await proposeAsTyped({ bookingId: id, hostId: me.id, start: typeof given.start === "string" ? given.start : "", zone: typeof given.zone === "string" ? given.zone : "", now });
    } catch (error) {
      if (!(error instanceof CalendarError)) console.error('[bookings] the step "propose" failed for the app', error);
      // (A kept time's own refusals are the area "kept-time-refusals"; `refuseWith` says each in her language.)
      return error instanceof CalendarError ? refuseWith("not_valid", error, language) : refuse("not_valid", hers.wentWrong);
    }
    return page(hers.own.proposed);
  }

  if (step === "propose-times" || step === "invite") {
    const sent: unknown = await request.json().catch(() => null);
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { zone?: unknown; stretches?: unknown; note?: unknown };
    const stretches = Array.isArray(given.stretches) ? given.stretches.map((one: unknown) => ({ start: String((one as { start?: unknown })?.start ?? ""), end: String((one as { end?: unknown })?.end ?? "") })) : [];
    try {
      // Decided where the website's form sends them: whether the request still waits (or, for an invitation, whether
      // its person can be invited), the time zone, each time, that something is left to choose, and that her account
      // is not paused.
      await (step === "invite" ? inviteAfterRequest : proposeTimes)({ bookingId: id, hostId: me.id, stretches, zone: typeof given.zone === "string" ? given.zone : "", now, note: typeof given.note === "string" ? given.note : null });
    } catch (error) {
      if (!(error instanceof CalendarError)) console.error(`[bookings] the step "${step}" failed for the app`, error);
      return error instanceof CalendarError ? refuseWith("not_valid", error, language) : refuse("not_valid", say(hers.own.proposeNotSent, { app: APP_NAME }, language));
    }
    return page(step === "invite" ? hers.invite.sent : words(language, "proposal").sent);
  }

  if (step === "note") {
    const sent: unknown = await request.json().catch(() => null);
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { text?: unknown; shown?: unknown };
    if (typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return refuse("not_valid");
    // The note that hangs on a request follows the request: while its details are withheld, this address neither
    // sends the note nor takes a change to it (plans/45-phone-apps/09a, decision 6). Nothing of it is lost.
    // (Two sentences side by side, each whole: what happened, and what became of what she typed.)
    if (await detailsWithheld(me, booking)) return refuse("not_valid", `${own.noLongerAvailable} ${hers.own.noteNotSaved}`);
    try {
      // Who may keep a note about whom, and that the note is still the one the screen was showing, is decided there.
      const stored = await saveHostNote({ hostId: me.id, customerId: booking.customerId, text: given.text, shown: given.shown, now });
      const body: AppNoteSaved = { text: stored, words: hers.saved };
      return answer(body);
    } catch (error) {
      // What saving a note is refused with is the words of her notes (the area "notes-refusals"), in the asker's language.
      if (error instanceof NoteError) return refuse("not_valid", `${refusalSaid(error, language)} ${hers.own.noteNotSaved}`);
      // Never the error itself: a database error carries the note that was typed. Only what kind of error it was.
      console.error(`[contacts] could not save a note from the app (${error instanceof Error ? error.name : "unknown error"})`);
      return refuse("not_valid", `${hers.wentWrongShort} ${hers.own.noteNotSaved}`);
    }
  }

  // Block: the other person of the request, once it was really sent (never from one that stopped at its card step).
  // (What the block did, and what it is refused with, in the asker's language: plans/171, part 4, piece 4g.)
  if (!mayBlockThrough(booking)) return notFound();
  const blockSaid = blockSaidIn(language);
  try {
    const did = await block({ blockerId: me.id, blockedId: role === "host" ? booking.customerId : booking.hostId, now });
    // When a call between the two could not be cancelled yet, the sentence says to try again: the button stays for that.
    return did.callsNotCancelled > 0 ? page(blockAfterSaid(blockSaid, did), { blockAgain: true }) : page(blockAfterSaid(blockSaid, did));
  } catch (error) {
    if (!(error instanceof BlockError)) console.error("[safety] could not block from the app", error);
    return error instanceof BlockError ? refuseWith("not_valid", error, language) : refuse("not_valid", blockSaid.shared.wrong, undefined, language);
  }
}
