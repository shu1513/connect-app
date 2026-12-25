/**
 * "Available hours": a host's page of her hours, her time off and her choices (her calendar's time zone, the call
 * lengths she offers, how soon and how far ahead she can be booked, the break after a call), in a person's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3l). The website's page, the door for the phone apps
 * and the apps' own screen all say them from here.
 *
 * NOT here: the calendar she paints her hours on and the people who wait (piece 3m), a time kept for one person and
 * the step "Fewer hours: what happens to my members" (piece 3n). What a save is refused with is the area
 * "hours-refusals", and what a save means for calls that are already booked is the area "hours-terms"
 * (src/lib/booking/hours-refusals.ts, hours-terms.ts): the server says both, and the apps do not carry them. Nor
 * "← Hosting" at the top of the website's page: it stands once, in the area that had it first (the yearly
 * statement's, which only the website reads).
 *
 * A day's name, a time of day and a time zone's name are never written here: the writers of ./day-names.ts,
 * ./time-words.ts and ./zone-list.ts put them into the blanks, in the language of the sentence they stand in.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { sentenceLanguage, weekdaySaid } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { LIST_WORDS, listSaid, type ListWords } from "./list-words";
import { partsOf, say, sayPart } from "./say";
import { clockSaid, type TimeWords } from "./time-words";
import { type ZONE_WORDS, zoneSaid } from "./zone-list";

export const HOURS_WORDS = {
  /**
   * The page of her hours: "Available hours" since the founder renamed it (7 December 2026, plans/94); before that "Hours and
   * time off". "My calendar" names one thing only: the calendar of calls on the home page (plans/75-easier-to-use.md, choice S).
   */
  title: "Available hours",
  noHours: "You have no hours yet, so nobody can book you.",

  // Her weekly hours as a list with a form: what a phone app installed before the calendar she paints on (plans/94)
  // still draws. The calendar says the same words from here, on the website and in the apps: "Members only" (who can
  // book a block, and the key), "Change these hours" (the box of a block), "Day", "From", "To" and the line about
  // midnight (in that box), "Add hours" (the button under the calendar).
  hoursTitle: "My weekly hours",
  membersOnly: "Members only",
  remove: "Remove",
  change: "Change these hours",
  day: "Day",
  from: "From",
  to: "To",
  save: "Save",
  addHours: "Add hours",
  midnight: 'To end at midnight, enter 00:00 as the "to" time.',
  /** One stretch of her week in that list, and in the calendar's plain lines before it is drawn: "Monday, 6:30 PM to midnight". */
  hoursLine: "{day}, {from} to {to}",
  /** `{zone}`: the zone's key with spaces to an English reader, as it always was ("America/New York"); its plain name to every other. */
  zoneLine: "Times are in your calendar's time zone ({zone}). They stay the same for you when the clocks change.",

  // Calls and requests she has as a customer close her own page too (plans/42).
  ownTitle: "Taken by my own bookings",
  /** The marked stretch is the link to that request on the website; the three moments are written in her calendar's time zone. */
  ownRequest: "<when>{from} to {to}</when>: your request to {host}, waiting for an answer. You can be booked again from {again}.",
  ownCall: "<when>{from} to {to}</when>: your call with {host}. You can be booked again from {again}.",

  /** The heading of the part, and the words on the grey band of a time off on the calendar she paints on, with its look in the key. */
  offTitle: "Time off",
  /** One time off in the list: when it starts and when it ends, two dated moments. */
  offLine: "{from} to {to}",
  addOff: "Add time off",

  choicesTitle: "My choices",
  zoneLabel: "Calendar time zone",
  /**
   * Her call lengths (plans/146-three-typed-call-lengths.md): one to three, each typed as minutes, with the price of
   * such a call beside it. `shortest` and `longest` are the labels of two lists in a phone app installed before
   * 18 December 2026.
   */
  lengthsLabel: "Call lengths",
  lengthsMinutes: "Minutes",
  lengthsPrice: "Price",
  addLength: "Add length",
  removeLength: "Remove this length",
  shortest: "Shortest call",
  longest: "Longest call",
  // (Until 18 December 2026 this was "Shortest notice" with a grey sentence under it. The founder: a heading that says it, and no sentence.)
  noticeLabel: "How soon before a call it can be booked",
  horizonLabel: "How far ahead I can be booked",
  breakLabel: "Break after each call",

  // What a step answers when it is done, where that says nothing about calls that are already booked (those are in "hours-terms").
  hoursAdded: "Those hours were added.",
  hoursAddedMembers: "Those hours were added, for your members only.",
  /** The same for several days at once (plans/75-easier-to-use.md, Part 5a). `{days}`: "Monday, Wednesday and Friday". */
  hoursAddedOn: "Those hours were added on {days}.",
  hoursAddedOnMembers: "Those hours were added on {days}, for your members only.",
  offRemoved: "That time off was removed.",

  /** Said at the top of the apps' screen to a host whose account is paused: she can read her hours and change none. */
  paused: "Your account is paused, so your calendar cannot be changed at the moment.",

  /** What only the phone apps say, on their own screen of her hours. */
  app: {
    /** Said when a step's answer cannot be read, or never came: it may have been done or not. */
    notKnown: "We could not tell whether that was done. Look at what the screen shows now before you try again.",
    /** One of her choices as it stands: "Break after each call: 5 minutes". */
    chosen: "{label}: {value}",
    change: "Change",
    /** What a screen reader says for "Change": it names what is changed. `{what}` is the choice's label. */
    changeNamed: "Change ({what})",
    /** The link under one time off. `{what}`: its two moments. */
    removeNamed: "Remove ({what})",
    notSaved: "Not saved yet.",
    // The two answers to the question asked when she leaves with hours that are not saved.
    stay: "Stay",
    leave: "Leave",
  },
} as const;
export type HoursWords = typeof HOURS_WORDS;

