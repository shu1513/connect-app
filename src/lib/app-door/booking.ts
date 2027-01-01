/**
 * Asking a host for a call at a time, and the request's own page, for the phone app
 * (plans/45-phone-apps/06-asking-for-a-call.md): what the website's pages show, from the very
 * same gathering (src/lib/booking/book-page.ts, request-page.ts) and with the very same
 * sentences (book-words.ts, request-words.ts).
 *
 * The answers are built field by field. No account id travels, and no price is worked out in the
 * app: it shows the words it is given, and hands back the two numbers it was shown as they are.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { gatherBookPage } from "@/lib/booking/book-page";
import { proposalForRequest } from "./proposals";
import { detailsWithheld } from "@/lib/booking/details-withheld";
import { bookSaid } from "@/lib/booking/book-said";
import { bookPoints, cardTermsMore, cardTermsWords, cardWords, confirmIdWordsSaid, keptOwnTakenSaid, pointsInView, priceSaid, tooSoonKeptSaid, tooSoonSaid, whatIsAskedFor } from "@/lib/booking/book-words";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { notesWithSaid } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { MAX_SAVED_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { nowSaid } from "@/lib/booking/now-said";
import { NOW_WORDS, askingSaid, nowWaitWords } from "@/lib/booking/now-words";
import { gatherRequest, type RequestPage } from "@/lib/booking/request-page";
import { messageToSaid } from "@/lib/home/home-host-words";
import { requestSaid } from "@/lib/booking/request-said";
import { endedWords, REQUEST_WORDS, requestPrice, requestTitle, stageWords } from "@/lib/booking/request-words";
import { cancelQuestion } from "@/lib/home/request-words";
import { momentInSentence } from "@/lib/moment-written";
import { words } from "@/words/areas";
import { idBoxFor, idRuleSaid } from "./identity";
import { CARD_CONSENT_VERSION, cardStepOpen, LIMITS, newRequestKey } from "@/lib/booking/rules";
import { hostRequestsSaid } from "@/lib/booking/host-requests-said";
import { hostForMemberByHandle } from "@/lib/membership/access";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { NOTE_MAX, openAndUnblocked } from "@/lib/people/contacts";
import { callStillToCome } from "@/lib/safety/block-check";
import { blockFactsBetween } from "@/lib/safety/block-facts";
import { blockLabelSaid, blockWhatSaid, byName } from "@/lib/safety/block-words";
import { reportPersonSaid } from "@/lib/safety/report-words";
import { blockSaidIn, reportSaidIn } from "@/lib/safety/said";
import { conversationsOn } from "@/lib/safety/switches";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { hostHeading, type Rough } from "@/lib/profiles/host-page-words";
import { publicProfile, sellerLine } from "@/lib/profiles/profiles";
import { namedInside } from "./people";
import { acceptNeeds, answerFor, calendarZoneOf, setupFor } from "./requests";
import { mayInApp } from "./rules";
import { partOfferLine } from "@/lib/membership/part-words";
import type { AppBooking, AppBookSummary, AppSwitches } from "./types";
import { requestsWithTimeTaken } from "@/lib/booking/bookings";

/** How often the app asks again about a request that waits for the host's answer, or for a month's payment. */
const WAITING_REFRESH_SECONDS = 20;
/** How often it asks again while a request stands at its card step: so that a page left open says so when the time is up. */
const CARD_REFRESH_SECONDS = 30;
/** How often it asks again while a call asked for "now" waits for its answer (the website's waiting page asks as often). */
const NOW_WAITING_REFRESH_SECONDS = 2;

/**
 * Her page as this person may open it in the app to ask her for a call: open to everyone, or hidden from the public
 * and he is her member or a person she has invited (the website's rule: profiles/host-page.ts, `hostProfileFor`).
 * With memberships switched off for the apps nobody is a member here, and a hidden page opens for nobody.
 */
export async function hostToAsk(person: { id: string }, handle: string, memberships: AppSwitches["memberships"]) {
  return (await publicProfile(handle)) ?? (memberships === "off" ? null : await hostForMemberByHandle(person.id, handle));
}

