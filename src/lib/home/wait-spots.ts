/**
 * The people who wait, on a host's hours calendar (plans/162-waiting-on-her-hours.md): which of the numbers stand
 * out because opening that hour would reach the most people, where she lands when she comes from her home page, and
 * what an hour says aloud. Plain logic, no database, nothing only a browser has: the website's calendar and the
 * phone apps' both use this file, on what she has painted, so they cannot disagree.
 *
 * A number is "filled" when the whole hour could be opened on that date and no other hour she could open has more
 * people. Everything is on her calendar's clock, in minutes of a day.
 */
// (From this folder, which the phone app's bundler reads: never from a file outside it. See mobile/metro.config.js.)
import { addDays, minuteOfDay } from "./calendar";
import { dayLong, HOURS_GRID, weekdayOfDay } from "./hours-draft";
import { dayOf } from "./rules";
import { hourName, markOf } from "./wait-hours";
import { ENGLISH } from "./languages";

/** A stretch inside one calendar day, in minutes of that day on her clock (as `segmentsOf` gives them). */
export type DayPart = { day: string; from: number; to: number };
/** One hour on one date. */
export type WaitSpot = { day: string; hour: number };
/** What already stands in an hour: why its number is not one to press. */
export type Stands = "taken" | "off" | "open" | null;

/** The words of the numbers, for the website and the phone apps alike. */
export const SPOT_WORDS = {
  /** In the calendar's key, beside a sample number. */
  key: "Waiting",
  /** In the calendar's key, beside the grey of what she is taken for: the word the "Keep a time" calendar on the same page has. */
  keyTaken: "Busy",
  people: (people: number) => (people === 1 ? "1 person waiting" : `${people} people waiting`),
  add: "Add hours",
  taken: "Busy",
  off: "Time off",
  open: "Open",
} as const;

export const spotKey = (day: string, hour: number): string => `${day}:${hour}`;

/**
 * What she is still taken for at this moment, ready to be laid on the days: a stretch that is over is left out (a page
 * left open must not keep an hour grey), and an end with seconds in it is the next whole minute, so a break that ends
 * at 12:00:30 is in the way of the hour from midnight. An end on the minute stays as it is.
 */
export function stillTaken<T extends { startsAt: Date; endsAt: Date }>(taken: readonly T[], now: number): T[] {
  return taken.filter((one) => one.endsAt.getTime() > now).map((one) => ({ ...one, endsAt: new Date(Math.ceil(one.endsAt.getTime() / 60_000) * 60_000) }));
}

/** The dates people can book her on: today and the days after it, as far ahead as she lets herself be booked. */
export function bookableDays(today: string, horizonWeeks: number): string[] {
  return Array.from({ length: Math.max(0, Math.floor(horizonWeeks)) * 7 }, (_, index) => addDays(today, index));
}

/** The first minute a call may start at, with her notice counted from now: its date and its minute on her clock. */
export function earliestStart(now: Date | number, noticeMinutes: number, timeZone: string): { day: string; minute: number } {
  const MINUTE = 60_000;
  const at = new Date(Math.ceil((new Date(now).getTime() + Math.max(0, noticeMinutes) * MINUTE) / MINUTE) * MINUTE);
  return { day: dayOf(at, timeZone), minute: minuteOfDay(at, timeZone) };
}

const overlaps = (hour: number, from: number, to: number) => from < (hour + 1) * 60 && hour * 60 < to;

/** What stands in an hour of a day already. What she is taken for comes first, then time off, then her own open hours. */
export function standsIn(hour: number, on: { blocks: ReadonlyArray<{ startMinute: number; endMinute: number }>; taken: ReadonlyArray<{ from: number; to: number }>; off: ReadonlyArray<{ from: number; to: number }> }): Stands {
  if (on.taken.some((part) => overlaps(hour, part.from, part.to))) return "taken";
  if (on.off.some((part) => overlaps(hour, part.from, part.to))) return "off";
  if (on.blocks.some((block) => overlaps(hour, block.startMinute, block.endMinute))) return "open";
  return null;
}

