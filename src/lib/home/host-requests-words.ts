/**
 * "Requests for calls": the list of the requests a host has to answer, on the website and in the phone apps, the
 * box "Decline" opens, her own words with a "no" or with times she proposes, and what she reads about the person
 * who asks (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o; the area "host-requests").
 *
 * Sentences only. `{name}`, `{host}`: a person's name. `{price}`: an amount of money as the money helper writes it.
 * "<when></when>": a moment the reader's own device writes in its own time zone. The functions that pick and fill
 * one are under the object.
 *
 * Not here, because each stands once, in the area that had it first: "Accept" and "Decline" (the area
 * "more-time"), "Requests for calls" alone, the name of the browser's tab ("hosting", whose link to this list it
 * is), "Cancel" ("notify"), "Not now" ("app"), "Propose another time" ("move-call"), "Save" ("account"),
 * "Saved." ("notify"), "← Hosting" (the statement's own area, on the website only), "Available now" ("host-card"),
 * "30 minutes" alone ("home"), "My notes with Sam" ("person"). Nor the question before she accepts, which she
 * agrees to with a press (the area "host-request-terms", src/lib/booking/host-request-terms.ts), nor what a step
 * is refused with (the areas "host-request-refusals" and "invite-refusals").
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";

export const HOST_REQUESTS_WORDS = {
  // --- The list
  /** The heading: how many requests wait for her. (The name of the browser's tab, "Requests for calls" alone, is the Hosting page's link to this list: the area "hosting".) */
  title: "Requests for calls ({count})",
  empty: "Nothing is waiting for your answer.",
  /** Beside a time several people asked for. */
  many: "{people, plural, one {# person asked for this time. Choose one.} other {# people asked for this time. Choose one.}}",
  /** One row of the website's list: the person's name, stressed, and after it how long a call and its price (`line`), or what a request without a length says in their place. */
  named: "<b>{name}</b>, {about}",
  /** After the name of the person who asks: how long a call, and its price. */
  line: "{minutes, plural, one {# minute} other {# minutes}}, {price}",
  /** The same for a request with nothing to pay. */
  lineFree: "{minutes, plural, one {# minute} other {# minutes}}, free",
  /** The same for a call asked for right now that has no length and is paid for afterwards (plans/85-call-now-pay-after.md): her price per hour (plans/194, part 5). `perHour`: "$100.00". On this list and on Home. */
  lineNoLength: "no fixed length, {perHour} per hour",
  /** Until when she can answer. */
  answerBy: "Answer by <when></when>",
  /**
   * In place of "Accept" on a request whose time a call of hers has taken (plans/135-a-clashing-request-stays.md):
   * such a request no longer ends by itself. She proposes another time or declines.
   */
  taken: "You are no longer free at this time.",
  /** A call asked for right away is answered where such calls arrive. */
  nowElsewhere: 'A request for a call right now is answered in the box that pops up while "Available now" is on.',

  // --- What she reads about the person who asks
  /** In place of an average, for a person nobody has rated yet. */
  ratingNew: "Rating: New",
  idConfirmed: "ID confirmed",
  /** Before a call with a member of hers. */
  myMember: "My member",
  /** Before the first call the two have. */
  firstCall: "First call with me",
  /** How often the two have talked, and the day of the last call, which the device writes. The count stands whole on one side of the day. */
  callsBefore: "{calls, plural, one {# call before, on} other {# calls before, the last on}} <when></when>",
  /** Over what the person wrote when asking. */
  theirNote: "Their note",

  // --- Her answers
  /**
   * The box "Decline" opens before anything is declined, on the website and in the apps (the founder, 21 December
   * 2026: "in case someone clicked on decline by accident"). Her own words with the "no" are typed in that box
   * (`noteBox`). Not for a call asked for right now, which is answered where such calls arrive.
   */
  declineSure: "Decline {name}'s request?",
  /**
   * Over the button that stands in the place of "Accept" for a host who cannot accept yet ("Confirm my ID and set up
   * payouts", plans/176, part 3): what that button is for (the founder, 29 December 2026).
   */
  toAcceptCall: "To accept this call:",
  // Nobody else is told anything at her yes: a request for the same time stays on her list (plans/135).
  accepted: "Accepted. The call is booked.",
  declined: "Declined. The customer has been told.",
  /** The one-time form of phone apps installed before 16 December 2026: its button, and what is said after it. */
  proposeSend: "Propose this time",
  proposed: "Proposed. Their request for the old time has ended, and they were told about the time you are keeping for them.",
  /** The press never reached the server, or its answer never came: the time may have been proposed all the same. */
  proposeNotSent: "{app} could not tell whether that was sent. Check your connection and load this page again: if the request is still here, nothing was proposed, and you can propose the time again.",

  // --- Her own words with a "no", with times she proposes, and with an invitation (plans/155, rules 23 to 30)
  /** The small button in the form of times she proposes, and of an invitation, in phone apps installed before 21 December 2026. */
  noteAdd: "Add a note",
  /** The empty field in the box "Decline" opens, and under the calendar of times she proposes: nothing to unfold there. */
  noteBox: "Add a note (optional)",
  /** The field's name, for a screen reader. */
  noteField: "Note",
  /** Under the app's own sentence, for the person she wrote to: her words, as hers. */
  wrote: "{host} wrote: “{text}”",

  // --- Her private notepad about the person, where a request shows it
  /** No longer drawn anywhere (the founder, 8 December 2026). Still sent, because an app installed before that day refuses a note without it. */
  noteHint: "My private notes. Only I can see them.",
  noteNotSaved: "Nothing was saved. What you typed is still in the box.",
  /** In the phone apps, after a save was refused: the button that puts the note as it is stored in place of what she typed. */
  noteShowStored: "Show the note as it is stored now",
} as const;