/**
 * What a customer reads before asking this host for this time, or null when there is no such page
 * for anyone to open. The same four outcomes as the website's page, by the same function.
 *
 * `language`: the asker's (plans/171, piece 2g). The box's own sentences and the card terms are said in it; what
 * other parts of the plan own is named where it stands, and is English until they move.
 */
export async function bookSummaryFor(person: { id: string }, handle: string, asked: { start: string | null; length: string | null; /** The id of a time the host keeps for this person: the start and the length are then the kept time's own. */ kept?: string | null; /** A proposal of other times the start was chosen out of (plans/131): the length is then the proposal's own. */ proposal?: string | null; /** "1": her shortest call with the member's time left and the rest by card (plans/169); the length is then that call's own. */ part?: string | null }, now: Date, language: Language = ENGLISH, /** The rough figure for this reader (plans/182, part 13). */ rough?: Rough, /** The apps' own switch for memberships: with it off nobody is a member here, so a page hidden from the public opens for nobody (as on the app's host page, host-page.ts). */ memberships: AppSwitches["memberships"] = "off"): Promise<AppBookSummary | null> {
  const profile = await hostToAsk(person, handle, memberships);
  if (!profile) return null;
  const said = bookSaid(language);
  const { book } = said;
  const cards = cardWords(said);
  const page = await gatherBookPage(person, profile, typeof asked.kept === "string" ? { start: asked.start, length: asked.length, kept: asked.kept } : typeof asked.proposal === "string" ? { start: asked.start, length: undefined, proposal: asked.proposal } : typeof asked.part === "string" ? { start: asked.start, length: undefined, part: asked.part } : { start: asked.start, length: asked.length }, now);
  const name = profile.displayName;
  // Only too close (plans/101-booking-on-short-notice.md, rule 9): the whole reason travels as the title of the
  // answer every app knows for a time that is gone, so an app installed before this change says it too.
  if (page.kind === "too_soon") return { kind: "gone", title: page.kept ? tooSoonKeptSaid(said) : tooSoonSaid(said, name, page.noticeMinutes), button: book.chooseAnother };
  if (page.kind === "gone") return { kind: "gone", title: book.gone, button: book.chooseAnother };
  if (page.kind === "own") return { kind: "own", title: book.ownTitle, words: book.own };
  // (`id`: the box an app since plans/200 draws. The rest is for a copy from before, which opens its ID screen.)
  if (page.kind === "confirm_id")
    return { kind: "confirm_id", title: book.confirmId.title, words: confirmIdWordsSaid(said, page.reason, name), small: say(book.confirmId.small, { host: name }, language), button: book.confirmId.button, id: await idBoxFor(person, page.stand, page.reason === "host" ? idRuleSaid(name, language) : null, language) };
  const { offer } = page;
  // A time she keeps for this person (plans/56): the sentences say what really happens, as on the website's page.
  // So do they for a time out of a proposal (plans/131): choosing it books the call at once, as a kept time does.
  const proposed = page.proposalId !== null;
  const forKept = page.keptTimeId !== null || proposed;
  // The person is taken at that time by something of their own: said plainly, with nothing to send.
  // (A time out of a proposal was not "kept" for the person: its screen is headed like any call with her.)
  const title = say(forKept && !proposed ? book.keptTitle : book.title, { host: name }, language);
  if (page.ownTaken) return { kind: "taken", title, words: keptOwnTakenSaid(said), button: book.keptOwnTakenLink };
  // The one button, as on the website (plans/122): pressing it under the card's words is the yes.
  // ("Choose this time" is the words of "Propose another time": the area "proposal", piece 3p.)
  const button = proposed ? words(language, "proposal").chooseSend : forKept ? book.keptSend : book.send;
  // The two sentences beside the tick box of an app from before plans/121, and the rest of that wording.
  const beside = page.paid ? cardTermsWords(page.totalCents, forKept, said, offer.currency) : null;
  const more = page.paid ? cardTermsMore(page.totalCents, forKept, null, said, offer.currency) : null;
  // The person's cards that can be used, the one a new call uses on top (plans/121-saved-cards.md), each named in
  // the asker's language (plans/171, piece 2h).
  const usable = page.paid ? (await savedCardsOf(person.id, now, language)).filter((card) => !card.expired) : [];
  return {
    kind: "ok",
    kept: page.keptTimeId,
    ...(proposed ? { proposal: page.proposalId } : {}),
    // (A page hidden from the public, opened by her member, shows none of her accounts.)
    heading: hostHeading(name, "socials" in profile ? profile.socials[0] : null),
    title,
    startsAt: page.startsAt.toISOString(),
    minutes: page.minutes,
    // (The moment in her own time zone is written in the language of its sentence, as an email writes one:
    // plans/171, part 5. Only an app from before 14 December 2026 shows the line.)
    hostTime: say(book.hostTime, { host: name, when: momentInSentence({ timeZone: page.hostZone }, page.startsAt, book.hostTime, BOOKING_WORDS.hostTime, language) }, language),
    // With member time and the rest by card (plans/169): the line says both parts, and they go back with the request.
    ...(page.part ? { part: { memberMinutes: page.part.memberMinutes, cardCents: page.part.cardCents } } : {}),
    // (With member time: a sentence of the area "member-time", plans/171, part 4, piece 4c.)
    price: page.part ? partOfferLine({ ...page.part, currency: offer.currency }, memberTimeSaid(language)) : priceSaid(said, page.totalCents, page.minutes, offer.currency, rough?.(page.totalCents, offer.currency)),
    what: whatIsAskedFor(page.paid, offer.freeCancelMinutes, page.cancelPassed, said),
    pointsTitle: forKept ? book.keptPointsTitle : say(book.pointsTitle, { host: name }, language),
    seller: await sellerLine(profile.userId, name, said),
    points: bookPoints({ hostName: name, totalCents: page.totalCents, freeCancelMinutes: offer.freeCancelMinutes, answerBy: page.answerBy, payBy: page.payBy, cancelPassed: page.cancelPassed, hostToo: page.hostToo, kept: forKept, proposed, currency: offer.currency }, said),
    // Every point travels, as before; this says which of them are in view from the start (plans/75-easier-to-use.md,
    // choice V). An app that does not know it shows them all.
    inView: pointsInView({ totalCents: page.totalCents, hostToo: page.hostToo, kept: forKept, proposed, freeCancelMinutes: offer.freeCancelMinutes, cancelPassed: page.cancelPassed, askedBefore: page.askedBefore }),
    note: { label: say(book.note, { host: name }, language), max: LIMITS.noteMax },
    // The whole wording in one piece, for an app built before the fold: there nothing of what the tick stands for is out of sight.
    // (The two parts with one space between them, in every language: the app shows the fold only when the whole is exactly that, `cardFold` in mobile/src/lib/book-rules.ts.)
    cardTerms: beside !== null && more !== null ? `${beside} ${more}` : null,
    // The same wording as the website shows it since 14 December 2026: two sentences beside the box, the rest folded under "Card terms".
    cardTermsFold: beside !== null && more !== null ? { beside, title: book.cardTermsTitle, more } : null,
    // Which wording the box stands beside. It goes back with the request: a tick for other words is not taken.
    cardTermsVersion: page.paid ? CARD_CONSENT_VERSION : null,
    card: page.paid
      ? {
          title: cards.title,
          publishableKey: stripePublishableKey(),
          saved: usable.map((card) => ({ id: card.id, label: card.label, terms: cardTermsMore(page.totalCents, forKept, { button, card: { label: card.label } }, said, offer.currency) })),
          full: usable.length >= MAX_SAVED_CARDS ? cards.full : null,
          change: cards.change,
          useNew: cards.useNew,
          savedLine: cards.savedLine,
          termsTitle: book.cardTermsTitle,
          termsNew: cardTermsMore(page.totalCents, forKept, { button, card: "new" }, said, offer.currency),
          // (The request's own words, plans/171, piece 2i.)
          notSaved: words(language, "request").cardNotSaved,
        }
      : null,
    // (Not for a time out of a proposal: it was said at the first request. The founder, 15 December 2026.)
    idLine: page.idConfirmed && !proposed ? say(book.idLine, { host: name }, language) : null,
    confirmed: page.idConfirmed ? words(language, "id-check").confirmed : null,
    button,
    // Made here, as the website's page makes it when it is shown: sent twice with it, a request counts once.
    // (A key for the app carries the moment it was made, and makes a request for half a day and no longer.)
    requestKey: newRequestKey(now),
    seen: { price: offer.pricePer15Cents, freeCancel: offer.freeCancelMinutes, currency: offer.currency },
  };
}