/**
 * The numbers that stand out, and the one she lands on.
 *
 * Looked at: every hour somebody marked, on each of `days` (the dates people can book her on). An hour can be
 * opened when all of it is free: none of her hours as painted on that date lies in it (her own hours of a date count,
 * and a date she closed is free), no time off, nothing she is taken for; the date has room for one more block; and
 * the hour starts no sooner than her notice allows. Stretches that only meet at an edge do not lie in each other.
 *
 * Of those, every hour with the highest number is filled; the earliest of them is where she lands. None: nothing is
 * filled and she lands as always.
 */
export function waitSpots(input: {
  /** How many people marked each hour of her week, by its mark (wait-hours.ts). The apps are sent the marks as words. */
  waiting: Readonly<Record<number, number>> | Readonly<Record<string, number>>;
  /** The dates to look at, in order. */
  days: readonly string[];
  earliest: { day: string; minute: number };
  /** Her hours on a date as she has them painted (`blocksOn`). */
  blocksOn: (day: string) => ReadonlyArray<{ startMinute: number; endMinute: number }>;
  taken: readonly DayPart[];
  off: readonly DayPart[];
}): { filled: Set<string>; first: WaitSpot | null } {
  const numbers = input.waiting as Readonly<Record<number, number>>;
  const partsOf = (parts: readonly DayPart[]) => {
    const byDay = new Map<string, DayPart[]>();
    for (const part of parts) byDay.set(part.day, [...(byDay.get(part.day) ?? []), part]);
    return byDay;
  };
  const taken = partsOf(input.taken);
  const off = partsOf(input.off);
  const could: Array<WaitSpot & { people: number }> = [];
  for (const day of input.days) {
    if (day < input.earliest.day) continue;
    const weekday = weekdayOfDay(day);
    let blocks: ReadonlyArray<{ startMinute: number; endMinute: number }> | null = null;
    for (let hour = 0; hour < 24; hour++) {
      const people = numbers[markOf(weekday, hour)] ?? 0;
      if (!(people > 0)) continue;
      if (day === input.earliest.day && hour * 60 < input.earliest.minute) continue;
      blocks ??= input.blocksOn(day);
      if (blocks.length >= HOURS_GRID.mostADay) break;
      if (standsIn(hour, { blocks, taken: taken.get(day) ?? [], off: off.get(day) ?? [] }) !== null) continue;
      could.push({ day, hour, people });
    }
  }
  const most = could.reduce((highest, one) => Math.max(highest, one.people), 0);
  const best = could.filter((one) => one.people === most);
  return { filled: new Set(best.map((one) => spotKey(one.day, one.hour))), first: best.length > 0 ? { day: best[0].day, hour: best[0].hour } : null };
}

/**
 * The day the calendar shows first so that a date is in sight: seven columns show the date's week; three begin the
 * day before it, so it stands in the middle, and never before today.
 */
export function dayToShowFor(day: string, columns: 3 | 7, today: string): string {
  if (columns === 7) return day;
  const before = addDays(day, -1);
  return before < today ? today : before;
}

/**
 * What an hour's number says aloud: its date, the hour, how many people, and what can be done there or what stands
 * there already. "Tuesday, December 29, 2 PM to 3 PM. 3 people waiting. Add hours."
 */
export function spotWords(day: string, hour: number, people: number, stands: Stands | "add"): string {
  const more = stands === "add" ? SPOT_WORDS.add : stands === "taken" ? SPOT_WORDS.taken : stands === "off" ? SPOT_WORDS.off : stands === "open" ? SPOT_WORDS.open : null;
  // plans/171, part 2: this screen is moved by a later piece.
  return `${dayLong(day)}, ${hourName(hour, ENGLISH)} to ${hourName((hour + 1) % 24, ENGLISH)}. ${SPOT_WORDS.people(people)}.${more ? ` ${more}.` : ""}`;
}