export type HostRequestsWords = typeof HOST_REQUESTS_WORDS;

/** "Requests for calls (3)". */
export function requestsTitleSaid(words: Pick<HostRequestsWords, "title">, count: number, language: string): string {
  return say(words.title, { count }, language);
}

/**
 * "30 minutes, $40.00" after the name of the person who asks. `price`: the amount as it is written, or null for a
 * request with nothing to pay, which has a sentence of its own: no code looks at a word to know which one it is.
 */
export function requestLineSaid(words: Pick<HostRequestsWords, "line" | "lineFree">, minutes: number, price: string | null, language: string): string {
  return price === null ? say(words.lineFree, { minutes }, language) : say(words.line, { minutes, price }, language);
}

/**
 * A request's line cut at the amount of money it names, so a screen can colour that amount: "30 minutes, ", "$40.00",
 * "". `amount`: the amount as the line writes it. Null where the line does not name it: the line then stands as it is.
 */
export function amountCut(line: string, amount: string | null | undefined): [before: string, amount: string, after: string] | null {
  if (!amount) return null;
  const at = line.indexOf(amount);
  return at < 0 ? null : [line.slice(0, at), amount, line.slice(at + amount.length)];
}

/** "no fixed length, $20.00 per 15 minutes" after the name of a person who asks for a call right now that has no length. `per15`: the amount as it is written. */
export function requestNoLengthSaid(words: Pick<HostRequestsWords, "lineNoLength">, perHour: string, language: string): string {
  return say(words.lineNoLength, { perHour }, language);
}

/**
 * "3 calls before, the last on Nov 16, 2026", in parts: the words, and the day of the last call for the reader's own
 * device to write. With no day to name (there is always one where calls are counted) the words stand alone.
 */
export function callsBeforeParts(words: Pick<HostRequestsWords, "callsBefore">, calls: number, lastCallAt: string | null, language: string): SentencePart[] {
  return sentenceParts(words.callsBefore, { calls }, lastCallAt ? { when: lastCallAt } : {}, language);
}

/** "Hanna wrote: “I was away.”": her own words under the app's sentence, for the person they were written to. */
export function hostWroteSaid(words: Pick<HostRequestsWords, "wrote">, hostName: string, text: string, language: string): string {
  return say(words.wrote, { host: hostName, text }, language);
}
