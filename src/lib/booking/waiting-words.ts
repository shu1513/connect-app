/**
 * The sentences about the requests a host has to answer, kept in one place so that the website's
 * pages and the phone app say the same (plans/45-phone-apps/07-a-hosts-requests.md).
 */
import { APP_NAME } from "@/lib/home/app-name";

export const WAITING_WORDS = {
  title: (count: number) => `Requests for calls (${count})`,
  empty: "Nothing is waiting for your answer.",
  many: (people: number) => `${people} people asked for this time. Choose one.`,
  newCustomer: "Rating: New",
  idConfirmed: "ID confirmed",
  accept: "Accept",
  decline: "Decline",
  /** Offer this person a different time instead (plans/69-home-page-in-order.md, decision 4). Not on a request for a call right now. */
  propose: "Propose another time",
  proposeSend: "Propose this time",
  /**
   * In place of "Accept" on a request whose time a call of hers has taken (plans/135-a-clashing-request-stays.md):
   * such a request no longer ends by itself. She proposes another time or declines.
   */
  taken: "You are no longer free at this time.",
  /** The form showed another time zone than her calendar has now (she changed it meanwhile): the typed time would be read as another hour. */
  proposeZoneChanged: "Your calendar's time zone has changed since this page was opened. Nothing was proposed. Check the time and propose it again.",
  /** The press never reached the server, or its answer never came: the time may have been proposed all the same. */
  proposeNotSent: `${APP_NAME} could not tell whether that was sent. Check your connection and load this page again: if the request is still here, nothing was proposed, and you can propose the time again.`,
  proposed: "Proposed. Their request for the old time has ended, and they were told about the time you are keeping for them.",
  /** The phone app asks once more before it accepts: a touch by mistake would make a commitment. The moment stands between the two. */
  acceptSureBefore: (minutes: number) => `Accept a ${minutes}-minute call on `,
  acceptSureAfter: (price: string) => (price === "free" ? ", for free?" : ` for ${price}?`),
  /** The same question for a call now that has no length and is paid for after the call (plans/85-call-now-pay-after.md): the moment stands between the two. `per15`: "$20.00". */
  acceptSurePayAfterBefore: "Accept a call with no fixed length on ",
  acceptSurePayAfterAfter: (per15: string) => `, at ${per15} per 15 minutes?`,
  acceptYes: "Accept",
  acceptNo: "Not now",
  /**
   * The box "Decline" opens before anything is declined, on the website and in the apps (the founder, 21 December
   * 2026: "in case someone clicked on decline by accident"). Her own words with the "no" are typed in that box
   * (`HOST_NOTE_WORDS.box`). Not for a call asked for right now, which is answered where such calls arrive.
   */
  declineSure: (name: string) => `Decline ${name}'s request?`,
  declineYes: "Decline",
  declineNo: "Cancel",
  /** A call asked for right away is answered where such calls arrive. */
  nowElsewhere: 'A request for a call right now is answered in the box that pops up while "Available now" is on.',
  theirNote: "Their note",
  /** The host's own notepad about a customer. */
  noteTitle: (name: string) => `My notes with ${name}`,
  /** No longer drawn anywhere (the founder, 8 December 2026). Still sent, because an app installed before that day refuses a note without it. */
  noteHint: "Your private notes. Only you can see them.",
  noteSave: "Save",
  noteSaved: "Saved.",
  noteNotSaved: "Nothing was saved. What you typed is still in the box.",
  // Nobody else is told anything at her yes: a request for the same time stays on her list (plans/135).
  accepted: "Accepted. The call is booked.",
  declined: "Declined. The customer has been told.",
} as const;
