/**
 * The hours of the week a person marks for "Tell me when a time opens"
 * (plans/149-tell-me-when-a-time-opens.md), as plain numbers. Imports nothing outside this folder, so the
 * phone apps build the same small week from this file as the website does.
 *
 * A mark is one whole hour of one weekday, on the person's own clock: Monday midnight is 0,
 * Monday 1 AM is 1, Tuesday midnight is 24, and so on up to Sunday 11 PM, which is 167.
 */
import { hourSaid, weekdaySaid } from "./day-names";
import { HOURS_GRID_WORDS, waitingRowParts } from "./hours-grid-words";
import { ENGLISH, type Language } from "./languages";

export const WAIT_HOURS = {
  /** The hours of a week. */
  inAWeek: 168,
  /** A person waits for at most this many hosts at a time. */
  perPerson: 20,
} as const;

/** The mark for a weekday (1 Monday to 7 Sunday) and an hour of the day (0 to 23). */
export function markOf(weekday: number, hour: number): number {
  return (weekday - 1) * 24 + hour;
}

/** The weekday (1 Monday to 7 Sunday) and the hour of a mark. */
export function partsOfMark(mark: number): { weekday: number; hour: number } {
  return { weekday: Math.floor(mark / 24) + 1, hour: mark % 24 };
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** One clock for each time zone, made once: making one is what takes the time, and the helper's look asks for thousands of hours. */
const CLOCKS = new Map<string, Intl.DateTimeFormat>();
function clockOf(timeZone: string): Intl.DateTimeFormat {
  let clock = CLOCKS.get(timeZone);
  if (!clock) CLOCKS.set(timeZone, (clock = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" })));
  return clock;
}

/** The mark a moment falls in, on the clock of a time zone. Null for a zone the device does not know. */
export function markAt(moment: number | Date, timeZone: string): number | null {
  try {
    const parts = clockOf(timeZone).formatToParts(new Date(moment));
    // Found by its name, not by its kind: the phones' own clock hands the weekday over as plain text ("literal").
    const weekday = parts.map((part) => WEEKDAYS[part.value]).find((day) => typeof day === "number");
    const hour = Number(parts.find((part) => part.type === "hour")?.value);
    if (!weekday || !Number.isInteger(hour)) return null;
    // (Some devices write midnight as 24.)
    return markOf(weekday, hour % 24);
  } catch {
    return null;
  }
}

/**
 * The marks a form sent, put in order and without doubles, or null for anything that is not a list of
 * whole hours of a week with at least one in it. Never trust what a browser sends.
 */
export function readMarks(value: unknown): number[] | null {
  let list: unknown = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || list.length === 0 || list.length > WAIT_HOURS.inAWeek) return null;
  if (!list.every((mark) => Number.isInteger(mark) && mark >= 0 && mark < WAIT_HOURS.inAWeek)) return null;
  return [...new Set(list as number[])].sort((a, b) => a - b);
}

/**
 * Marks made on one clock, as they read on another: for someone who changes his hours while looking at the times in
 * another zone than the one he marked them in. Each marked hour is found once, the first time it comes from now on,
 * by its first quarter of an hour, and named by the hour it falls in on the other clock. Two weeks are looked
 * through: on the night the clocks go forward an hour of the first week does not exist.
 */
export function marksInZone(marks: number[], from: string, to: string, now: number): number[] {
  if (from === to) return [...marks];
  const QUARTER = 15 * 60_000;
  const marked = new Set(marks);
  const found = new Set<number>();
  const done = new Set<number>();
  const start = Math.floor(now / QUARTER) * QUARTER;
  let before = markAt(start - QUARTER, from);
  for (let step = 0; step < WAIT_HOURS.inAWeek * 4 * 2 && done.size < marked.size; step++) {
    const moment = start + step * QUARTER;
    const mark = markAt(moment, from);
    if (mark !== null && mark !== before && marked.has(mark) && !done.has(mark)) {
      done.add(mark);
      const there = markAt(moment, to);
      if (there !== null) found.add(there);
    }
    before = mark;
  }
  return [...found].sort((a, b) => a - b);
}

/**
 * Where each hour of a week on one clock falls on another: every hour it touches there, the first time it comes from
 * now on. Mostly one hour; two where the clocks are half an hour apart (2 PM in Kolkata is 12:30 to 1:30 AM in Los
 * Angeles). Two weeks are looked through, as in marksInZone.
 */
function hoursOnClock(from: string, to: string, now: number): Map<number, number[]> {
  const QUARTER = 15 * 60_000;
  const there = new Map<number, number[]>();
  const start = Math.floor(now / QUARTER) * QUARTER;
  let before = markAt(start - QUARTER, from);
  for (let step = 0; step < WAIT_HOURS.inAWeek * 4 * 2 && there.size < WAIT_HOURS.inAWeek; step++) {
    const moment = start + step * QUARTER;
    const mark = markAt(moment, from);
    if (mark !== null && mark !== before && !there.has(mark)) {
      const hours = [0, 1, 2, 3].map((quarter) => markAt(moment + quarter * QUARTER, to)).filter((hour): hour is number => hour !== null);
      there.set(mark, [...new Set(hours)]);
    }
    before = mark;
  }
  return there;
}

/**
 * For a host: how many people marked each hour of the week, on her own clock. Each person counts once for an hour,
 * and only hours somebody marked are in the answer. The clocks are compared once for each time zone people marked
 * in, not once for each person: a host many people wait for opens her calendar as fast as any other.
 */
export function countMarks(people: Array<{ marks: number[]; timeZone: string }>, timeZone: string, now: number): Record<number, number> {
  const numbers: Record<number, number> = {};
  const clocks = new Map<string, Map<number, number[]>>();
  for (const person of people) {
    let clock = clocks.get(person.timeZone);
    if (!clock && person.timeZone !== timeZone) clocks.set(person.timeZone, (clock = hoursOnClock(person.timeZone, timeZone, now)));
    const hers = new Set(person.marks.flatMap((mark) => (clock ? (clock.get(mark) ?? []) : [mark])));
    for (const mark of hers) numbers[mark] = (numbers[mark] ?? 0) + 1;
  }
  return numbers;
}

/**
 * The small week as a calendar to drag on (plans/150-notify-me-drag-calendar.md). What is saved stays a list of
 * marks; a block is only how a run of marked hours of one weekday is drawn, so blocks that touch are one block, and
 * a block never crosses midnight.
 */

/** The hours drawn when none of his are earlier or later: 7 in the morning to 10 at night. "Show the whole day" draws all 24. */
export const WAIT_WEEK = { from: 7, to: 22 } as const;

/** Whether any of these marks lies outside the hours the small week draws at first: then the whole day is drawn, and no marked hour is out of sight. */
export function wholeDayNeeded(marks: Iterable<number>): boolean {
  for (const mark of marks) {
    const hour = mark % 24;
    if (hour < WAIT_WEEK.from || hour >= WAIT_WEEK.to) return true;
  }
  return false;
}

/** A run of marked hours of one weekday: from the hour it begins with to the hour it ends before (1 to 24). */
export type WaitBlock = { from: number; to: number };

const inOrder = (marks: Iterable<number>): number[] => [...new Set(marks)].sort((a, b) => a - b);
const hourOfDay = (hour: number): number => Math.min(23, Math.max(0, Math.floor(hour)));

/** The blocks of one weekday (1 Monday to 7 Sunday), earliest first. */
export function blocksOf(marks: Iterable<number>, weekday: number): WaitBlock[] {
  const marked = new Set(marks);
  const blocks: WaitBlock[] = [];
  let from: number | null = null;
  for (let hour = 0; hour <= 24; hour++) {
    const on = hour < 24 && marked.has(markOf(weekday, hour));
    if (on && from === null) from = hour;
    if (!on && from !== null) {
      blocks.push({ from, to: hour });
      from = null;
    }
  }
  return blocks;
}

/** The marks with a stretch of one weekday added: every hour from the one a press began in to the one it ended in, whichever is the later. */
export function withStretch(marks: Iterable<number>, weekday: number, one: number, other: number): number[] {
  const after = new Set(marks);
  for (let hour = hourOfDay(Math.min(one, other)); hour <= hourOfDay(Math.max(one, other)); hour++) after.add(markOf(weekday, hour));
  return inOrder(after);
}

/** The marks without the hours of one block. */
export function withoutBlock(marks: Iterable<number>, weekday: number, block: WaitBlock): number[] {
  const after = new Set(marks);
  for (let hour = block.from; hour < block.to; hour++) after.delete(markOf(weekday, hour));
  return inOrder(after);
}

/**
 * A block with one edge pulled to a line between two hours (0 is midnight, 24 the midnight after), kept inside the
 * hours that are drawn. It never gets shorter than one hour, and the other edge stays where it is.
 */
export function blockPulled(block: WaitBlock, edge: "start" | "end", line: number, drawn: { from: number; to: number } = { from: 0, to: 24 }): WaitBlock {
  const at = Math.min(drawn.to, Math.max(drawn.from, Math.round(line)));
  return edge === "start" ? { from: Math.min(block.to - 1, at), to: block.to } : { from: block.from, to: Math.max(block.from + 1, at) };
}

/** The marks with one block put where its edge was pulled to. Worked out from the marks as they stood when the pull began, so pulling back undoes it. */
export function withBlockPulled(marks: Iterable<number>, weekday: number, block: WaitBlock, pulled: WaitBlock): number[] {
  return withStretch(withoutBlock(marks, weekday, block), weekday, pulled.from, pulled.to - 1);
}

/** Whether two lists hold the same marks: a press that changes nothing is not a change. */
export function sameMarks(one: Iterable<number>, other: Iterable<number>): boolean {
  const a = inOrder(one);
  const b = inOrder(other);
  return a.length === b.length && a.every((mark, index) => mark === b[index]);
}

/**
 * What a block says, one line under the other: when it begins and when it ends ("2 PM", "5 PM"). A day's column is
 * narrow on a phone, so the two never stand on one line; a block of one hour has room for its beginning only, and
 * the hour it sits in says the rest. (A block that ends at midnight ends at "12 AM".) `own`: as for `hourName`.
 */
export const blockTimes = (block: WaitBlock, language: Language, own?: string | null): string[] => (block.to - block.from === 1 ? [hourName(block.from, language, own)] : [hourName(block.from, language, own), hourName(block.to % 24, language, own)]);

/**
 * "12 AM", "1 AM", … "11 PM": an hour of the day as the small week names its rows, in the reader's language
 * (another language writes it its own way, "14 Uhr": ./day-names.ts). `own`: what the browser or the phone calls
 * its own language ("es-MX"); where that is the reader's language, the hour is written that device's own way.
 */
export function hourName(hour: number, language: Language, own?: string | null): string {
  return hourSaid(hour, language, false, own);
}

/** The short and the whole name of a weekday (1 Monday to 7 Sunday), in the reader's language. */
export const dayShort = (weekday: number, language: Language): string => weekdaySaid(weekday, "short", language);
export const dayWhole = (weekday: number, language: Language): string => weekdaySaid(weekday, "long", language);

/** The weekdays in the order a week is drawn, from the first day of the week the device uses (0 Sunday, 1 Monday, …). */
export function weekdaysFrom(weekStart: number): number[] {
  const first = weekStart === 0 ? 7 : weekStart;
  return Array.from({ length: 7 }, (_, index) => ((first - 1 + index) % 7) + 1);
}

/**
 * What two other screens say of "Notify me" (the founder's rule: no sentence that explains a rule): the row on his
 * home page, and the host's own row. What a customer reads in the small week itself, on his Following page and
 * after a step is the area "notify" (./notify-words.ts) since plans/171, piece 2f; what the server refuses with is
 * the area "notify-refusals" (src/lib/waits/refusal-words.ts). (The link itself, "Notify me when a time opens", is
 * one of her page's own sentences since piece 2e: `HOST_WORDS.notify`, ./host-words.ts.)
 */
export const WAIT_WORDS = {
  // (The row "… is available now" on a customer's home page, and its "×": the area "home", plans/171, piece 2c.)
  /**
   * For the host: on her home page, the way to her hours, where the numbers stand (plans/162: the number is people).
   * The sentence itself is one of the area "hours-grid" since plans/171, part 3, piece 3m (`waitingRow`,
   * ./hours-grid-words.ts): one whole sentence with the count marked for bold, and `waitingRowParts` cuts it for a
   * reader's language.
   *
   * Her home page and the door for the apps say that sentence in her language themselves since piece 3r. These two
   * say it in English, whole and by its bold beginning, as they always did: for the checks that read English.
   */
  waiting: (people: number): string => waitingRowParts(HOURS_GRID_WORDS, people, ENGLISH).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join(""),
  /** How that sentence begins: the part the row draws in bold. */
  waitingPeople: (people: number): string => waitingRowParts(HOURS_GRID_WORDS, people, ENGLISH).flatMap((part) => (typeof part !== "string" && "bold" in part ? [part.bold] : []))[0] ?? "",
} as const;
