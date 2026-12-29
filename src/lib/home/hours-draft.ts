/**
 * The calendar a host paints her hours on (plans/94-available-hours-calendar.md): the rules of it that are plain
 * logic. What she has painted and not saved yet (the "draft"), what a day shows, what one change does to the draft,
 * and the set that Save sends. No database, nothing only a browser has: the website's calendar and the phone app's
 * both use this file.
 *
 * The one rule behind it: a date either follows her usual week, or it has its own hours for the whole day, which
 * stand in place of the usual week on that date.
 */
// (From this folder, which the phone app's bundler reads: never from a file outside it. See mobile/metro.config.js.)
import { addDays, weekdayOf } from "./calendar";
import { plainDaySaid, weekdaySaid } from "./day-names";
import { GRID_ENGLISH, type GridSaid, overlapWords, tooManyWords } from "./hours-grid-words";
import { ENGLISH, type Language } from "./languages";

/** Hours inside one day, in minutes from midnight. An end of 1440 is midnight at the end of the day. */
export type Block = { startMinute: number; endMinute: number; membersOnly: boolean };
/** A stretch of her usual week as it is saved: `weekday` is 1 (Monday) to 7 (Sunday). */
export type SavedBlock = Block & { id: string; weekday: number };
/** A stretch of her usual week in the draft. `id` is the saved stretch it is, or null for one she just painted. */
export type UsualBlock = Block & { id: string | null; weekday: number; key: string };
/** Her hours as the server holds them: the usual week, and each date with its own hours (an empty list is a date she is closed on). */
export type SavedHours = { weekly: SavedBlock[]; dates: Record<string, Block[]> };
/**
 * What she has painted: the whole usual week as it would be, and only the dates she changed. A date's list is that
 * date's own hours; null puts the date back to her usual week.
 */
export type Draft = { weekly: UsualBlock[]; dates: Record<string, Block[] | null>; made: number };
/** Which block a change is about: one of the usual week (by its key), or one of a date's own list (by its place in it). */
export type BlockRef = { kind: "usual"; key: string } | { kind: "date"; day: string; index: number };
/** What Save sends. The server checks all of it again (`saveHours`). */
export type HoursToSave = { remove: string[]; add: Array<Block & { weekday: number }>; dates: Array<{ day: string; hours: Block[] | null }> };

export const HOURS_GRID = {
  /** What she drags snaps to this many minutes. Times she types are kept to the minute. */
  stepMinutes: 15,
  /** A tap on empty time makes a block this long. */
  tapMinutes: 60,
  /** The most separate hours one day can have, as the server allows. */
  mostADay: 6,
  /** The hour the window of hours opens at, when none of her hours is earlier. */
  opensAtHour: 8,
} as const;

/** The day of the week of a calendar day as her hours count it: 1 Monday to 7 Sunday. */
export const weekdayOfDay = (day: string): number => ((weekdayOf(day) + 6) % 7) + 1;
/**
 * 3 → "Wednesday". The name comes from the one list of day names (./day-names.ts; plans/171, part 3, piece 3a):
 * in English as it was always written here, and in the reader's language for a screen that hands one in. Until
 * its piece moves a screen, the screen hands none and reads English.
 */
export const weekdayName = (weekday: number, language: Language = ENGLISH): string => weekdaySaid(weekday, "long", language) || "?";
/** "2026-12-21" → "Monday, December 21". The same: the reader's language where a screen hands one in. */
export const dayLong = (day: string, language: Language = ENGLISH): string => plainDaySaid(day, "weekdayLong", language);

