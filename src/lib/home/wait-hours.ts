/**
 * The hours of the week a person marks for "Tell me when a time opens"
 * (plans/149-tell-me-when-a-time-opens.md), as plain numbers. Imports nothing, so the phone apps
 * build the same small week from this file as the website does.
 *
 * A mark is one whole hour of one weekday, on the person's own clock: Monday midnight is 0,
 * Monday 1 AM is 1, Tuesday midnight is 24, and so on up to Sunday 11 PM, which is 167.
 */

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

/** "12 AM", "1 AM", … "11 PM": an hour of the day as the small week names its rows. */
export function hourName(hour: number): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${hour < 12 ? "AM" : "PM"}`;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** The short and the whole name of a weekday (1 Monday to 7 Sunday). */
export const dayShort = (weekday: number): string => DAY_NAMES[weekday - 1] ?? "";
export const dayWhole = (weekday: number): string => DAY_LONG[weekday - 1] ?? "";

/** The weekdays in the order a week is drawn, from the first day of the week the device uses (0 Sunday, 1 Monday, …). */
export function weekdaysFrom(weekStart: number): number[] {
  const first = weekStart === 0 ? 7 : weekStart;
  return Array.from({ length: 7 }, (_, index) => ((first - 1 + index) % 7) + 1);
}

/** What the screens say (the founder's rule: no sentence that explains a rule). */
export const WAIT_WORDS = {
  link: "Notify me when a time opens",
  title: "When can you talk?",
  save: "Notify me",
  saved: "You'll be notified when a time opens.",
  change: "Change",
  stop: "Stop",
  /** Closes the small week without saving. */
  cancel: "Cancel",
  /** For the host: on her home page, a link to her hours; and what a number on her hours calendar stands for. */
  waiting: (people: number) => (people === 1 ? "1 person is waiting for a time" : `${people} people are waiting for a time`),
  /** On the person's own Following page. */
  listTitle: "Waiting for a time",
  /** Said once after saving, stopping, or when something is refused. */
  nowSaved: "Saved.",
  nowStopped: "Stopped.",
  noMarks: "Mark at least one hour.",
  tooMany: `You are waiting for ${WAIT_HOURS.perPerson} hosts already. Stop one first.`,
  notNow: "That cannot be saved right now.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
} as const;
