/**
 * The calendar on which a host chooses the time she keeps for one person (plans/97-keep-a-time-on-a-calendar.md):
 * the small rules of its one block, shared by the website's piece (src/components/keep-time.tsx) and the phone app's.
 * Nothing here decides whether a time can be kept: `keepTime` on the server does, when she presses "Keep this time".
 * What these rules say about "taken" and "too soon" is a hint, read from what the page was sent.
 *
 * Everything is on the clock of her calendar's time zone: a day ("2026-12-10") and a minute of that day. The typed
 * field holds the same thing in one piece, "2026-12-10T15:00", which the server reads in that time zone.
 */
import { addDays } from "./calendar";
import { HOURS_GRID, snapped } from "./hours-draft";

/** Where the block starts: a day and a minute of that day. */
export type KeepStart = { day: string; minute: number };
/** A stretch of one day on the clock, as `segmentsOf` hands them out. */
export type DayPart = { day: string; from: number; to: number };

/** "2026-12-10T15:00" (seconds, if any, are left out) → the day and the minute; null for anything else. */
export function startOfField(typed: string): KeepStart | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(typed.trim());
  if (!match || Number(match[2]) > 23 || Number(match[3]) > 59) return null;
  return { day: match[1], minute: Number(match[2]) * 60 + Number(match[3]) };
}

/** The day and the minute → "2026-12-10T15:00", as the field holds it. */
export function fieldOfStart(start: KeepStart): string {
  return `${start.day}T${String(Math.floor(start.minute / 60)).padStart(2, "0")}:${String(start.minute % 60).padStart(2, "0")}`;
}

/** The start a press or a drag gives: brought to the grid's step, and inside the day (the last start is a step before midnight). */
export function startAt(minute: number): number {
  return Math.min(1440 - HOURS_GRID.stepMinutes, snapped(minute));
}

/** The start under a press on empty time: the step at or before it, as a tap on the calendar of hours. */
export function startPressed(minute: number): number {
  const step = HOURS_GRID.stepMinutes;
  return Math.min(1440 - step, Math.max(0, Math.floor(minute / step) * step));
}

/**
 * Where a stretch of minutes counted from the start is drawn: on the start's own day, and on in the next day for
 * what runs past midnight (a call at 11:45 PM, or the break after a late call).
 */
export function partsOf(start: KeepStart, from: number, to: number): DayPart[] {
  const first = start.minute + from;
  const last = start.minute + to;
  const parts: DayPart[] = [];
  if (first < 1440) parts.push({ day: start.day, from: first, to: Math.min(1440, last) });
  if (last > 1440) parts.push({ day: addDays(start.day, 1), from: Math.max(0, first - 1440), to: last - 1440 });
  return parts.filter((part) => part.to > part.from);
}

/**
 * Whether a call of so many minutes from this start, with the break after it, touches something she is taken for.
 * On the clock: a stretch that runs past midnight is also held against the next day's parts.
 */
export function touchesTaken(start: KeepStart, minutes: number, taken: DayPart[]): boolean {
  const until = start.minute + minutes;
  const next = addDays(start.day, 1);
  return taken.some((part) => (part.day === start.day && part.from < until && part.to > start.minute) || (part.day === next && until > 1440 && part.from < until - 1440));
}

/** Whether a start lies before another on the clock. */
export function isBefore(start: KeepStart, other: KeepStart): boolean {
  return start.day < other.day || (start.day === other.day && start.minute < other.minute);
}