/**
 * Hours added: for one day the plain sentence, for several the days by name, "Those hours were added on Monday,
 * Wednesday and Friday." `lists`: the area "lists" in the reader's language. The days are named in the language the
 * sentence is said in: English while it waits for its translation.
 */
export function hoursAddedSaid(words: Pick<HoursWords, "hoursAdded" | "hoursAddedMembers" | "hoursAddedOn" | "hoursAddedOnMembers">, lists: ListWords, weekdays: readonly number[], membersOnly: boolean, language: Language): string {
  if (weekdays.length < 2) return membersOnly ? words.hoursAddedMembers : words.hoursAdded;
  const name = membersOnly ? "hoursAddedOnMembers" : "hoursAddedOn";
  const into = sentenceLanguage(words[name], HOURS_WORDS[name], language);
  const days = listSaid(into === ENGLISH ? LIST_WORDS : lists, weekdays.map((weekday) => weekdaySaid(weekday, "long", into)), into);
  return say(words[name], { days }, language);
}

/**
 * One stretch of her week: "Monday, 6:30 PM to midnight". `time`: the area "time" in the reader's language, for the
 * end of a day. `own`: what the browser or the phone calls its own language, for a screen that writes the hours
 * itself (`clockSaid`, ./time-words.ts); the server leaves it out.
 */
export function hoursLineSaid(words: Pick<HoursWords, "hoursLine">, time: Pick<TimeWords, "midnight">, hours: { weekday: number; startMinute: number; endMinute: number }, language: Language, own?: string | null): string {
  const into = sentenceLanguage(words.hoursLine, HOURS_WORDS.hoursLine, language);
  // (An English sentence takes the English word for the end of a day, as it takes the English day.)
  const clock = (minutes: number) => clockSaid(into === ENGLISH ? { midnight: "midnight" } : time, minutes, into, own);
  return say(words.hoursLine, { day: weekdaySaid(hours.weekday, "long", into) || "?", from: clock(hours.startMinute), to: clock(hours.endMinute) }, language);
}

/**
 * "Times are in your calendar's time zone (…)." An English reader is shown the zone's key with spaces, as she always
 * was ("America/New York"); a reader of another language its plain name, "Pacific Time (Los Angeles)" in her words
 * (plans/171, part 3, piece 3a: the rule for a zone where a key shows). `zones`: the area "zones" in her language.
 */
export function zoneLineSaid(words: Pick<HoursWords, "zoneLine">, zones: typeof ZONE_WORDS, timeZone: string, language: Language): string {
  return say(words.zoneLine, { zone: language === ENGLISH ? timeZone.replace(/_/g, " ") : zoneSaid(zones, timeZone) }, language);
}

/** One of her own bookings that takes her time: the moments it runs from and to, and from when she can be booked again. */
export type OwnBooking = { startsAt: Date; endsAt: Date; freeAgainAt: Date; hostName: string; waiting: boolean };

/**
 * That booking's line, cut at its mark: the words, and the stretch that the website draws as a link. `written`
 * writes a moment in her calendar's time zone, in the language it is handed (src/lib/booking/calendar.ts, `inZone`):
 * the language of the sentence, so English while the sentence waits for its translation.
 */
export function ownLineParts(words: Pick<HoursWords, "ownRequest" | "ownCall">, own: OwnBooking, language: Language, written: (moment: Date, language: Language) => string): Array<string | { link: string }> {
  const name = own.waiting ? "ownRequest" : "ownCall";
  const into = sentenceLanguage(words[name], HOURS_WORDS[name], language);
  const values = { from: written(own.startsAt, into), to: written(own.endsAt, into), host: own.hostName, again: written(own.freeAgainAt, into) };
  // The mark is cut first and the blanks are filled after, part by part: a host's name that holds a mark stays the letters it is.
  return partsOf(words[name]).map((part) => (typeof part === "string" ? sayPart(part, values, language, words[name]) : { link: sayPart(part.text, values, language, words[name]) }));
}

/** The same line as plain words, as the phone apps are sent it. */
export function ownLineSaid(words: Pick<HoursWords, "ownRequest" | "ownCall">, own: OwnBooking, language: Language, written: (moment: Date, language: Language) => string): string {
  return ownLineParts(words, own, language, written).map((part) => (typeof part === "string" ? part : part.link)).join("");
}

/** One time off: "Sat, Dec 12, 2026, 9:00 AM to Sun, Dec 13, 2026, 9:00 AM". `written`: as for `ownLineParts`. */
export function offLineSaid(words: Pick<HoursWords, "offLine">, off: { startsAt: Date; endsAt: Date }, language: Language, written: (moment: Date, language: Language) => string): string {
  const into = sentenceLanguage(words.offLine, HOURS_WORDS.offLine, language);
  return say(words.offLine, { from: written(off.startsAt, into), to: written(off.endsAt, into) }, language);
}