/**
 * Whether one of a request's two people may block the other through it: only once it was really sent
 * (or became a call). A request that stopped at its card step never reached the host, also after it has
 * ended: neither of the two has anything of the other's through it.
 */
export function mayBlockThrough(booking: { stage: string; source: string; requestedAt: Date | null; callId: string | null }): boolean {
  if (booking.stage === "card") return false;
  // A member's booking is not sent to anyone: it counts only once it has become a call (one whose month's payment
  // did not go through never reached the host either).
  if (booking.source === "member") return booking.callId !== null;
  return booking.requestedAt !== null || booking.callId !== null;
}

/** Whether the card of this request may be entered from the app, as the founder's switches stand. */
export function mayEnterCard(booking: { source: string }, switches: AppSwitches): boolean {
  return booking.source !== "now" || switches.availableNow;
}

// Whether a request's details are withheld from the one reading it: the rule is in src/lib/booking/details-withheld.ts,
// which the website asks too (plans/143). Handed on from here for the apps' door.
export { detailsWithheld };

/** The host's part of a request whose details are withheld: nothing about the person who asked, not even the name. */
const NOBODY: NonNullable<AppBooking["host"]> = { customerName: "", photoId: null, known: false, rating: null, ratingWords: null, idConfirmed: false, words: null, note: null, answer: null };

