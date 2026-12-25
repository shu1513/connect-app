/**
 * A few sentences about the requests a host has to answer (plans/45-phone-apps/07-a-hosts-requests.md), in English,
 * in the form they had before her list could be said in a language.
 *
 * Her list of requests, its door and the apps read the areas themselves, in the reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o): "host-requests"
 * (src/lib/home/host-requests-words.ts), "host-request-terms" (./host-request-terms.ts) and "invite-refusals"
 * (./invite-refusals.ts). What is left here is read by the screens of other pieces of part 3 that are not moved yet
 * (a kept time, her people and her followers, "Available now", her notes on a call's page and after a call) and by
 * the check scripts. Never listed as an area: it holds functions. Every text in it is the sentence of its area,
 * said in English, so the two can never differ.
 */
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { HOST_REQUESTS_WORDS as W } from "@/lib/home/host-requests-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { PERSON_WORDS } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { INVITE_REFUSALS } from "./invite-refusals";

const ENGLISH = "en";

export const WAITING_WORDS = {
  newCustomer: W.ratingNew,
  idConfirmed: W.idConfirmed,
  /** The form showed another time zone than her calendar has now (she changed it meanwhile): the typed time would be read as another hour. */
  proposeZoneChanged: INVITE_REFUSALS.zoneChanged,
  proposed: W.proposed,
  declineSure: (name: string) => say(W.declineSure, { name }, ENGLISH),
  /** The host's own notepad about a customer. */
  noteTitle: (name: string) => say(PERSON_WORDS.notesWith, { name }, ENGLISH),
  noteHint: W.noteHint,
  noteSave: ACCOUNT_WORDS.save,
  noteSaved: NOTIFY_WORDS.nowSaved,
  noteNotSaved: W.noteNotSaved,
} as const;
