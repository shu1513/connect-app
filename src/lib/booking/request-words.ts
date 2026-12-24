/**
 * The sentences of the page of one request for a call, kept in one place so that the website's
 * page and the phone app say the same (plans/45-phone-apps/06-asking-for-a-call.md).
 */
import { partPrice, partsOfBooking } from "@/lib/membership/part-words";
import { formatMoney } from "@/lib/payments/access";
import { perMinuteCents } from "./now-rules";
import { payAfterPrice } from "./now-words";
import { HOST_AWAY, PASSED_OVER, TIME_TAKEN } from "./rules";

const STAGE_FOR_CUSTOMER: Record<string, string> = {
  // The card step has no sentence of its own (the founder, 14 December 2026): "Your card" and the button say it. The
  // page and the app show no line for an empty sentence.
  card: "",
  waiting: "Sent. Waiting for the host's answer.",
  accepted: "Accepted. Your call is booked.",
  declined: "The host could not take this request.",
  // Never "the host accepted another request" (the founder, 15 December 2026; plans/135-a-clashing-request-stays.md).
  passed_over: "The host is no longer available at that time.",
  ran_out: "This request ended without an answer.",
  taken_back: "You cancelled this request.",
  cancelled: "This call was cancelled.",
};
/** A booking a member made with their membership time: no request, no answer, no card step. */
const MEMBER_STAGE_FOR_CUSTOMER: Record<string, string> = {
  paying: "We are taking this month's payment. Your call is booked as soon as that is done.",
  accepted: "Booked with your membership.",
  ran_out: "This call was not booked.",
  cancelled: "This call was cancelled.",
};
const MEMBER_STAGE_FOR_HOST: Record<string, string> = {
  accepted: "Booked by a member of yours. There is nothing for you to accept.",
  cancelled: "This call was cancelled.",
};
const STAGE_FOR_HOST: Record<string, string> = {
  waiting: "Waiting for your answer.",
  accepted: "You accepted. The call is booked.",
  declined: "You declined this request.",
  passed_over: "You accepted another request for that time.",
  ran_out: "This request ended because it was not answered in time.",
  taken_back: "The customer cancelled this request.",
  cancelled: "This call was cancelled.",
};

/** A request that ended because a call the host booked for herself took its time (plans/42). The customer is not told why she is not free. */
const OWN_CALL_FOR_CUSTOMER = STAGE_FOR_CUSTOMER.passed_over;
/** The same for a request for a call right now, which has no "that time". */
const NOW_PASSED_FOR_CUSTOMER = "The host is no longer available.";
const OWN_CALL_FOR_HOST = "A call you booked yourself took this time.";

/** A request that ended because the host proposed another time to its customer (plans/69-home-page-in-order.md, choice P): no other request was accepted. */
const PROPOSED_FOR_CUSTOMER = "The host proposed another time.";
const PROPOSED_FOR_HOST = "You proposed another time.";

/**
 * A request for a time the host kept for this customer (plans/56-a-time-for-one-person.md) becomes a call as soon
 * as it is sent, so it never waits for an answer: where the usual sentence speaks of sending or accepting, these say
 * what really happens.
 */
const KEPT_BOOKED_FOR_HOST = "They booked the time you kept for them. The call is booked.";
/** The same for one of the times she proposed or invited him to choose from (plans/131, plans/155): she kept nothing for him. */
const PROPOSED_BOOKED_FOR_HOST = "They booked a time you proposed. The call is booked.";
/** At the card step of such a request whose kept time is over (the host removed it, or its start has passed): no card is asked for. */
const KEPT_OVER_FOR_CUSTOMER = "The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.";

/** `keptOver`: said by the request's page for a request at its card step whose kept time is over (request-page.ts). */
type Told = {
  stage: string;
  source: string;
  endedReason: string | null;
  totalCents: number;
  lengthMinutes: number;
  partMonthId?: string | null;
  memberMinutes?: number | null;
  keptTimeId?: string | null;
  keptOver?: boolean;
  /** The kept time is one of the times she proposed, set aside when he chose it (request-page.ts). */
  keptProposed?: boolean;
  /** A call now that is paid for after the call (plans/85-call-now-pay-after.md): its length and total only stand for its first part, and are shown to nobody. */
  payAfter?: boolean;
  pricePer15Cents?: number;
};

