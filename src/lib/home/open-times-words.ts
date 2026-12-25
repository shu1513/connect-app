/**
 * What the month calendar of a host's open times says (plans/70-open-times-calendar.md), on the website and in
 * the phone apps, in a person's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2e):
 * the line that names the time zone, the two arrows, what a screen reader is told about a day and a time, the
 * three parts of a long day, and the few words under the times. The names of days and months are not here: the
 * reader's own device writes them. The names of the time zones are the area "zones".
 *
 * A calendar of its own area, because several screens draw it: her page, "Next call with …", the times she
 * proposed, a member's calendar.
 *
 * Sentences only. In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { say } from "./say";
import { ZONE_WORDS, zoneName } from "./zone-list";

export const OPEN_TIMES_WORDS = {
  /** Until the browser has said its time zone, no calendar can be drawn. */
  loading: "Loading the open times…",
  /** Over the calendar: "Time zone: Pacific Time (Los Angeles)". */
  zone: "Time zone: {zone}",
  /** The same where some times carry a star: what the star means follows, in the words of the screen that marks them. */
  zoneMarked: "Time zone: {zone}. ★ {mark}",
  /** On a host's page on the website the zone is a list to choose from: it stands where the mark is. */
  zoneChoice: "Time zone: <zone></zone>",
  zoneChoiceMarked: "Time zone: <zone></zone>. ★ {mark}",
  /** In the phone apps the line opens the list: what a screen reader says of it while the list is closed, and while it is open. */
  zoneChange: "Time zone: {zone}. Change",
  zoneClose: "Time zone: {zone}. Close the list",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  /** What a screen reader says of one day: "Tuesday, December 1, no open times". The device writes the day. */
  dayNone: "{day}, no open times",
  dayNoneToday: "{day}, no open times, today",
  dayOpen: "{day}, {count, plural, one {# open time} other {# open times}}",
  dayOpenToday: "{day}, {count, plural, one {# open time} other {# open times}}, today",
  /** A day with many times has them under three headings. (The code knows the parts by these English names; here is what a person reads.) */
  parts: { Morning: "Morning", Afternoon: "Afternoon", Evening: "Evening" },
  /** A heading whose times are folded away says how many it holds: "Morning · 9 times". */
  partFolded: "{part} · {count, plural, one {# time} other {# times}}",
  /** What a screen reader says of one time: its day, and the time. With a star, also what the star means. */
  time: "{day}, {time}",
  timeMarked: "{day}, {time}, {mark}",
  /** Said to a screen reader once a time is pressed: what appeared under the times. `button`: the words of the button that goes on ("Reserve"). */
  chosenRequest: "{time} chosen. The request is under the times.",
  chosenButton: "{time} chosen. {button} is under the times.",
  /** Under the times, while the box for the time that was just pressed is on its way. */
  oneMoment: "One moment…",
  /** What a screen reader says of the button that goes on with the chosen time: "Reserve: Tuesday, December 1, 6:00 PM". */
  goOn: "{button}: {day}, {time}",
  goOnMarked: "{button}: {day}, {time}, {mark}",
  /** One rare case: a month with no open day between two that have some. The device writes the month. */
  noneInMonth: "No open times in {month}.",
} as const;

/** The calendar's words as one screen says them: its reader's language, this area, and the names of the time zones. */
export type OpenTimesSaid = { language: Language; times: typeof OPEN_TIMES_WORDS; zones: typeof ZONE_WORDS };

/** For a screen whose own sentences have not been moved yet (plans/171): the calendar in English, as the rest of that screen. */
export const OPEN_TIMES_ENGLISH: OpenTimesSaid = { language: ENGLISH, times: OPEN_TIMES_WORDS, zones: ZONE_WORDS };

/**
 * The line that names the time zone, as plain words: "Time zone: Pacific Time (Los Angeles)", and with what a
 * star means after it where some times carry one.
 */
export function zoneLineSaid(words: typeof OPEN_TIMES_WORDS, zone: string, mark: string | null, language: string): string {
  return mark ? say(words.zoneMarked, { zone, mark }, language) : say(words.zone, { zone }, language);
}

/**
 * The zone words a zone's name is written with INSIDE one of these sentences: the reader's, or English while
 * that sentence still waits for its translation, so nobody reads "Time zone: Westeuropa (London, Dublin, Lissabon)".
 */
export const zonesInside = (words: typeof OPEN_TIMES_WORDS, name: "zone" | "zoneMarked" | "zoneChange" | "zoneClose", zones: typeof ZONE_WORDS, language: string): typeof ZONE_WORDS =>
  sentenceLanguage(words[name], OPEN_TIMES_WORDS[name], language as Language) === language ? zones : ZONE_WORDS;

/** The same line from the zone itself: its name is written as the line's language writes it. `own`: the reader's own zone, as `zoneName` takes it. */
export function zoneLineNamed(words: typeof OPEN_TIMES_WORDS, zones: typeof ZONE_WORDS, zone: string, own: string | null, mark: string | null, language: string): string {
  return zoneLineSaid(words, zoneName(zonesInside(words, mark ? "zoneMarked" : "zone", zones, language), zone, own), mark, language);
}

/** What a screen reader says of one day of the calendar. */
export function daySaid(words: typeof OPEN_TIMES_WORDS, day: string, count: number, today: boolean, language: string): string {
  if (count === 0) return say(today ? words.dayNoneToday : words.dayNone, { day }, language);
  return say(today ? words.dayOpenToday : words.dayOpen, { day, count }, language);
}

/** What a screen reader says of one time: its day, and the time. `mark`: what its star means, or null. */
export function timeSaid(words: typeof OPEN_TIMES_WORDS, day: string, time: string, mark: string | null, language: string): string {
  return mark ? say(words.timeMarked, { day, time, mark }, language) : say(words.time, { day, time }, language);
}

/** What a screen reader says of the button that goes on with the chosen time. */
export function goOnSaid(words: typeof OPEN_TIMES_WORDS, button: string, day: string, time: string, mark: string | null, language: string): string {
  return mark ? say(words.goOnMarked, { button, day, time, mark }, language) : say(words.goOn, { button, day, time }, language);
}

/** Said once a time is pressed. `button`: the words of the button that appeared, or null where the request itself did. */
export function chosenSaid(words: typeof OPEN_TIMES_WORDS, time: string, button: string | null, language: string): string {
  return button === null ? say(words.chosenRequest, { time }, language) : say(words.chosenButton, { time, button }, language);
}
