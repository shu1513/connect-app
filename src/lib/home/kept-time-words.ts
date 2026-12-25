/**
 * "A time set aside for one person" (until 25 December 2026 "A time for one person", and still called that in
 * older notes): a time a host keeps for one past customer, as SHE reads it on her page "Available
 * hours" and on the same screen of the phone apps (plans/56-a-time-for-one-person.md,
 * plans/97-keep-a-time-on-a-calendar.md), in a person's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3n).
 *
 * NOT here: what keeping or removing a time is refused with (the area "kept-time-refusals",
 * src/lib/booking/kept-refusals.ts: only the server says those); the messages and emails to the person the time
 * is kept for (the areas "times-email" and "times-email-terms", src/lib/booking/times-email-words.ts, written in
 * that person's language); and what that person reads on the host's
 * page and the booking page, which part 2 moved (the areas "host-page" and "booking"). "Remove", "Length" and
 * "Busy" (the grey of the calendar's key) are said from where they were first written (the areas "cards",
 * "host-page" and "hours-grid"), and in the apps "Close the list", "Not now" (the area "app") and "The three days
 * before" (the area "home-calendar").
 *
 * Sentences only. In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { clockTimeSaid, plainDaySaid, sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { LENGTH_WORDS, lengthSaid } from "./length-words";
import { say } from "./say";
import type { SMALL_WORDS } from "./small-words";
import { zoneSaid, type ZONE_WORDS } from "./zone-list";

export const KEPT_TIME_WORDS = {
  // --- The part of her page, and of the apps' screen
  // (The founder, 25 December 2026: the heading says what the part is, and no sentence stands under it. Until then
  // the heading was "A time for one person", with "Keep a time for a past customer. They can book it without waiting
  // for your answer." under it; five sentences until 18 December 2026.)
  title: "A time set aside for one person",
  noPeople: "There is nobody you can keep a time for right now.",
  /** Over the list of people: "For". */
  person: "For",
  /** One person to choose; `day` is the day of their last call, in her calendar's time zone. It tells two people with one name apart. */
  personLine: "{name} (last call {day})",
  /** The first line of the list of people: nobody is chosen until she chooses (plans/97-keep-a-time-on-a-calendar.md). */
  choose: "Choose a person",
  /** The card of the person chosen: how often the two have talked, and when last (in her calendar's time zone). */
  cardLine: "{calls, plural, one {# call} other {# calls}} with you · last call {day}",
  noCard: "Nothing can be shown about this person right now.",
  /** The press never reached the server, or its answer never came. */
  notSent: "That could not be sent. Check your connection, look at the list of times you are keeping, and try again if it is not there.",
  /** Over the calendar she chooses the time on. */
  gridHow: "Press a time on the calendar to put the call there. With a mouse you can drag it to another time or day. Or type the day and time under the calendar.",
  /** The same in the phone apps, where a drag scrolls the screen. */
  gridHowPhone: "Tap a time on the calendar to put the call there, or choose the day and time under the calendar.",
  // (Beside the grey of what she is taken for the key says "Busy", the word of the calendar of her hours: the area "hours-grid". "You are taken" read oddly: the founder, 15 December 2026.)
  keyShut: "Too soon, or too far ahead",
  keyBlock: "The time I am choosing",
  /** On the calendar of "Propose another time" (plans/102): the times of requests that still wait for her answer. */
  keyAsked: "Asked for, not answered yet",
  /** What is chosen, in words, under the calendar: "Monday, December 21, 3:00 PM, for 30 minutes." */
  chosen: "{day}, {clock}, for {length}.",
  /** The same when something stands in the way of that time; `why` is the sentence that says what. */
  chosenStopped: "{day}, {clock}, for {length}. {why}",
  /** The label of the day and time she types; `zone` is her calendar's time zone. */
  start: "Start ({zone})",
  keep: "Keep this time",
  listTitle: "Times I am keeping",
  /** One line of that list; `when` is in her calendar's time zone, `length` a call's length in words. */
  line: "{when}, {length}, for {name}",
  kept: "That time is now kept, and the person was told.",
  removed: "That time is no longer kept.",
  /** "Keep this time" pressed on a page whose sign-in has run out, or in a browser that is signed in to another account by now. */
  signedOut: "You are not signed in any more. Sign in again in another tab, then come back here and press the button again.",
  otherAccount: "This browser is signed in to another account now, so nothing was kept. Load this page again.",

  // --- "Propose another time" on a waiting request (plans/69-home-page-in-order.md, decision 4)
  /** Said to the host in the small form, before she proposes. */
  proposeHint: "Their request for this time ends at once, and they are told. The time you choose is kept for them for up to {hours, plural, one {# hour} other {# hours}}: if they book it, the call is fixed without another step from you.",

  // --- Said by the phone apps only, around what the server sends
  /** Who the time is for, over the link that opens the list: nobody yet, or the person's line. */
  forNobody: "For: not chosen yet",
  forPerson: "For: {person}",
  /** The link that opens the list of people. */
  choosePerson: "Choose (for)",
  /** The link under one kept time; `time` is its line of the list. */
  removeOne: "Remove ({time})",
  /** Asked before a kept time is removed: it cannot be taken back. */
  removeSure: "This time will no longer be kept, and the person is told.",
} as const;
export type KeptTimeWords = typeof KEPT_TIME_WORDS;