/** The heading of the page. */
export function requestTitle(booking: Told, role: "host" | "customer", otherName: string | undefined): string {
  if (booking.source === "member") return role === "host" ? `Call with ${otherName}` : `Your call with ${otherName}`;
  // "Call request to Maya" (the founder, 14 December 2026; it stood as "Your request to Maya").
  return role === "host" ? `Request from ${otherName}` : `Call request to ${otherName}`;
}

/**
 * The reason written on a request that was ended from outside (a block between the two, a closed
 * account): it "could not go ahead". The host's usual sentence for a request that ran out, "it
 * was not answered in time", would then say something that did not happen.
 */
export const COULD_NOT_GO_AHEAD = "the request could not go ahead";
const ENDED_FOR_HOST = "This request has ended.";

/** Where the request stands, in one sentence, for the one of its two people who is looking. Empty at the card step, which has no sentence. */
export function stageWords(booking: Told, role: "host" | "customer"): string {
  // Her time was taken when she declined, or when the time to answer ran out (plans/135): the customer is told that, and no more.
  if (role === "customer" && booking.endedReason === TIME_TAKEN) return STAGE_FOR_CUSTOMER.passed_over;
  if (role === "customer" && booking.stage === "passed_over" && booking.source === "now") return NOW_PASSED_FOR_CUSTOMER;
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.ownCall) return role === "host" ? OWN_CALL_FOR_HOST : OWN_CALL_FOR_CUSTOMER;
  // The member time of a request with member time and the rest by card was gone at her yes (plans/169, rule 7).
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.memberTime) return role === "host" ? "This request could no longer be accepted." : "Your member time for this request was no longer there.";
  if (booking.stage === "passed_over" && booking.endedReason === PASSED_OVER.proposed) return role === "host" ? PROPOSED_FOR_HOST : PROPOSED_FOR_CUSTOMER;
  if (role === "host" && booking.source !== "member" && booking.stage === "ran_out" && booking.endedReason === COULD_NOT_GO_AHEAD) return ENDED_FOR_HOST;
  // It was waiting when she was paused for being away (plans/155): she did not decline it.
  if (role === "host" && booking.endedReason === HOST_AWAY) return ENDED_FOR_HOST;
  if (booking.keptTimeId && role === "customer" && booking.stage === "card") return booking.keptOver ? KEPT_OVER_FOR_CUSTOMER : "";
  if (booking.keptTimeId && role === "host" && booking.stage === "accepted") return booking.keptProposed ? PROPOSED_BOOKED_FOR_HOST : KEPT_BOOKED_FOR_HOST;
  const byMember = booking.source === "member";
  return (byMember ? (role === "host" ? MEMBER_STAGE_FOR_HOST : MEMBER_STAGE_FOR_CUSTOMER) : role === "host" ? STAGE_FOR_HOST : STAGE_FOR_CUSTOMER)[booking.stage] ?? booking.stage;
}

/** Why a request that never reached an answer ended, for its customer; null when there is nothing to add. */
export function endedWords(booking: Told, role: "host" | "customer"): string | null {
  if (role !== "customer" || booking.stage !== "ran_out" || !booking.endedReason || booking.endedReason === TIME_TAKEN) return null;
  return booking.source === "member" ? `${booking.endedReason} No membership time was used for it.` : `Reason: ${booking.endedReason.replace(/\.$/, "")}.`;
}

/** The label and the words of the price line. */
export function requestPrice(booking: Told, role: "host" | "customer"): { label: string; words: string } {
  const byMember = booking.source === "member";
  // No total to name: the price for 15 minutes and by the minute, as where the call was asked for (decision 2).
  if (booking.payAfter && booking.pricePer15Cents) return { label: "Price", words: payAfterPrice(formatMoney(booking.pricePer15Cents), formatMoney(perMinuteCents(booking.pricePer15Cents)), role) };
  // With member time and the rest by card (plans/169, rule 15): both parts.
  const parts = partsOfBooking(booking);
  if (parts) return { label: "Price", words: partPrice(parts) };
  return {
    label: byMember ? "Paid from the membership" : "Price",
    words: byMember ? `${booking.lengthMinutes} minutes of membership time (${formatMoney(booking.totalCents)})` : booking.totalCents > 0 ? formatMoney(booking.totalCents) : "Free",
  };
}

/**
 * Said wherever a customer is told that the price of a call is held on their card (the page of a request that was
 * sent, the emails about a call that was accepted): what their bank shows while it is held. A hold that is taken
 * for a charge is how a dispute at the bank starts. It names no moment: it is also read before the card was tried.
 */
