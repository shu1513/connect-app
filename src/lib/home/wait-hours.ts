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

/** The mark a moment falls in, on the clock of a time zone. Null for a zone the device does not know. */
export function markAt(moment: number | Date, timeZone: string): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(moment));
    const weekday = WEEKDAYS[parts.find((part) => part.type === "weekday")?.value ?? ""];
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
 * For a host: how many people marked each hour of the week, on her own clock. Each person counts once for an hour,
 * and only hours somebody marked are in the answer.
 */
export function countMarks(people: Array<{ marks: number[]; timeZone: string }>, timeZone: string, now: number): Record<number, number> {
  const numbers: Record<number, number> = {};
  for (const person of people) {
    for (const mark of new Set(marksInZone(person.marks, person.timeZone, timeZone, now))) numbers[mark] = (numbers[mark] ?? 0) + 1;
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
  link: "Tell me when a time opens",
  title: "When can you talk?",
  save: "Tell me",
  saved: "You'll be told when a time opens.",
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
