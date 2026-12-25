import { addDays, minuteOfDay } from "./calendar";
import { type DayForm, plainDaySaid, sentenceLanguage } from "./day-names";
import { clockField, HOURS_GRID, tappedBlock } from "./hours-draft";
import { ENGLISH, type Language } from "./languages";
import { dayOf } from "./rules";
import { say } from "./say";
import { clockSaid, TIME_WORDS, type TimeWords } from "./time-words";

/**
 * The times a person marks on the calendar of "Propose another time" (plans/131-propose-all-free-times.md), before
 * anything is sent: the rules the website's form and the phone app's form share. Nothing here decides what can be
 * proposed; the server does, when the times are sent (`proposeTimes`, `proposeForCall`).
 */

/** One marked time: a stretch of one day, in minutes of that day on the clock of the calendar's time zone. */
export type Marked = { day: string; from: number; to: number };

/** The stretches with one more put in: those of the same day that touch it become one with it. In order of time. */
export function withMarked(all: Marked[], one: Marked): Marked[] {
  let { from, to } = one;
  const rest = all.filter((other) => {
    if (other.day !== one.day || other.to < from || other.from > to) return true;
    from = Math.min(from, other.from);
    to = Math.max(to, other.to);
    return false;
  });
  return [...rest, { day: one.day, from, to }].sort((a, b) => (a.day === b.day ? a.from - b.from : a.day < b.day ? -1 : 1));
}

/** What is sent for one stretch: its start and its end as they would be typed ("2027-01-06T14:00"). An end at midnight is the next day's first minute. */
export function fieldsOf(one: Marked): { start: string; end: string } {
  return { start: `${one.day}T${clockField(one.from)}`, end: `${one.to >= 1440 ? addDays(one.day, 1) : one.day}T${clockField(one.to)}` };
}

/** The first and the last moment a marked time can hold, as days and minutes on the calendar's clock, and how long the call is. */
export type MarkLimits = { earliest: { day: string; minute: number }; latestDay: string; latestMinute: number; minutes: number };

/** The limits from the two moments the server names: the earliest start (rounded up to the grid's step) and the last moment that can be booked. */
export function markLimits(earliest: string, latest: string, timeZone: string, minutes: number): MarkLimits {
  const first = new Date(earliest);
  const last = new Date(latest);
  return {
    earliest: { day: dayOf(first, timeZone), minute: Math.ceil(minuteOfDay(first, timeZone) / HOURS_GRID.stepMinutes) * HOURS_GRID.stepMinutes },
    latestDay: dayOf(last, timeZone),
    latestMinute: minuteOfDay(last, timeZone),
    minutes,
  };
}

/** Whether anything can be marked on this day at all. */
export const canMarkDay = (day: string, limits: MarkLimits): boolean => day >= limits.earliest.day && day <= limits.latestDay;

/**
 * A stretch cut to what can really be chosen: not before the earliest start, not past the last moment, and from a
 * whole quarter of an hour (a typed "10:05" becomes 10:15, as the server will read it: a call starts on one). Null
 * when what is left is too short for the call (or not a time at all): the list under the calendar never shows a
 * time the other person would not get.
 */
export function cutToLimits(one: Marked, limits: MarkLimits): Marked | null {
  const begin = Math.ceil(one.from / HOURS_GRID.stepMinutes) * HOURS_GRID.stepMinutes;
  const from = one.day === limits.earliest.day ? Math.max(begin, limits.earliest.minute) : begin;
  const to = one.day === limits.latestDay ? Math.min(one.to, limits.latestMinute) : one.to;
  if (!canMarkDay(one.day, limits) || !(to - from >= limits.minutes)) return null;
  return { day: one.day, from, to };
}

/** What a tap marks: an hour from the quarter of an hour at or before the tap, or as long as the call if that is longer. */
export function tappedMark(day: string, minute: number, minutes: number): Marked {
  const hour = tappedBlock(minute);
  return { day, from: hour.startMinute, to: Math.max(hour.endMinute, Math.min(1440, hour.startMinute + minutes)) };
}

/**
 * What the form of "Propose another time" says by itself, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p; the area "propose-form"): the line of one marked
 * time, the question before a screen with marked times is left, and what the apps' three screens say when they
 * have nothing from the server to show. Everything else on these screens is the server's to say (the areas
 * "proposal" and "move-call", src/lib/booking/proposal-words.ts).
 *
 * Sentences only. Not here, because each stands once: "Leave" (the area "room"), "The three days before" and "The
 * three days after" (the area "home-calendar").
 */
export const PROPOSE_FORM_WORDS = {
  /** Under the calendar: one line for each marked time, "Monday, December 21, 9:00 AM to 10:00 AM". The device writes the day and the two times. */
  extraLine: "{day}, {from} to {to}",
  /**
   * Asked in the phone apps before a screen with marked times, or a typed note, is left without sending
   * (plans/156-propose-in-its-own-box.md): the screen goes, and what was marked with it. (On the website the form is
   * in a box that keeps what was marked, so nothing is asked there.)
   */
  unsentTitle: "Leave without sending?",
  unsentWords: "The times you marked will be lost.",
  unsentStay: "Stay",
  /** A screen of the apps that was opened without the id of what it is about. */
  pageNotFound: "This page could not be found.",
  /** The apps' form on a request, where the server sent neither calendar. */
  calendarNotLoaded: "Your calendar could not be loaded. Please try again.",
} as const;
export type ProposeFormWords = typeof PROPOSE_FORM_WORDS;

/**
 * One marked time as its line under the calendar says it. `form`: the day written out ("Monday, December 21") or
 * short enough for one line on a phone ("Sat, Dec 19"). The day and the two times follow the sentence: while it
 * still waits in English for its translation they are English too (`sentenceLanguage`), midnight included.
 * `own`: what the browser or the phone calls its own language, as for `plainDaySaid`.
 */
export function markedLineSaid(words: Pick<ProposeFormWords, "extraLine">, time: Pick<TimeWords, "midnight">, one: Marked, form: Extract<DayForm, "weekdayLong" | "weekdayShort">, language: Language, own?: string | null): string {
  const inside = sentenceLanguage(words.extraLine, PROPOSE_FORM_WORDS.extraLine, language);
  const clock = (minutes: number) => clockSaid(inside === ENGLISH ? TIME_WORDS : time, minutes, inside, own);
  return say(words.extraLine, { day: plainDaySaid(one.day, form, inside, own), from: clock(one.from), to: clock(one.to) }, language);
}