export const HOLD_NOT_CHARGE = "Your bank shows a held amount as pending: that is a hold, not a charge.";

export const REQUEST_WORDS = {
  hearBy: (role: "host" | "customer") => (role === "host" ? "Answer by" : "You will hear by"),
  cardTitle: "Your card",
  // No sentence stands under "Your card" (the founder, 14 December 2026: what the page before said is not said again). It read
  // "Nothing is charged now. Your card is kept by Stripe for this booking only. The request is sent as soon as the card is saved.":
  // the first two are on the booking step and in its tick box, the third is the button. The apps are sent an empty sentence.
  cardNotLoaded: "The card form could not be loaded just now. Nothing was sent and nothing is held.",
  cardNotLoadedAfter: "An unfinished request disappears by itself.",
  cardButton: "Request to book",
  /** In place of the length beside the time of a call now that is paid for afterwards. */
  noLength: "no fixed length",
  /** The button for a time the host kept for this customer: saving the card books the call, nothing is sent for an answer. */
  keptCardButton: "Save card and book the call",
  /** In the app, for a request that waits for its card where the app may not take one (a call now begun on the website while such calls are switched off for the apps): with no card form and no sentence, nothing would say that it was never sent. */
  cardStillNeeded: "This request has not been sent yet. It still needs your card.",
  /** For the phone app: such a booking that ended at its card step. The host had said yes already, so nobody left it "without an answer". */
  keptNotBooked: "This call was not booked.",
  /** For the phone app, whose card form is a sheet that can be closed: what it says after the sheet, when the request is still not sent. */
  cardGivenUp: "You closed the card form before a card was saved. Nothing was sent.",
  cardNotSaved: "Your card could not be saved. Nothing was sent. Please try again, or try another card.",
  cardNotConfirmed: "Your card could not be confirmed yet. Please try again in a moment.",
  /** The button that asks once more whether a card that was entered has been saved, without opening the card form again. */
  cardCheckAgain: "Check again",
  // Nothing is written under a request that waits for the host's answer (plans/120, decision 26, the founder,
  // 14 December 2026): the page before said how the card is held and charged, and the heading says it was sent.
  takeBack: "Cancel request",
  /** The phone app asks once more before taking a request back. */
  takeBackSure: "The host will no longer be able to accept it. This cannot be undone.",
  /**
   * What the home page says to a customer who has just asked (plans/141): the request's old address sends them there.
   * No name in it: the sentence travels in the page's address, signed for the home page, which is everybody's. With a
   * host's name in it, a host could give herself a name that reads like an instruction and pass that address around.
   */
  sent: "Your request was sent.",
  /**
   * The same for a request for a later time (the founder, 23 December 2026): the one email he gets is the one about
   * her "Accept" (emails.ts), so only that is promised. Not for a call asked for right now: no email goes for it
   * (plans/140). No name in it, for the reason above.
   */
  sentLater: "Your request was sent. You will get an email when the host accepts.",
  /** The website's question before a request is cancelled from the home page (plans/141; the founder, 16 December 2026). A request is always cancelled for free: nothing is held before the host accepts. */
  takeBackAskTitle: "Cancel this request?",
  takeBackAsk: (hostName: string) => `Are you sure you want to cancel this request with ${hostName}? Cancelling this request is free.`,
  takeBackYes: "Cancel request",
  takeBackNo: "Keep it",
  cardTooLate: "The time to enter a card for this request has passed. Nothing was sent.",
  cardNotNeeded: "This request does not need a card any more.",
  takenBack: "Your request was cancelled. Nothing was held or charged.",
  /**
   * For the phone app, when the request's two people may no longer act (an account closed or paused, or a block
   * between them) and the one reading is not told anything about the other: the page's one sentence, and a heading
   * and two labels that name nobody (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6).
   */
  noLongerAvailable: "This request is no longer available.",
  titleNoName: "A request for a call",
  nobody: "this person",
  /** The same at the start of a sentence. */
  nobodyFirst: "This person",
  callPage: "Open the call's page",
  /** What else the call's page is for, said beside its link to the customer of an accepted call; an empty string when nothing is. */
  callPageAlso: (booking: Told) => (booking.stage !== "accepted" ? "" : booking.source === "member" ? " (this is also where you can cancel it)" : booking.totalCents > 0 && !booking.payAfter ? " (this is also where you can confirm a card by hand if yours needs attention)" : ""),
} as const;
