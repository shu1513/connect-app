/**
 * The sentences about the requests a host has to answer, kept in one place so that the website's
 * pages and the phone app say the same (plans/45-phone-apps/07-a-hosts-requests.md).
 */
import { NOW } from "./now-rules";
import { APP_NAME } from "@/lib/home/app-name";

export const WAITING_WORDS = {
  title: (count: number) => `Requests for calls (${count})`,
  intro: "Several people may ask for the same time. Accepting one books the call and tells everyone else whose request it gets in the way of. A request you do not answer in time ends by itself.",
  /** About requests for a call right now (plans/89-available-now-everywhere.md): they pop out in a box, on the website and in the app. */
  nowLine: `A request for a call right now is listed here too, but it needs your answer within ${NOW.answerMinutes} minutes. While "Available now" is on, it pops up wherever you are in ${APP_NAME}.`,
  empty: "Nothing is waiting for your answer.",
  many: (people: number) => `${people} people asked for this time. Choose one.`,
  newCustomer: "Rating: New",
  idConfirmed: "ID confirmed",
  accept: "Accept",
  decline: "Decline",
  /** Offer this person a different time instead (plans/69-home-page-in-order.md, decision 4). Not on a request for a call right now. */
  propose: "Propose another time",
  proposeSend: "Propose this time",
  /** Beside the buttons when several people asked for one time: Accept ends the other requests at once. */
  proposeFirst: "Accepting one ends the others. To offer someone a different time, propose it before you accept.",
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
  accepted: "Accepted. The call is booked, and anyone else who asked for that time has been told.",
  /** For the phone app, whose screen says "You accepted. The call is booked." itself: only what that does not say (plans/61-walk-findings.md). */
  acceptedOthersTold: "Anyone else who asked for that time has been told.",
  declined: "Declined. The customer has been told.",
} as const;