/** 1110 → "6:30 PM"; the end of a day, 1440 → "midnight". As every other time on Connect is written. */
export function clockWords(minutes: number): string {
  if (minutes === 1440) return "midnight";
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
/** 570 → "09:30", as a time field holds it. The end of a day is "00:00". */
export const clockField = (minutes: number): string => `${String(Math.floor((minutes % 1440) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
/** "09:30" → 570, or null. As the end of a block, "00:00" is midnight at the end of the day. */
export function minutesOfField(typed: string, end = false): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(typed.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return end && minutes === 0 ? 1440 : minutes;
}

// (The calendar's own sentences are the area "hours-grid": ./hours-grid-words.ts; plans/171, part 3, piece 3m.)

/** A minute of the day brought to the grid's step, and kept inside the day. */
export function snapped(minute: number): number {
  return Math.min(1440, Math.max(0, Math.round(minute / HOURS_GRID.stepMinutes) * HOURS_GRID.stepMinutes));
}

/** The block a tap on empty time makes: an hour from the step at or before the tap, shorter only where the day ends. */
export function tappedBlock(minute: number): { startMinute: number; endMinute: number } {
  const startMinute = Math.min(1440 - HOURS_GRID.stepMinutes, Math.max(0, Math.floor(minute / HOURS_GRID.stepMinutes) * HOURS_GRID.stepMinutes));
  return { startMinute, endMinute: Math.min(1440, startMinute + HOURS_GRID.tapMinutes) };
}

/**
 * A block with one of its edges dragged to a minute of the day: brought to the grid's step, never shorter than one
 * step, and never past the day's two ends.
 */
export function edgeDragged(block: { startMinute: number; endMinute: number }, edge: "start" | "end", minute: number): { startMinute: number; endMinute: number } {
  const step = HOURS_GRID.stepMinutes;
  // An edge stops a quarter of an hour from the other one. (A block typed shorter than that keeps its edge there: dragging inward never makes it longer.)
  if (edge === "start") return { startMinute: Math.max(0, Math.min(snapped(minute), Math.max(block.startMinute, block.endMinute - step))), endMinute: block.endMinute };
  return { startMinute: block.startMinute, endMinute: Math.min(1440, Math.max(snapped(minute), Math.min(block.endMinute, block.startMinute + step))) };
}

/** The last date that can be given its own hours: the same date a year from today, as the server counts it (from 29 February: the 28th). */
export function lastOwnDay(today: string): string {
  const next = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return next.endsWith("-02-29") ? `${next.slice(0, 4)}-02-28` : next;
}

/**
 * How many weeks "For … weeks" can be on a date (plans/190-time-off-on-the-calendar.md): the date itself is the
 * first, and each later one is the same weekday a week on, up to the last date that can have its own hours.
 */
export function weeksThatFit(day: string, last: string): number {
  let weeks = 0;
  for (let on = day; on <= last && weeks < MOST_WEEKS; on = addDays(on, 7)) weeks++;
  return weeks;
}
/** A year of weeks, and the one more a year can begin. */
const MOST_WEEKS = 53;

const plain = (block: Block): Block => ({ startMinute: block.startMinute, endMinute: block.endMinute, membersOnly: block.membersOnly });
const inOrder = <B extends Block>(blocks: B[]): B[] => [...blocks].sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
const same = (a: Block, b: Block) => a.startMinute === b.startMinute && a.endMinute === b.endMinute && a.membersOnly === b.membersOnly;
const sameList = (a: Block[], b: Block[]) => a.length === b.length && a.every((block, index) => same(block, b[index]));

/** The draft she starts with: her usual week as it is saved, and no date changed. */
export function startDraft(saved: SavedHours): Draft {
  return { weekly: saved.weekly.map((block) => ({ ...plain(block), id: block.id, weekday: block.weekday, key: block.id })), dates: {}, made: 0 };
}

/** The blocks of her usual week (as painted) on the weekday of a date, the earliest first. */
export function usualOn(draft: Draft, day: string): UsualBlock[] {
  const weekday = weekdayOfDay(day);
  return inOrder(draft.weekly.filter((block) => block.weekday === weekday));
}

/** A date's own hours as painted, or null when the date follows her usual week. */
export function ownOn(saved: SavedHours, draft: Draft, day: string): Block[] | null {
  return day in draft.dates ? draft.dates[day] : (saved.dates[day] ?? null);
}

/** What a date shows: its own hours if it has them, her usual week's otherwise. Each block says which block it is, for a change to name it. */
export function blocksOn(saved: SavedHours, draft: Draft, day: string): { own: boolean; blocks: Array<Block & { ref: BlockRef }> } {
  const own = ownOn(saved, draft, day);
  if (own) return { own: true, blocks: own.map((block, index) => ({ ...plain(block), ref: { kind: "date", day, index } })) };
  return { own: false, blocks: usualOn(draft, day).map((block) => ({ ...plain(block), ref: { kind: "usual", key: block.key } })) };
}

/**
 * What is wrong with a day's list of hours, in words, or null: an end that is not after its start, two that overlap,
 * too many. `on`: the day of her usual week, or the date, that the list is of. `said`: the reader's words.
 */
function problemOf(blocks: Block[], on: { weekday: number } | { day: string }, said: GridSaid): string | null {
  const sorted = inOrder(blocks);
  if (sorted.some((block) => !Number.isInteger(block.startMinute) || !Number.isInteger(block.endMinute) || block.startMinute < 0 || block.endMinute > 1440 || block.endMinute <= block.startMinute)) return said.words.endAfterStart;
  if (sorted.some((block, index) => index > 0 && block.startMinute < sorted[index - 1].endMinute)) return overlapWords(on, said);
  if (sorted.length > HOURS_GRID.mostADay) return tooManyWords(on, said);
  return null;
}

/** A date's list written into the draft. A list that is the usual week's again, or the saved one again, is no change. */
function withDate(saved: SavedHours, draft: Draft, day: string, list: Block[] | null): Draft {
  const dates = { ...draft.dates };
  const usual = usualOn(draft, day).map(plain);
  const was = saved.dates[day] ?? null;
  // Exactly the hours saved for this date: no change, also when her usual week has come to say the same.
  const asSaved = list !== null && was !== null && sameList(list, was);
  // Otherwise, hours that are exactly her usual week's (also: none, on a day she is usually closed): the date follows the usual week.
  const next = asSaved || (list && !sameList(list, usual)) ? list : null;
  if (asSaved || (next === null && was === null)) delete dates[day];
  else dates[day] = next;
  return { ...draft, dates };
}

/**
 * One change to the draft: a block added (`ref` null), changed, or removed (`block` null).
 *
 * `scope` "usual" changes her usual week: a new block is added on every weekday of `weekdays` (the weekday of `day`
 * when none is given). `scope` "date" gives `day` its own hours: its list starts from what the day shows now (her
 * usual blocks are copied exactly as they are), and the change is made in that list. A block of a date's own list is
 * always changed in that list.
 *
 * `weeks` (plans/190-time-off-on-the-calendar.md): with `scope` "date", a block that is there is changed or removed
 * on `day` and on the same weekday of the weeks after it, that many dates in all ("For 3 weeks"). Each date gets its
 * own hours, as one date does. On a later date, a change is made to the block with the same hours as the one she
 * pressed, and a removal takes off whatever hours of the same kind (for everyone, or for members) lie in the pressed
 * block's time; a later date with no such hours is left as it is. If the change is wrong on any of the dates, none
 * is changed.
 *
 * Answers with the new draft, or with what is wrong in words; then the draft is as it was. `said`: the calendar's
 * sentences as the reader gets them (./hours-grid-words.ts), so that what is wrong is said in her language; English
 * when none is handed in.
 */
export function applyChange(saved: SavedHours, draft: Draft, change: { day: string; ref: BlockRef | null; block: Block | null; scope: "usual" | "date"; weekdays?: number[]; weeks?: number }, said: GridSaid = GRID_ENGLISH): { draft: Draft } | { problem: string } {
  const { day, ref, block } = change;
  if (block && block.endMinute <= block.startMinute) return { problem: said.words.endAfterStart };
  if (change.scope === "usual" && ref?.kind !== "date") {
    let weekly = draft.weekly;
    let made = draft.made;
    let touched: number[];
    if (ref) {
      const at = weekly.find((one) => one.key === ref.key);
      if (!at) return { draft };
      touched = [at.weekday];
      weekly = block ? weekly.map((one) => (one.key === ref.key ? { ...one, ...plain(block) } : one)) : weekly.filter((one) => one.key !== ref.key);
    } else {
      if (!block) return { draft };
      touched = [...new Set(change.weekdays ?? [weekdayOfDay(day)])].filter((weekday) => Number.isInteger(weekday) && weekday >= 1 && weekday <= 7).sort((a, b) => a - b);
      if (touched.length === 0) return { problem: said.words.noDay };
      weekly = [...weekly, ...touched.map((weekday) => ({ ...plain(block), id: null, weekday, key: `new-${++made}` }))];
    }
    for (const weekday of touched) {
      const problem = problemOf(weekly.filter((one) => one.weekday === weekday), { weekday }, said);
      if (problem) return { problem };
    }
    return { draft: { ...draft, weekly, made } };
  }
  // The date's own list: from what the day shows now.
  const first = blocksOn(saved, draft, day).blocks;
  const at = ref ? first.findIndex((one) => (ref.kind === "usual" ? one.ref.kind === "usual" && one.ref.key === ref.key : one.ref.kind === "date" && one.ref.index === ref.index)) : -1;
  if (ref ? at < 0 : !block) return { draft };
  // The block she pressed, as it was: on the dates after the first, the block with these hours is the one meant.
  const pressed = at < 0 ? null : plain(first[at]);
  const weeks = pressed && Number.isInteger(change.weeks) ? Math.min(MOST_WEEKS, Math.max(1, change.weeks ?? 1)) : 1;
  let next = draft;
  for (let week = 0, on = day; week < weeks; week++, on = addDays(on, 7)) {
    const shown = week === 0 ? first : blocksOn(saved, next, on).blocks;
    const list = shown.map(plain);
    if (week === 0 || !pressed) {
      if (at < 0) list.push(plain(block!));
      else if (block) list[at] = plain(block);
      else list.splice(at, 1);
    } else if (block) {
      // Changed: the block with exactly the pressed block's hours. A later date without it is left as it is.
      const index = list.findIndex((one) => same(one, pressed));
      if (index < 0) continue;
      list[index] = plain(block);
    } else {
      // Taken off: whatever hours of the same kind lie in the pressed block's time. (A date with its own hours of
      // 3 to 6 PM is not left open when she takes 3 to 5 PM off for some weeks.)
      const left = list.filter((one) => one.membersOnly !== pressed.membersOnly || one.endMinute <= pressed.startMinute || one.startMinute >= pressed.endMinute);
      if (left.length === list.length) continue;
      list.splice(0, list.length, ...left);
    }
    const problem = problemOf(list, { day: on }, said);
    if (problem) return { problem };
    next = withDate(saved, next, on, inOrder(list));
  }
  return { draft: next };
}

/** A date closed: its own hours are none. (On a day she is usually closed anyway, that is her usual week.) */
export function closeDate(saved: SavedHours, draft: Draft, day: string): Draft {
  return withDate(saved, draft, day, []);
}

/** A date put back to her usual week: its own hours are dropped. */
export function backToUsual(saved: SavedHours, draft: Draft, day: string): Draft {
  return withDate(saved, draft, day, null);
}

/**
 * The set Save sends: saved stretches of her usual week that are gone or changed (removed), stretches that are new or
 * changed (added, so a stretch that is moved is one removal and one addition in the same set), and each date she
 * changed with its full list, or null to put it back to her usual week.
 */
export function setOf(saved: SavedHours, draft: Draft): HoursToSave {
  const kept = new Set<string>();
  for (const was of saved.weekly) {
    const now = draft.weekly.find((one) => one.id === was.id);
    if (now && now.weekday === was.weekday && same(now, was)) kept.add(was.id);
  }
  return {
    remove: saved.weekly.filter((was) => !kept.has(was.id)).map((was) => was.id),
    add: draft.weekly.filter((one) => one.id === null || !kept.has(one.id)).map((one) => ({ weekday: one.weekday, ...plain(one) })),
    dates: Object.keys(draft.dates)
      .sort()
      .map((day) => ({ day, hours: draft.dates[day]?.map(plain) ?? null })),
  };
}

/** Whether she has painted anything that is not saved. */
export function isChanged(saved: SavedHours, draft: Draft): boolean {
  const set = setOf(saved, draft);
  return set.remove.length > 0 || set.add.length > 0 || set.dates.length > 0;
}
