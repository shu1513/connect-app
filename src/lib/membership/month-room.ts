/**
 * The hours that really stand on a host's calendar in one member's month
 * (plans/191-members-when-dates-are-taken-off.md, rule 1).
 *
 * Maya is open every Friday from 3:00 PM to 5:00 PM. She takes Friday, January 15 off. Sam's next month runs from
 * January 10 to February 9: its Fridays are January 15, 22, 29 and February 5, and without the 15th they hold
 * 6 hours, not 8. That number is what this file counts: date by date, a date with its own hours with those (a date
 * taken off with nothing), every other date with her usual week. The month is counted from the minute it starts to
 * the minute it ends: hours of its first day that had passed when it started count nothing.
 *
 * Plain rules only: no database, no clock of its own.
 */
import { Temporal } from "@js-temporal/polyfill";
import { monthEnd, type WeeklyStretch } from "./rules";

/** A date with its own hours, as the calendar keeps it: an empty list is a date taken off. */
export type OwnDate = { day: string; hours: ReadonlyArray<{ startMinute: number; endMinute: number }> };

const zoned = (moment: Date, timeZone: string): Temporal.ZonedDateTime => Temporal.Instant.fromEpochMilliseconds(moment.getTime()).toZonedDateTimeISO(timeZone);

/** A month on her calendar: the date and the minute of the day it starts at, and the date and the minute it ends at, in her time zone. */
export type MonthSpan = { first: string; firstMinute: number; end: string; endMinute: number };

/** The month that starts at `startsAt` (one calendar month, rules.ts `monthEnd`), as dates and minutes of the day in the host's time zone. */
export function monthSpan(startsAt: Date, timeZone: string): MonthSpan {
  const from = zoned(startsAt, timeZone);
  const to = zoned(monthEnd(startsAt), timeZone);
  return { first: from.toPlainDate().toString(), firstMinute: from.hour * 60 + from.minute, end: to.toPlainDate().toString(), endMinute: to.hour * 60 + to.minute };
}

/**
 * The dates a screen names for that month: from the day it starts to the day before it ends (a month that starts on
 * January 10 ends on February 10: "between January 10 and February 9").
 */
export function monthDates(startsAt: Date, timeZone: string): { first: string; last: string } {
  const span = monthSpan(startsAt, timeZone);
  const last = Temporal.PlainDate.from(span.end).subtract({ days: 1 });
  // Never an empty stretch, whatever a clock change does to the two days.
  return { first: span.first, last: (Temporal.PlainDate.compare(last, Temporal.PlainDate.from(span.first)) < 0 ? span.first : last.toString()) };
}

/** What one day's stretches hold between two minutes of that day: joined, so two that overlap are not counted twice. */
function minutesOfDay(stretches: ReadonlyArray<{ startMinute: number; endMinute: number }>, from = 0, to = 1440): number {
  let minutes = 0;
  let coveredUntil = from;
  for (const stretch of [...stretches].sort((a, b) => a.startMinute - b.startMinute)) {
    const start = Math.max(stretch.startMinute, coveredUntil);
    const end = Math.min(stretch.endMinute, to);
    if (end > start) {
      minutes += end - start;
      coveredUntil = end;
    }
  }
  return minutes;
}

/**
 * The minutes that stand on her calendar in that month, measured by the clock as her usual week is: from the
 * minute it starts on its first day to the minute it ends on its last. `weekday` is 1 (Monday) to 7 (Sunday).
 */
export function minutesInMonth(weekly: ReadonlyArray<WeeklyStretch>, own: ReadonlyArray<OwnDate>, span: MonthSpan): number {
  const ownHours = new Map(own.map((date) => [date.day, date.hours]));
  const end = Temporal.PlainDate.from(span.end);
  let minutes = 0;
  for (let date = Temporal.PlainDate.from(span.first); Temporal.PlainDate.compare(date, end) <= 0; date = date.add({ days: 1 })) {
    const day = date.toString();
    const stretches = ownHours.get(day) ?? weekly.filter((stretch) => stretch.weekday === date.dayOfWeek);
    minutes += minutesOfDay(stretches, day === span.first ? span.firstMinute : 0, day === span.end ? span.endMinute : 1440);
  }
  return minutes;
}