/**
 * What the host of a request may know about the person asking, her own note, and how she answers
 * (plans/45-phone-apps/07-a-hosts-requests.md, decision 1). **The rule of the list of waiting
 * requests holds here at every stage:** about a customer whose account is closed, or across a
 * block in either direction, nothing but the name is said: no rating, no "ID confirmed", no
 * photo, and not what they wrote when asking. The same for a founder's test call.
 *
 * What she is told about the person, her note and her answer are the words of "Requests for calls", in the asker's
 * language (plans/171, part 3, piece 3o).
 */
async function hostPart(found: RequestPage, paused: boolean, language: Language): Promise<NonNullable<AppBooking["host"]>> {
  const { booking } = found;
  const said = hostRequestsSaid(language);
  const name = found.otherName ?? "";
  const known = !found.testCall && (await openAndUnblocked(booking.hostId, [booking.customerId])).has(booking.customerId);
  const rating = known && found.customerRating ? { average: found.customerRating.average, count: found.customerRating.count } : null;
  return {
    customerName: name,
    photoId: known ? found.customerPhotoId : null,
    // A request to call right now: the words without a link (see `AppShownAccount`).
    accounts: !known ? [] : booking.source === "now" ? found.customerAccounts.map((one) => ({ ...one, url: null })) : found.customerAccounts,
    known,
    rating,
    // ("Rating: New" is said only where a rating would be shown: not while the two may no longer act,
    // which here can only be this host's own pause. Then no rating, no ID mark and no photo are sent either.)
    ratingWords: known && found.showRating && !rating ? said.own.ratingNew : null,
    idConfirmed: known && found.idConfirmed,
    words: known && booking.note ? { label: said.own.theirNote, text: booking.note } : null,
    // Whether she may keep a note about this person is decided where notes are kept; here it is only shown, and
    // never beside "nothing may be said about them" (the two are asked at slightly different moments).
    note: known && found.note?.allowed ? { title: notesWithSaid(words(language, "person"), name, language), hint: said.own.noteHint, text: found.note.text, max: NOTE_MAX, save: said.save, notSaved: said.own.noteNotSaved } : null,
    // Accepting is refused to a host whose own account is paused, so it is not offered to her. Declining a booked
    // request is not refused (it only tidies up), so she is still offered that. For a call asked for "now" she is
    // offered nothing: it is answered on "Available now", which a paused account cannot use, and whose list no
    // longer has the request. Proposing another time is refused to a paused host too, so it is not offered either.
    answer: booking.stage !== "waiting" || (paused && booking.source === "now") ? null : { ...answerFor(booking, name, await calendarZoneOf(booking.hostId), paused ? null : await acceptNeeds(booking.hostId, language), booking.source !== "now" && (await requestsWithTimeTaken([booking.id])).has(booking.id), language, paused ? undefined : await setupFor(booking.hostId, language)), ...(paused ? { accept: null, propose: null, taken: null } : {}) },
  };
}

