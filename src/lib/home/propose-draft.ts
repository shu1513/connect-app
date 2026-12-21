import { addDays, minuteOfDay } from "./calendar";
import { clockField, HOURS_GRID, tappedBlock } from "./hours-draft";
import { dayOf } from "./rules";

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
 * Asked in the phone apps before a screen with marked times, or a typed note, is left without sending
 * (plans/156-propose-in-its-own-box.md): the screen goes, and what was marked with it. (On the website the form is
 * in a box that keeps what was marked, so nothing is asked there.)
 */
export const UNSENT_WORDS = { title: "Leave without sending?", words: "The times you marked will be lost.", stay: "Stay", leave: "Leave" } as const;