/**
 * What stands in the way of a time, as finished sentences for one reader: it touches something she is taken for,
 * it is too soon (null for a host who cannot be booked), it is too far ahead. The server's own refusals, shown
 * under the calendar before she presses.
 */
export type KeepHints = { taken: string; tooSoon: string | null; tooFar: string };

/**
 * What the website's form of "A time for one person" is handed by the page that draws it, in the reader's
 * language: this area, the word "Length" (the area "host-page"), "Busy" for the calendar's key (the area
 * "hours-grid"), the three hints, the small words a person's average is written with (the area "small"), and
 * "Rating: New" and "ID confirmed" on the card of the person chosen (the area "host-requests").
 */
export type KeepSaid = { words: KeptTimeWords; length: string; busy: string; hints: KeepHints; small: typeof SMALL_WORDS; ratingNew: string; idConfirmed: string };

/** "Sam Lee (last call Nov 20, 2026)": `day` is already written out. */
export function personLineSaid(words: Pick<KeptTimeWords, "personLine">, name: string, day: string, language: string): string {
  return say(words.personLine, { name, day }, language);
}

/** "2 calls with you · last call Dec 2, 2026". */
export function cardLineSaid(words: Pick<KeptTimeWords, "cardLine">, calls: number, day: string, language: string): string {
  return say(words.cardLine, { calls, day }, language);
}

/** "Thu, Dec 3, 2026, 8:00 PM, 30 minutes, for Sam": `when` and `length` are already written out. */
export function keptLineSaid(words: Pick<KeptTimeWords, "line">, when: string, length: string, name: string, language: string): string {
  return say(words.line, { when, length, name }, language);
}

/** "Start (America/Los Angeles)": `zone` is the time zone as this reader is shown it. */
export function startSaid(words: Pick<KeptTimeWords, "start">, zone: string, language: string): string {
  return say(words.start, { zone }, language);
}

/**
 * The label of the day and time she types, for one reader. English shows the time zone's key as it always has:
 * "Start (America/Los Angeles)". A reader of another language is shown the zone's name from the list, in their
 * language ("Pacific Time (Los Angeles)"), once the label itself is translated; while it waits, it stays the
 * English it was (plans/171, part 3: "Decided here", time-zone names). `zones`: the area "zones" as said to this
 * reader.
 */
export function startLabelSaid(words: Pick<KeptTimeWords, "start">, zones: typeof ZONE_WORDS, timeZone: string, language: Language): string {
  const key = sentenceLanguage(words.start, KEPT_TIME_WORDS.start, language) === ENGLISH;
  return startSaid(words, key ? timeZone.replace(/_/g, " ") : zoneSaid(zones, timeZone), language);
}

/**
 * What is chosen under the calendar, and what stands in its way when something does (`why`, a finished sentence):
 * "Monday, December 21, 3:00 PM, for 30 minutes." `begun` is the day and the minute of the day on the clock of her
 * calendar's time zone, `length` the call's length: its minutes, and its words as the reader's list of lengths
 * shows them. The day, the time and the length are written in English while the sentence still waits for its
 * translation (`sentenceLanguage`); `own` is what the browser or the phone calls its own language, as for
 * `plainDaySaid`.
 */
export function chosenSaid(words: Pick<KeptTimeWords, "chosen" | "chosenStopped">, begun: { day: string; minute: number }, length: { minutes: number; said: string }, why: string | null, language: Language, own?: string | null): string {
  const inside = why === null ? sentenceLanguage(words.chosen, KEPT_TIME_WORDS.chosen, language) : sentenceLanguage(words.chosenStopped, KEPT_TIME_WORDS.chosenStopped, language);
  const values = { day: plainDaySaid(begun.day, "weekdayLong", inside, own), clock: clockTimeSaid(begun.minute, inside, own), length: inside === language ? length.said : lengthSaid(LENGTH_WORDS, length.minutes, ENGLISH) };
  return why === null ? say(words.chosen, values, language) : say(words.chosenStopped, { ...values, why }, language);
}
