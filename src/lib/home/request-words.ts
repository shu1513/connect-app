/**
 * What the two people of one request for a call read on its page, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2i): the page's name and heading, where the
 * request stands, "Cancel request" with its question, the card step, and what the page says when the card cannot
 * be entered. The customer's sentences first; the host's sentences of the same page stand under `host`, so the
 * file has one shape for both readers (her screens ask for them in English until part 3 of the plan).
 *
 * NOT here: why a request that was never sent ended, and what a step on a request is refused with. Those are an
 * area only the server says (src/lib/booking/request-refusals.ts). Nor the words the page shares with the request
 * box before it ("When", "Price", "(30 minutes)"): they are the box's own (./booking-words.ts). Nor a member's
 * booking (part 4 of the plan), which the functions beside this still say in English.
 *
 * The object holds sentences only. The functions that pick and fill one are in src/lib/booking/request-words.ts;
 * the one the home page needs too stands under the object here.
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { say } from "./say";

export const REQUEST_PAGE_WORDS = {
  // The page itself.
  /** The name of the browser's tab. True of both things the page can be: a request at its card step, and one opened from the home page. */
  pageTitle: "My request",
  backHome: "← Home",
  /** The heading. "Call request to Maya" (the founder, 14 December 2026; it stood as "Your request to Maya"). */
  title: "Call request to {host}",
  /**
   * The heading when the request's two people may no longer act (an account closed or paused, or a block between
   * them) and the one reading is told nothing about the other: it names nobody.
   */
  titleNoName: "A request for a call",
  /** The page's one sentence then. */
  noLongerAvailable: "This request is no longer available.",
  /** In place of the length beside the time of a call now that is paid for afterwards: as the phone apps are sent it, and as it stands after the time. */
  noLength: "no fixed length",
  noLengthInBrackets: "(no fixed length)",

  /**
   * Where the request stands, in one sentence, by the name of its stage. The card step has none (the founder,
   * 14 December 2026): "My card" and the button say it. A "no" is never called declining, and the customer is never
   * told that another request was accepted (the founder, 15 December 2026; plans/135-a-clashing-request-stays.md).
   */
  stage: {
    waiting: "Sent. Waiting for the host's answer.",
    accepted: "Accepted. Your call is booked.",
    declined: "The host could not take this request.",
    passed_over: "The host is no longer available at that time.",
    ran_out: "This request ended without an answer.",
    taken_back: "You cancelled this request.",
    cancelled: "This call was cancelled.",
  },
  /** The same for a request for a call right now, which has no "that time". */
  nowPassedOver: "The host is no longer available.",
  /** A request that ended because the host proposed another time to its customer: no other request was accepted. */
  proposed: "The host proposed another time.",
  /** At the card step of a request for a time the host kept, whose kept time is over (she removed it, or its start has passed): no card is asked for. */
  keptOver: "The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.",
  /** Past the card step's time, in place of the card form. */
  cardTooLate: "The time to enter a card for this request has passed. Nothing was sent.",
  /** In the app, for a request that waits for its card where the app may not take one: with no card form and no sentence, nothing would say that it was never sent. */
  cardStillNeeded: "This request has not been sent yet. It still needs your card.",
  /** For the phone app: a booking of a kept time that ended at its card step. The host had said yes already, so nobody left it "without an answer". */
  keptNotBooked: "This call was not booked.",
  /** The label before the moment by which the host answers. */
  hearBy: "You will hear by",

  /**
   * What a screen reader says for the small picture of a week beside a request: where the time asked for falls in
   * the reader's week, and how much they already have that week. `from`, `to`: the week's first and last day
   * ("Dec 7"). `count`: how many other times are taken that week.
   */
  week: "The week of this time in your calendar, {from} to {to}. {count, plural, =0 {Nothing else is booked that week.} one {One other time is taken that week.} other {# other times are taken that week.}}",
  /** The same when something already stands at the very time asked for. */
  weekTaken: "The week of this time in your calendar, {from} to {to}. {count, plural, =0 {Nothing else is booked that week.} one {One other time is taken that week.} other {# other times are taken that week.}} Part of the time asked for is already taken.",

  // "Cancel request": on a request opened from the home page, and in a row of "My requests" there.
  takeBack: "Cancel request",
  /** The question before a request is cancelled (the founder, 16 December 2026). A request is always cancelled for free: nothing is held before the host accepts. */
  takeBackAskTitle: "Cancel this request?",
  takeBackAsk: "Are you sure you want to cancel this request with {host}? Cancelling this request is free.",
  /** The same where the host cannot be named. */
  takeBackAskNobody: "Are you sure you want to cancel this request with this person? Cancelling this request is free.",
  takeBackYes: "Cancel request",
  takeBackNo: "Keep it",
  /** What a phone app built before the home screen had the question asks. */
  takeBackSure: "The host will no longer be able to accept it. This cannot be undone.",
  /** Said on the home page after it. */
  takenBack: "Your request was cancelled. Nothing was held or charged.",

  // The card step.
  cardTitle: "My card",
  /** The button: saving the card sends the request. */
  cardButton: "Request to book",
  /** The button for a time the host kept for this customer: saving the card books the call, nothing is sent for an answer. */
  keptCardButton: "Save card and book the call",
  cardNotLoaded: "The card form could not be loaded just now. Nothing was sent and nothing is held.",
  /** Under it. `<again>…</again>`: the link to the host's page, where the time is chosen. */
  cardReload: "Reload this page in a moment, or <again>choose the time again</again>. An unfinished request disappears by itself.",
  /** The same link alone, where the card can no longer be entered (too late, or the time has become too close). */
  chooseAgain: "Choose the time again",
  /** For the phone app, whose card form can be left: what it says afterwards, when the request is still not sent. */
  cardGivenUp: "You closed the card form before a card was saved. Nothing was sent.",
  cardNotSaved: "Your card could not be saved. Nothing was sent. Please try again, or try another card.",
  cardNotConfirmed: "Your card could not be confirmed yet. Please try again in a moment.",
  /** The button that asks once more whether a card that was entered has been saved, without opening the card form again. */
  cardCheckAgain: "Check again",
  /** At the start of the sentence about a time that has become too close, for a host whose name cannot be read. */
  thisHost: "This host",

  /** What only the phone apps say on the request's screen. */
  app: {
    notFound: "Not found",
    notYours: "There is no request here, or it is not yours.",
    /** What a screen reader says for the host's picture and name under the heading. */
    openTheirPage: "{name}: open their page",
    /** What a screen reader says for a row with a word only it hears, or for a step with what it is about: "Price: $50.00", "Cancel request: Call request to Maya". */
    labelled: "{label}: {words}",
  },

  /** The same page as the request's host reads it. */
  host: {
    title: "Request from {name}",
    /** The label before the moment by which she must answer. */
    answerBy: "Answer by",
    stage: {
      waiting: "Waiting for my answer.",
      accepted: "You accepted. The call is booked.",
      declined: "You declined this request.",
      passed_over: "You accepted another request for that time.",
      ran_out: "This request ended because it was not answered in time.",
      taken_back: "The customer cancelled this request.",
      cancelled: "This call was cancelled.",
    },
    /** A request that ended because a call the host booked for herself took its time. */
    ownCall: "A call you booked yourself took this time.",
    proposed: "You proposed another time.",
    /** A request that was ended from outside (a block between the two, a closed account, her pause for being away): "not answered in time" would say something that did not happen. */
    ended: "This request has ended.",
    /** A request for a time she kept for this customer becomes a call as soon as it is sent: it never waits for her answer. */
    keptBooked: "They booked the time you kept for them. The call is booked.",
    /** The same for one of the times she proposed or invited him to choose from: she kept nothing for him. */
    proposedBooked: "They booked a time you proposed. The call is booked.",
  },
} as const;

export type RequestPageWords = typeof REQUEST_PAGE_WORDS;

/**
 * "Cancel request" and the question asked first, as a row of "My requests" and the request's own page hand them
 * to the link (src/components/cancel-request-link.tsx) and to the phone apps. `hostName`: empty where the host
 * cannot be named.
 */
export function cancelQuestion(words: Pick<RequestPageWords, "takeBack" | "takeBackAskTitle" | "takeBackAsk" | "takeBackAskNobody" | "takeBackYes" | "takeBackNo">, hostName: string | null | undefined, language: string): { label: string; title: string; words: string; yes: string; no: string } {
  return { label: words.takeBack, title: words.takeBackAskTitle, words: hostName ? say(words.takeBackAsk, { host: hostName }, language) : words.takeBackAskNobody, yes: words.takeBackYes, no: words.takeBackNo };
}