/**
 * One request, for the customer who made it or the host it was sent to; null for anyone else, and
 * for a host who was never sent it (one still at the card step, a member's booking that never
 * became a call). What only one of the two may see is filled only for that one.
 *
 * `language`: the asker's (plans/171, piece 2i). The request's customer reads it in that language, and so does
 * its host (part 3, pieces 3k and 3o), and "Report" and "Block" are said in it too (part 4, piece 4g). What stays
 * English says why at its place: a member's booking (part 4).
 */
export async function bookingPageFor(person: { id: string; paused: boolean }, bookingId: string, switches: AppSwitches, now: Date, notice: string | null = null, options: { blockAgain?: boolean } = {}, language: Language = ENGLISH): Promise<AppBooking | null> {
  // (The one sentence made while gathering is the customer's: a time that has become too close, at the card step.)
  const found = await gatherRequest(person.id, bookingId, now, { book: bookSaid(language), thisHost: words(language, "request").thisHost });
  if (!found) return null;
  const { booking, role } = found;
  const mine = role === "customer";
  // The request's own sentences in the asker's language, whichever of its two people asks.
  const said = requestSaid(language);
  const { request } = said;
  const blocking = blockSaidIn(language);
  // The two may no longer act, and this reader is told nothing about the other person: one sentence, no step, and
  // "Report" and "Block" (for a request that was sent) under labels that name nobody.
  const withheld = await detailsWithheld(person, booking);
  const waiting = !withheld && booking.stage === "waiting";
  // A call asked for "now" that waits for its answer, read by its customer: the wait is counted down, from the
  // server's own clock (plans/45-phone-apps/11-available-now.md, decision 7).
  const asking = mine && waiting && booking.source === "now" && booking.respondBy !== null;
  const nowWait = nowWaitWords(nowSaid(language), "app");
  // The card can be entered from the app while the card step is open, and, for a call asked for "now" (begun on the
  // website), only while "available now" is switched on for the apps. The request itself can always be read.
  // Past the card step's time the request is over, also in the moments before the helper has ended it.
  const tooLate = mine && booking.stage === "card" && !cardStepOpen(booking.createdAt, now);
  // A request for a time the host kept, whose kept time is over (she removed it, or its start has passed): it can no
  // longer become a call, so no card is asked for (plans/45-phone-apps/15b, decision 4).
  // Nor for a time that has meanwhile become too close to ask for: the reason is said at once (plans/101, rule 9).
  const tooSoon = withheld || tooLate || found.keptOver ? null : (found.cardClock?.tooSoon ?? null);
  // Nor for a call now that was begun with a saved card and left while its bank was asked (plans/151, part 5): it
  // has no card step for a typed card. Asking again from her page takes its place.
  const withSavedCard = booking.source === "now" && booking.stripePaymentMethodId !== null;
  const atCard = !withheld && mine && booking.stage === "card" && !tooLate && !tooSoon && !found.keptOver && !withSavedCard && mayEnterCard(booking, switches);
  const otherName = withheld ? "" : (found.otherName ?? "");
  // The button to block the other person is not offered again to someone who has blocked them already.
  const otherId = mine ? booking.hostId : booking.customerId;
  const [blockedByMe] = await db.select({ blockerId: schema.blocks.blockerId }).from(schema.blocks).where(and(eq(schema.blocks.blockerId, person.id), eq(schema.blocks.blockedId, otherId)));
  // ...unless a call between the two is still standing: blocking could not cancel it at the time, and blocking again
  // tries once more. Asked on every reading, so the way to try again stays for as long as it is needed.
  const stillBooked = blockedByMe ? await callStillToCome(person.id, otherId, now) : false;
  // "Write to …", on the website's own condition (an accepted request that became a call, while messages are on),
  // and only while messages are on for the apps. Not while the details are withheld: there is no name to say.
  const mayWriteTo = !withheld && otherName !== "" && booking.stage === "accepted" && booking.callId !== null && switches.messages && (await conversationsOn());
  const onHerPage = mine && booking.callId === null && !withheld && found.hostPageOpen;
  return {
    id: booking.id,
    role,
    title: withheld ? request.titleNoName : requestTitle(booking, role, found.otherName, said),
    hostHandle: withheld ? null : found.hostHandle,
    hostCard: mine && !withheld && found.hostHandle && otherName ? { name: otherName, photoId: found.hostPhotoId } : null,
    stage: booking.stage,
    // Past the card step's time: said as it is. The card step itself has no sentence (plans/120, decision 21), unless
    // the app may not take the card: then the one line says that the request was never sent.
    // A booking of a kept time that ended at its card step was not left unanswered (the host had said yes by keeping
    // the time): it "was not booked", with the reason under it.
    stageWords: withheld ? request.noLongerAvailable : tooLate ? request.cardTooLate : tooSoon ? tooSoon : mine && booking.keptTimeId && booking.stage === "ran_out" ? request.keptNotBooked : mine && booking.stage === "card" && !atCard && !found.keptOver ? request.cardStillNeeded : stageWords({ ...booking, keptOver: found.keptOver, keptProposed: found.keptProposed }, role, said),
    reason: withheld ? null : endedWords(booking, role, said),
    startsAt: booking.startsAt.toISOString(),
    minutes: booking.lengthMinutes,
    // A call now that is paid for after the call has no length (plans/85): said in place of the minutes.
    ...(booking.payAfter ? { noLength: request.noLength } : {}),
    price: requestPrice(booking, role, said),
    hearBy: waiting && booking.respondBy ? { label: mine ? request.hearBy : request.host.answerBy, at: booking.respondBy.toISOString() } : null,
    card: atCard
      ? {
          title: request.cardTitle,
          // No sentence under "My card" (plans/120, decision 22). The field stays, empty, for an app built before.
          words: "",
          // For a time the host kept, saving the card books the call: nothing is sent for an answer.
          button: booking.keptTimeId ? request.keptCardButton : request.cardButton,
          // The app said "Enter your card by 5:10 PM. After that this unsent request ends by itself."; the founder took the
          // line off on 14 December 2026 (plans/120, decision 24). The field stays, empty, for an app built before.
          deadline: [],
          publishableKey: stripePublishableKey(),
          givenUp: request.cardGivenUp,
          notSaved: request.cardNotSaved,
          notConfirmed: request.cardNotConfirmed,
          checkAgain: request.cardCheckAgain,
          // Her confirmed account stood at the card step too (plans/62, decision 28); the founder took it off on 14 December 2026
          // (plans/120, decision 19). An app built before shows nothing for null.
          heading: null,
        }
      : null,
    // The wait of a call asked for right now, in the asker's language (plans/171, piece 2j; only the asker waits so).
    countdown: asking
      ? { now: now.toISOString(), by: booking.respondBy!.toISOString(), title: askingSaid(nowSaid(language), found.otherName ?? "the host"), before: nowWait.before, after: nowWait.after, up: nowWait.up, words: nowWait.keepOpen }
      : null,
    // (A call asked for "now" is not one of several requests for a time: its wait says its own words, above.)
    // No paragraph under a request that waits (plans/120, decision 26, the founder): the page before said it. The part stays for apps built before.
    waitingWords: null,
    takeBack: mine && waiting ? request.takeBack : null,
    takeBackSure: mine && waiting ? { words: request.takeBackSure, yes: request.takeBackYes, no: request.takeBackNo } : null,
    host: mine ? null : withheld ? NOBODY : await hostPart(found, person.paused, language),
    // Either of the two can report the other once the request was sent, or became a call: the test of "Block"
    // below, since a report also blocks. Not from a request that ran out at its card step: it never reached the host.
    // A customer whose request has not become a call reads neither "Report" nor "Block" here (plans/120, decision 29,
    // the founder): both are on the host's own page. Only while that page can be opened by everyone: with her page
    // hidden or her details withheld, the request stays the one place to report or block her. The host keeps both, and
    // so does a customer once there is a call. (The block step itself still answers, for an app built before.)
    // ("Report Sam", and where nobody can be named "Report this person": the area "report", plans/171, part 4, piece 4g.)
    report: mayBlockThrough(booking) && !onHerPage ? reportPersonSaid(reportSaidIn(language), otherName || null) : null,
    // As on the website's page: either of the two can block the other once the request was sent. (Also while the
    // details are withheld: the step itself works whoever the other person is, and the label then names nobody.)
    block:
      mayBlockThrough(booking) && !onHerPage && (otherName || withheld) && (!blockedByMe || stillBooked || options.blockAgain)
        ? {
            label: blockLabelSaid(blocking, otherName || null),
            // The full sentence, as on a call's page (plans/143): what ends, and what the calls still to come cost.
            // Where the other person cannot be named, the short one that starts with "This person".
            sure: otherName ? blockWhatSaid(blocking, byName(otherName), mine ? "host" : "customer", await blockFactsBetween(person.id, otherId, now, mine ? "host" : "customer", switches.memberships !== "off")) : blocking.terms.sureNobody,
            yes: blocking.own.yes,
            no: blocking.shared.notNow,
          }
        : null,
    // What else the call's own page is for is said once the app has that page (part 08).
    call: booking.callId ? { id: booking.callId } : null,
    // (A name with an email address in it is not sent in this new label: the person is then "this customer".)
    // ("Message Sam", in the asker's language: plans/171, part 4, piece 4e. The words of the box "Follow up", the area "home-host".)
    write: mayWriteTo ? messageToSaid(words(language, "home-host"), namedInside(otherName, mine ? "host" : "customer"), language) : null,
    // A member's booking that waits for its month's payment: carrying it on takes the month's money, so it is offered
    // only where the apps may take one (plans/45-phone-apps/13-memberships.md, decision 1), and never to a paused person.
    finish: !withheld && mine && booking.source === "member" && booking.stage === "paying" && !person.paused && mayInApp(switches.memberships, "book_held") ? { words: memberBookSaidIn(language).paying, button: memberBookSaidIn(language).finish } : null,
    // (Past the card step's time the helper ends the request within moments: the page asks again until it has.)
    refreshSeconds: withheld ? null : asking ? NOW_WAITING_REFRESH_SECONDS : waiting || (mine && booking.stage === "paying") || tooLate ? WAITING_REFRESH_SECONDS : atCard ? CARD_REFRESH_SECONDS : null,
    // His request was answered with other times (plans/131): the way to choose one, while that is open.
    ...(mine && !withheld && booking.stage !== "waiting" && booking.stage !== "card" && !booking.callId ? { chooseTime: await proposalForRequest(booking.id, person.id, now, language) } : {}),
    // A request that waits for a later time, opened by "Open" on the home screen (plans/143-home-rows-say-what-they-are.md,
    // rule C1): "Pending", and "Cancel request" with the home screen's own question, which names the host and says that
    // cancelling is free (a waiting request never costs anything to cancel). Never a call asked for right now: its row
    // has no "Open". The screen shows it only when "Open" led there; otherwise it leads on as before.
    opened:
      mine && waiting && booking.source !== "now"
        ? // "Pending" is the home page's word for a request that waits: the row that led here says it too.
          { pending: words(language, "home").pending, cancel: cancelQuestion(request, otherName, language) }
        : null,
    notice,
  };
}
