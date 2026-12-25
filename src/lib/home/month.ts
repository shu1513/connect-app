/**
 * The rules of the month calendar of a host's open times that are plain logic
 * (plans/70-open-times-calendar.md): which day a time falls on, the weeks of a month, which months
 * the arrows reach, and which day is chosen. No database, and nothing that only a browser or only
 * a server has: the time zone and the first day of the week are handed in.
 *
 * A day is written "2026-12-11" and a month "2026-12", so both sort as plain words.
 */
// (From this folder, which the phone app's bundler reads: never from a file outside it. See mobile/metro.config.js.)
import { minuteOfDay, weekdayOf } from "./calendar";
import type { OPEN_TIMES_WORDS } from "./open-times-words";
import { dayOf } from "./rules";
import { say } from "./say";

/** The days that have open times, the earliest first, each with its times in order. */
export type OpenDays = Array<{ day: string; starts: string[] }>;

/** What the calendar shows: a month, and the chosen day in it. No day in a month without open times. */
export type Shown = { month: string; day: string | null };

/**
 * The open times grouped by the day each falls on in a time zone (choice C). A time that is late
 * on Monday in Los Angeles is on Tuesday in New York.
 */
export function openDays(starts: string[], timeZone: string): OpenDays {
  const sorted = [...starts].sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
  const days: OpenDays = [];
  for (const iso of sorted) {
    const day = dayOf(new Date(iso), timeZone);
    const last = days[days.length - 1];
    if (last?.day === day) last.starts.push(iso);
    else days.push({ day, starts: [iso] });
  }
  return days;
}

/** A day with more times than this has them under "Morning", "Afternoon" and "Evening" (plans/75-easier-to-use.md, choice F). */
export const TIMES_WITHOUT_HEADINGS = 8;

/** The part of the day a time is in, in a time zone: morning before noon, afternoon from noon, evening from 5 PM. */
export function partOfDay(iso: string, timeZone: string): "Morning" | "Afternoon" | "Evening" {
  const minute = minuteOfDay(new Date(iso), timeZone);
  return minute < 12 * 60 ? "Morning" : minute < 17 * 60 ? "Afternoon" : "Evening";
}

/**
 * A day's times as they are drawn (choice F): with eight or fewer, one group with no heading; with
 * more, a group for each part of the day that has times, in the order of the day. Every time is in
 * exactly one group: nothing is folded or left out.
 */
export function timesInParts(starts: string[], timeZone: string): Array<{ heading: string | null; starts: string[] }> {
  if (starts.length <= TIMES_WITHOUT_HEADINGS) return starts.length ? [{ heading: null, starts }] : [];
  const parts: Array<{ heading: string | null; starts: string[] }> = [];
  for (const heading of ["Morning", "Afternoon", "Evening"] as const) {
    const inPart = starts.filter((iso) => partOfDay(iso, timeZone) === heading);
    if (inPart.length) parts.push({ heading, starts: inPart });
  }
  return parts;
}

/**
 * "Morning", "Afternoon" and "Evening" can each be folded away with a press on the heading, and brought back with
 * another (the founder, 23 December 2026: "make the Morning, afternoon, Evening collapsible", "but default is still
 * uncollapsed"). Every day opens with all of them open. What is folded stays folded while the person goes from day
 * to day. A folded heading says how many times it holds: "Morning · 9 times".
 *
 * `heading` is the part's name as the code knows it ("Morning", from `partOfDay`); what a person reads is looked
 * up in `words`, the area "open-times" in the reader's language (plans/171, piece 2e).
 */
export function partHeadingWords(words: typeof OPEN_TIMES_WORDS, heading: string, count: number, folded: boolean, language: string): string {
  const part = Object.hasOwn(words.parts, heading) ? words.parts[heading as keyof typeof words.parts] : heading;
  return folded ? say(words.partFolded, { part, count }, language) : part;
}

/** The folded headings after a press on one: folded when it was open, open when it was folded. */
export function foldedAfterPress(folded: readonly string[], heading: string): string[] {
  return folded.includes(heading) ? folded.filter((one) => one !== heading) : [...folded, heading];
}

/** The month a day is in. */
export function monthOf(day: string): string {
  return day.slice(0, 7);
}

const monthFrom = (month: string, count: number) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
};

/** The month before a month, over the end of a year too. */
export function monthBefore(month: string): string {
  return monthFrom(month, -1);
}

/** The month after a month. */
export function monthAfter(month: string): string {
  return monthFrom(month, 1);
}

/**
 * The weeks of a month, each seven places from the week's first day (0 Sunday, 1 Monday, …). A
 * place before the 1st or after the last day of the month is empty (null).
 */
export function weeksOf(month: string, weekStartsOn: number): Array<Array<string | null>> {
  const [year, number] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const places: Array<string | null> = Array.from({ length: (weekdayOf(`${month}-01`) - weekStartsOn + 7) % 7 }, () => null);
  for (let date = 1; date <= count; date++) places.push(`${month}-${String(date).padStart(2, "0")}`);
  while (places.length % 7 !== 0) places.push(null);
  return Array.from({ length: places.length / 7 }, (_, week) => places.slice(week * 7, week * 7 + 7));
}

/** The first open day of all, or null when there is none. */
export function firstOpenDay(open: OpenDays): string | null {
  return open[0]?.day ?? null;
}

/** The first open day of a month, or null when the month has none. */
export function firstOpenDayIn(open: OpenDays, month: string): string | null {
  return open.find((one) => monthOf(one.day) === month)?.day ?? null;
}

/** Whether a later month has open days: then "next month" leads on (choices D and E). */
export function opensLater(open: OpenDays, month: string): boolean {
  return open.some((one) => monthOf(one.day) > month);
}

/** Whether an earlier month has open days: then "previous month" leads back. */
export function opensEarlier(open: OpenDays, month: string): boolean {
  return open.some((one) => monthOf(one.day) < month);
}

/** What an arrow leads to: the month, with its first open day chosen (choice F). */
export function showMonth(open: OpenDays, month: string): Shown {
  return { month, day: firstOpenDayIn(open, month) };
}

/**
 * What the calendar shows for the open times as they are now, given what it showed last (null at
 * the first opening). The chosen day stays while it still has times; otherwise the first open day
 * is chosen, in its month. So a screen that reads the times again does not jump. Null when no day
 * is open: then no calendar is drawn.
 *
 * One rare case (choice K): the arrows led to a month with no open day between two that have
 * some. It stays in view while that is still so.
 */
export function whatToShow(open: OpenDays, last: Shown | null): Shown | null {
  const first = firstOpenDay(open);
  if (!first) return null;
  if (last?.day && open.some((one) => one.day === last.day)) return { month: monthOf(last.day), day: last.day };
  if (last && !last.day && opensEarlier(open, last.month) && opensLater(open, last.month)) return showMonth(open, last.month);
  return { month: monthOf(first), day: first };
}
