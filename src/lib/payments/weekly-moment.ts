/**
 * A host's weekly moment (plans/209-paid-automatically-every-week.md, decision 1): Tuesday at 4:00 AM in her
 * account's time zone; with none saved, or one this machine does not know, New York time (the app's usual
 * fallback, `zoneFor` in src/lib/booking/emails.ts).
 *
 * Hana lives in Los Angeles. On Thursday her latest weekly moment is the Tuesday before, 4:00 AM Los Angeles
 * time, and the week is named by that Tuesday's calendar date, "2027-01-12". The date, not the moment, names the
 * week: if she moves her account to Tokyo on Wednesday, her latest Tuesday 4:00 AM is another moment and still
 * the same date, so one Tuesday is one week in any zone.
 *
 * The days the clocks change are the zone's own matter: 4:00 AM stays 4:00 AM on the clock.
 *
 * Before the start day there is no weekly moment at all, and while no start day is set nothing is ever sent
 * (part B of the plan builds the weekly payment; part C sets the day).
 *
 * Plain rules: no database and no network.
 */
import { Temporal } from "@js-temporal/polyfill";

/** Tuesday, counted as the calendar does: Monday is 1. */
export const WEEKLY_WEEKDAY = 2;
/** 4:00 AM on her own clock. */
export const WEEKLY_HOUR = 4;
/** The zone of a host with none saved. */
export const WEEKLY_FALLBACK_ZONE = "America/New_York";
/**
 * The first calendar date a weekly payment can be for, written "2027-02-02". A Tuesday before it has no weekly
 * payment. Null: the weekly payment is not switched on, and nothing is sent.
 */
export const WEEKLY_START_DAY: string | null = null;

/** Her latest weekly moment: the exact moment, and the calendar date of that Tuesday in her zone ("2027-01-12"). */
export type WeeklyMoment = { at: Date; weekOf: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The zone her weekly moment is worked out in: her own, or New York's when she has none or it is not a zone this machine knows. */
export function weeklyZone(timeZone: string | null | undefined): string {
  if (!timeZone) return WEEKLY_FALLBACK_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return WEEKLY_FALLBACK_ZONE;
  }
}

/** 4:00 AM on that date in that zone, as an exact moment. */
function momentOn(day: Temporal.PlainDate, zone: string): Date {
  return new Date(day.toZonedDateTime({ timeZone: zone, plainTime: new Temporal.PlainTime(WEEKLY_HOUR) }).epochMilliseconds);
}

/**
 * The latest Tuesday 4:00 AM in her zone that is not after `now` (at 4:00 AM exactly it is that Tuesday's). Null
 * while no start day is set, and when that Tuesday is before the start day: a helper that was down for two
 * Tuesdays finds the second one, and there is one payment of what has gathered.
 */
export function latestWeeklyMoment(timeZone: string | null | undefined, now: Date, startDay: string | null = WEEKLY_START_DAY): WeeklyMoment | null {
  if (startDay === null || !DAY.test(startDay)) return null;
  const zone = weeklyZone(timeZone);
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(zone).toPlainDate();
  let day = today.subtract({ days: (today.dayOfWeek - WEEKLY_WEEKDAY + 7) % 7 });
  // Tuesday before 4:00 AM: her latest moment is last week's.
  if (momentOn(day, zone).getTime() > now.getTime()) day = day.subtract({ days: 7 });
  if (day.toString() < startDay) return null;
  return { at: momentOn(day, zone), weekOf: day.toString() };
}

/**
 * Whether a week is over: her next Tuesday 4:00 AM has come. A weekly try that was written down for a week and
 * not run before then is ended without sending (the new week has its own).
 */
export function weekIsOver(weekOf: string, timeZone: string | null | undefined, now: Date): boolean {
  if (!DAY.test(weekOf)) return true;
  return momentOn(Temporal.PlainDate.from(weekOf).add({ days: 7 }), weeklyZone(timeZone)).getTime() <= now.getTime();
}
