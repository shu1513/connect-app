import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { callPageFor } from "@/lib/app-door/calls";
import { removeDatedNoteFor, writeDatedNoteFor } from "@/lib/app-door/dated-notes";
import { switchesForApps } from "@/lib/app-door/start";
import { refusalForApp } from "@/lib/app-door/more-time";
import { mayInApp } from "@/lib/app-door/rules";
import type { AppBlocked, AppEnded, AppInvitedAfterCall, AppMoreTimeAnswered, AppMoreTimeAsked, AppNoteSaved, AppPass, AppPayStep, AppRated } from "@/lib/app-door/types";
import { callSaid } from "@/lib/call-page/call-said";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { cancelledWords } from "@/lib/call-page/words";
import type { Language } from "@/lib/home/languages";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { answerExtensionOfCall, askForMoreTime, ExtendError, WayChanged } from "@/lib/extend/extend";
import { CALL_WORDS } from "@/lib/home/call-words";
import { isRefusal } from "@/lib/home/refusal";
import { readShown } from "@/lib/extend/rules";
import { callForParticipant } from "@/lib/payments/access";
import { cancelCallWith } from "@/lib/payments/cancel";
import { MoneyError, OutcomeUnknownError } from "@/lib/payments/operations";
import { startPaymentFor, syncPaymentFor, type StepRefused } from "@/lib/payments/steps";
import { inviteFor } from "@/lib/app-door/people";
import { CalendarError } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { hostSaidIn } from "@/lib/membership/host-said";
import { membershipRefusedFor } from "@/lib/membership/refused";
import { MembershipError } from "@/lib/membership/rules";
import { saveCallNote } from "@/lib/people/call-notes";
import { NoteError, saveHostNote } from "@/lib/people/contacts";
import { rateCall, RatingError } from "@/lib/ratings/ratings";
import { blockAfterSaid } from "@/lib/safety/block-words";
import { block } from "@/lib/safety/blocks";
import { endCallNow } from "@/lib/safety/calls";
import { faceCheckPage } from "@/lib/safety/face-words";
import { blockSaidIn } from "@/lib/safety/said";
import { enterCall } from "@/lib/video/enter";
import { APP_NAME } from "@/lib/home/app-name";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * "It cannot be told just now what became of this step": said as the server not being reached (no answer of the
 * door's at all), never as a refusal. The app then reads the call's page again, which shows where things stand.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/** A refusal of one of the shared pay steps, as the door says it: "not found" stays "not found", a refusal carries its sentence. */
function refusalOf(step: StepRefused, language: Language): Response {
  // Stripe could not be asked: nothing was decided, so nothing is refused.
  if (step.refused.status === 502) return notKnown();
  // "Only the customer can pay" is the other person's step: for the one asking there is no such thing here.
  // (The step's own sentence is said in the asker's language already: it was handed the words.)
  return step.refused.status === 404 || step.refused.status === 403 ? refuse("not_found", undefined, undefined, language) : refuse("not_valid", step.refused.message, undefined, language);
}

/**
 * What a person does on a call's page before the call, from the phone app
 * (plans/45-phone-apps/08-the-calls-page.md), on the very functions the website uses:
 *
 *   POST /api/app/calls/[id]/pay         the customer's confirm-and-pay: what Stripe's sheet needs to place the
 *                                        hold, or, when the money is held already, the page as it stands
 *   POST /api/app/calls/[id]/pay-check   the server asks Stripe where the hold stands, and answers with the page
 *   POST /api/app/calls/[id]/cancel      { shown: "free" | "late_charge" }: cancel the call. What the person was
 *                                        shown goes with it: if cancelling has turned from free to charged
 *                                        meanwhile, nothing is cancelled
 *
 * And of the call itself (plans/45-phone-apps/09-the-call.md):
 *
 *   POST /api/app/calls/[id]/enter           the entry pass to the call's room, by the one join check the website
 *                                            uses: only for a person of this call, only while the room is open and,
 *                                            for a paid call, the money is held
 *   POST /api/app/calls/[id]/end-now         "End call now": the call is ended for both, at once
 *   POST /api/app/calls/[id]/block           "Block", from the screen after "End call now": blocks the other
 *                                            person of this call. Only the call is named; who that person is, is
 *                                            worked out here
 *
 * And during the call (plans/45-phone-apps/09b-during-the-call.md, decision 4), on the functions the website's
 * call screen uses (src/lib/extend/extend.ts):
 *
 *   POST /api/app/calls/[id]/more-time         { minutes, shown }: the customer asks for more time. `shown` is
 *                                              what the app was given with the choice, handed back as it was.
 *                                              The server tries the saved card itself: there is no card sheet
 *   POST /api/app/calls/[id]/more-time-answer  { extensionId, accept }: the host accepts or declines
 *
 * And after the call (plans/45-phone-apps/10-after-a-call.md, decision 3), on the functions the website's
 * results page uses:
 *
 *   POST /api/app/calls/[id]/rate    { stars }: one person rates the other, once and for good
 *   POST /api/app/calls/[id]/invite  the host invites the call's customer to her membership, right after the
 *                                    call (plans/124-invite-after-a-call.md). Only the call is named
 *   POST /api/app/calls/[id]/note    { text, shown }: the host saves her private note about the customer
 *   POST /api/app/calls/[id]/dated-note         { day, text }: the host writes a note with a date about the customer
 *   POST /api/app/calls/[id]/dated-note-remove  { id }: she removes one of her dated notes about the customer
 *                                               (plans/69-home-page-in-order.md, part 6)
 *
 * (Following, "don't follow" and the email about "available now" are the host's own addresses,
 * /api/app/hosts/[handle]/…; reporting is /api/app/report.)
 *
 * Who is asking comes from the sign-in. A call that does not exist, one that is somebody else's, and a
 * step that is the other person's are the same "not found". What the app says happened in Stripe's
 * sheet is never believed, and nothing here takes money: a hold is a hold.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/calls/[id]/[step]">) {
  const { id, step } = await ctx.params;
  if (step !== "pay" && step !== "pay-check" && step !== "cancel" && step !== "enter" && step !== "end-now" && step !== "block" && step !== "more-time" && step !== "more-time-answer" && step !== "rate" && step !== "invite" && step !== "note" && step !== "call-note" && step !== "dated-note" && step !== "dated-note-remove") {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found");
  }
  // Placing a hold is for someone who may act. Finding out where a hold stands, and cancelling, are also for a
  // paused person, as on the website.
  // Entering a call is for someone who may act too. Ending a call one is in, reporting and blocking are for everyone.
  // "End call now" is answered for any copy of the app, also one that has become too old meanwhile.
  // So is "Block" from the screen after it: someone who could end a call must be able to block the other person.
  // Asking for more time starts something, so it is for someone who may act. Answering such a request is for the
  // host as on the website: a host paused a moment ago can still decline (accepting is refused by the shared code).
  // Rating a call and keeping a note, also one with a date, are also for a paused person, as on the website's results page.
  // "End call now" and "Block" are also for someone who still has terms to accept: a new version can take effect in
  // the middle of a call, and nobody is left unable to end a call, or to block after it, over that. The door does
  // that for every safety address (plans/91).
  const asked = await appRequest(request, step === "pay" || step === "enter" || step === "more-time" ? "active" : "member", { safety: step === "end-now" || step === "block" });
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  // The call's page, and what its own steps (pay, pay-check, cancel) say, in the asker's language (plans/171, piece 2k).
  const said = callSaid(asked.language);
  const page = async (notice: string | null = null) => {
    const body = await callPageFor(me, id, new Date(), notice, asked.language);
    return body ? answer(body) : refuse("not_found", undefined, undefined, asked.language);
  };

  if (step === "enter") {
    // (A paused person was turned away at the door, in the door's own sentence. The join check looks once more,
    // holding the person's own line: an account paused or closed in this very moment gets no pass either.)
    const pass = await enterCall({ id: me.id, name: me.name, paused: false }, id);
    if ("refused" in pass) {
      // What the join check refuses with is said in the asker's language (plans/171, piece 2l): the door's own
      // sentence for its own codes, and the join check's sentence by its name (the area "room-refusals").
      const { why, refusal } = pass.refused;
      if (why === "not_found") return refuse("not_found", undefined, undefined, asked.language);
      if (why === "paused") return refuse("paused", undefined, undefined, asked.language);
      if (why === "signed_out") return refuse("not_signed_in", undefined, undefined, asked.language);
      if (why === "switched_off") return refuseWith("switched_off", refusal, asked.language);
      // A face check is asked first (plans/62-stand-in-hosts.md, part 4, decision 35): the sentence, and the page of
      // the website where it is done, which the app opens in the phone's browser. A copy of the app from before
      // this shows the sentence alone.
      // (The sentence is the area "face-check-refusals", said in the asker's language.)
      if (why === "face_check") return refuseWith("not_valid", refusal, asked.language, faceCheckPage(id.toLowerCase()));
      // The video service could not be asked: nothing was decided, so nothing is refused.
      if (why === "failed") return notKnown();
      return refuseWith("not_valid", refusal, asked.language);
    }
    // The app hands its camera and microphone only to a video service at "wss://host" or "wss://host:port", with
    // nothing after it (mobile/src/lib/room-rules.ts, isPass). A LIVEKIT_URL of another shape would be answered
    // here as a success that every phone then refuses: said plainly in the server's log instead, and answered as
    // "it cannot be told".
    if (!/^wss?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?\/?$/.test(pass.serverUrl)) {
      console.error('[calls] LIVEKIT_URL is not an address the phone apps accept: it must be "wss://host" or "wss://host:port", with no path or query after it. Nobody can enter a call from the app until it is.');
      return notKnown();
    }
    const body: AppPass = { token: pass.token, serverUrl: pass.serverUrl, endsAt: pass.endsAt, serverNow: pass.serverNow, otherCame: pass.otherCame };
    return answer(body);
  }

  if (step === "more-time" || step === "more-time-answer") {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    // More time's two steps say what they refuse with in the asker's language (plans/171, piece 2m).
    const notFound = () => refuse("not_found", undefined, undefined, asked.language);
    if (!uuid.test(id)) return notFound();
    const sent = ((await request.json().catch(() => null)) ?? {}) as { minutes?: unknown; shown?: unknown; extensionId?: unknown; accept?: unknown };
    if (step === "more-time") {
      const shown = readShown(sent.shown);
      // Time from a membership's month is a use of the membership. With memberships off for the apps it is not
      // offered in the app, and refused here, so that no copy of the app can reach it (decision 6).
      const membershipsOff = switchesForApps(asked.switches).memberships === "off";
      if (shown?.paidFrom === "membership" && membershipsOff) return refuse("switched_off", undefined, undefined, asked.language);
      try {
        // Only the call's customer can ask; for anyone else there is no such call. The refusal for a bank dispute
        // comes in the sentence written for the apps (`fromApp`).
        const made = await askForMoreTime({ callId: id, customerId: me.id, minutes: typeof sent.minutes === "number" ? sent.minutes : Number.NaN, shown, fromApp: true });
        const body: AppMoreTimeAsked = { state: made.state };
        return answer(body);
      } catch (error) {
        // "It can now be paid from your membership": not said, and not offered, while memberships are off for the apps.
        if (error instanceof WayChanged && error.way.paidFrom === "membership" && membershipsOff) return refuse("switched_off", undefined, undefined, asked.language);
        // Nothing was asked and nothing is held, in the server's own sentence: the way or the price changed, the bank
        // said no, it is too late, a bank dispute. The app shows it and reads where the call stands again.
        // (With memberships off for the apps, never in a sentence that names a membership: decided by which refusal
        // it is, never by its words, so that no translation gets past it.)
        if (error instanceof ExtendError) return isRefusal(error, CALL_WORDS.notFound) ? notFound() : refuse("not_valid", refusalForApp(error, membershipsOff, asked.language), undefined, asked.language);
        console.error(`[more time] asking failed for call ${id}, from the app`, error);
        return notKnown();
      }
    }
    const extensionId = typeof sent.extensionId === "string" ? sent.extensionId : "";
    if (!uuid.test(extensionId) || typeof sent.accept !== "boolean") return notFound();
    try {
      // The request must be this call's, and only the call's host can answer; for anyone else there is no such request.
      const body: AppMoreTimeAnswered = { answer: await answerExtensionOfCall({ callId: id, extensionId, hostId: me.id, accept: sent.accept }) };
      return answer(body);
    } catch (error) {
      if (error instanceof ExtendError) return isRefusal(error, BOOKING_REFUSALS.requestNotFound) ? notFound() : refuseWith("not_valid", error, asked.language);
      console.error(`[more time] answering failed for request ${extensionId}, from the app`, error);
      return notKnown();
    }
  }

  if (step === "rate") {
    const sent: unknown = await request.json().catch(() => null);
    const stars = sent !== null && typeof sent === "object" ? (sent as { stars?: unknown }).stars : undefined;
    try {
      // Who is rated, and in which role, comes from the call; whether it can be rated (still), from its record. One
      // rating per person per call: the first one stands.
      await rateCall({ callId: id, raterId: me.id, stars: typeof stars === "number" ? stars : Number.NaN, now: new Date() });
      // What the app says after it, and what a rating is refused with, are in the asker's language (plans/171, piece 2n).
      const body: AppRated = { notice: words(asked.language, "after-call").rateSaved };
      return answer(body);
    } catch (error) {
      // Not taken, in the rule's own sentence ("Choose 1 to 5 stars.", not yet, too late, rated already).
      if (error instanceof RatingError) return isRefusal(error, ENDED_REFUSALS.callNotFound) ? refuse("not_found", undefined, undefined, asked.language) : refuseWith("not_valid", error, asked.language);
      console.error("[ratings] could not save a rating for the app", error);
      return refuse("not_valid", words(asked.language, "after-call").rateNotSaved, undefined, asked.language);
    }
  }

  if (step === "invite") {
    // The apps' switch as the founder's own memberships switch leaves it, before anyone is looked up (as for the list of people).
    if (!mayInApp(switchesForApps(asked.switches).memberships, "host_sell")) return refuse("switched_off", undefined, undefined, asked.language);
    const access = await callForParticipant(id, me.id);
    // Only the call's host invites its customer; for anyone else there is no such step.
    if (!access || access.role !== "host") return refuse("not_found", undefined, undefined, asked.language);
    // Inviting starts something: not for a paused host, as on the website and in the list of people.
    if (me.paused) return refuse("paused", undefined, undefined, asked.language);
    try {
      // Whether this person may be invited (a call the two were in, room in her hours, no block) is decided there.
      // With { hours } from the screen "Invite Sam": her hours are saved first (plans/163).
      await inviteFor(me, switchesForApps(asked.switches).memberships, access.call.customerId, await request.json().catch(() => null), new Date());
      // (Said in the asker's language: plans/171, part 4, piece 4d.)
      const body: AppInvitedAfterCall = { notice: hostSaidIn(asked.language).invited };
      return answer(body);
    } catch (error) {
      // What her hours are refused with (the screen "Invite Sam" saves them first) knows its sentence, and is said in the asker's language.
      if (error instanceof CalendarError) return refuseWith("not_valid", refusedFor(error, asked.language), asked.language);
      // What a membership's own rules refuse an invitation with knows its sentence too: said in the asker's language, with a length of time in it written their way.
      if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, asked.language), asked.language);
      console.error("[membership] could not invite after a call, for the app", error);
      return refuse("not_valid", hostSaidIn(asked.language).wrong, undefined, asked.language);
    }
  }

  if (step === "note") {
    const access = await callForParticipant(id, me.id);
    // Only the call's host keeps a note about its customer; for anyone else there is no such step.
    if (!access || access.role !== "host") return refuse("not_found");
    const sent: unknown = await request.json().catch(() => null);
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { text?: unknown; shown?: unknown };
    if (typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return refuse("not_valid");
    try {
      // Whether she may keep a note about this person, and that the note is still the one the screen was showing, is decided there.
      const stored = await saveHostNote({ hostId: me.id, customerId: access.call.customerId, text: given.text, shown: given.shown, now: new Date() });
      // "Saved." is the word of "Notify me" (the area "notify"): a sentence stands once.
      const body: AppNoteSaved = { text: stored, words: words(asked.language, "notify").nowSaved };
      return answer(body);
    } catch (error) {
      // The refusal's own sentence, in the asker's language (the area "notes-refusals", plans/171, piece 3t).
      // After it, what became of what she typed: "Nothing was saved. What you typed is still in the box." (the area "host-requests", which wrote it first).
      if (error instanceof NoteError) return refuse("not_valid", `${refusalSaid(error, asked.language)} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
      // Never the error itself: a database error carries the note that was typed. Only what kind of error it was.
      console.error(`[contacts] could not save a note from the app (${error instanceof Error ? error.name : "unknown error"})`);
      return refuse("not_valid", `${words(asked.language, "sign-in").wentWrong} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
    }
  }

  // This call's own note (plans/164, rule 11). Who may keep one, and for which call, is decided where the website's
  // page saves it: she hosted the call, both were in it, and it has ended.
  if (step === "call-note") {
    const sent: unknown = await request.json().catch(() => null);
    const given = (sent !== null && typeof sent === "object" ? sent : {}) as { text?: unknown; shown?: unknown };
    if (typeof given.text !== "string" || (given.shown !== null && typeof given.shown !== "string")) return refuse("not_valid");
    try {
      const stored = await saveCallNote({ hostId: me.id, callId: id, text: given.text, shown: given.shown, now: new Date() });
      const body: AppNoteSaved = { text: stored, words: words(asked.language, "notify").nowSaved };
      return answer(body);
    } catch (error) {
      // (As for her lasting note above: the refusal in the asker's language, and the sentence of "Requests for calls" after it.)
      if (error instanceof NoteError) return refuse("not_valid", `${refusalSaid(error, asked.language)} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
      // Never the error itself: a database error carries the note that was typed. Only what kind of error it was.
      console.error(`[contacts] could not save a call's note from the app (${error instanceof Error ? error.name : "unknown error"})`);
      return refuse("not_valid", `${words(asked.language, "sign-in").wentWrong} ${words(asked.language, "host-requests").noteNotSaved}`, undefined, asked.language);
    }
  }

  if (step === "dated-note" || step === "dated-note-remove") {
    const access = await callForParticipant(id, me.id);
    // Only the call's host keeps notes about its customer; for anyone else there is no such step.
    if (!access || access.role !== "host") return refuse("not_found");
    const sent: unknown = await request.json().catch(() => null);
    const { customerId } = access.call;
    // Whether she may keep a note about this person, the day and the limits are decided in the functions the website's form calls.
    // (Both answer in the asker's language: plans/171, piece 3s.)
    return step === "dated-note" ? writeDatedNoteFor(me.id, customerId, sent, asked.language) : removeDatedNoteFor(me.id, sent, (about) => about === customerId, asked.language);
  }

  if (step === "end-now") {
    const access = await callForParticipant(id, me.id);
    if (!access) return refuse("not_found", undefined, undefined, asked.language);
    try {
      const outcome = await endCallNow({ call: access.call, by: me.id, now: new Date() });
      // A call that has not opened yet cannot be ended this way (it can be cancelled). One that is already over
      // needs no ending: the person goes on to the three choices as usual.
      if (outcome.state === "not_open_yet") return refuse("not_valid", words(asked.language, "ended-refusals").notStarted, undefined, asked.language);
      // The other person has never been in the room: nothing was ended, and the room stays open for them
      // (src/lib/safety/calls.ts). The app is back at "Join call", as after "Step out".
      if (outcome.state === "alone") return answer({ ended: false } satisfies AppEnded);
      // A call that was over already, with its room not confirmed closed: nothing was pressed and nothing is known.
      // The app says so and offers to try again, and trying again asks the video service again.
      if (outcome.state === "over" && !outcome.closed) return notKnown();
      // The press is saved: nobody gets a new entry pass, and the three choices are reachable at once, whatever the
      // video service says. `closed` tells the app whether the room is confirmed closed; until it is, the screen
      // after the press says "it is being closed for both of you", and the helper keeps closing it.
      const body: AppEnded = { ended: true, closed: outcome.closed };
      return answer(body);
    } catch (error) {
      // Whether it was ended for both cannot be told: the app says so and offers to try again.
      console.error("[safety] could not end a call for the app", error);
      return notKnown();
    }
  }

  if (step === "block") {
    const access = await callForParticipant(id, me.id);
    if (!access) return refuse("not_found", undefined, undefined, asked.language);
    const otherId = access.role === "host" ? access.call.customerId : access.call.hostId;
    try {
      // What the block did, in the asker's language (plans/171, part 4, piece 4g).
      const body: AppBlocked = { notice: blockAfterSaid(blockSaidIn(asked.language), await block({ blockerId: me.id, blockedId: otherId, now: new Date() })) };
      return answer(body);
    } catch (error) {
      // Blocking saves the block first and cleans up afterwards: whether it stands cannot be told from here.
      console.error("[safety] could not block for the app", error);
      return notKnown();
    }
  }

  if (step === "pay") {
    const started = await startPaymentFor(me, id, new Date(), said);
    if ("refused" in started) return refusalOf(started, asked.language);
    if ("alreadyHeld" in started) return page();
    // With `approve`, the saved card only needs its bank's approval: the app offers that first (plans/65-approve-with-the-saved-card.md).
    const body: AppPayStep = { clientSecret: started.clientSecret, publishableKey: started.publishableKey, merchant: APP_NAME, ...(started.approve ? { approve: started.approve } : {}) };
    return answer(body);
  }

  if (step === "pay-check") {
    const checked = await syncPaymentFor(me.id, id, new Date(), said);
    // A free call has no payment to ask about: its page is simply read.
    if ("refused" in checked && checked.refused.status !== 404) return refusalOf(checked, asked.language);
    return page();
  }

  const sent: unknown = await request.json().catch(() => null);
  const shown = (sent !== null && typeof sent === "object" ? (sent as { shown?: unknown }).shown : undefined) as unknown;
  // What cancelling was said to mean always comes with the press.
  if (shown !== "free" && shown !== "late_charge") return refuse("not_valid", undefined, undefined, asked.language);
  const access = await callForParticipant(id, me.id);
  if (!access) return refuse("not_found", undefined, undefined, asked.language);
  try {
    const done = await cancelCallWith({ call: access.call, payment: access.payment, by: access.role, now: new Date(), shown });
    return page(cancelledWords(said, { member: access.payment?.kind === "member_call", ...done }));
  } catch (error) {
    // One of the money rules said no, in its own sentence (the area "call-refusals"): nothing was cancelled.
    if (error instanceof MoneyError) return refuseWith("not_valid", error, asked.language);
    // Anything else (Stripe's answer not known yet, the database, the unforeseen): whether the call was cancelled
    // cannot be told from here, so it is not said that it was not.
    if (!(error instanceof OutcomeUnknownError)) console.error("[payments] could not cancel a call for the app", error);
    return notKnown();
  }
}
