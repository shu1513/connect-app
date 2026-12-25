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
import { weekdayOf } from "./calendar";
import { plainDaySaid, weekdaySaid } from "./day-names";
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

/** The sentences of the calendar she paints on, for the website and the phone app alike. */
export const GRID_WORDS = {
  zone: (timeZone: string) => `Times are in your calendar's time zone (${timeZone.replace(/_/g, " ")}).`,
  how: "Press and drag on the calendar to add hours. Press a block to change or remove it. On a phone, tap an empty time.",
  /** The same for the phone app, where a finger taps and drags an edge. */
  howPhone: "Tap an empty time to add an hour. Tap a block to change or remove it, or drag its upper or lower edge.",
  wholeDay: "Show the whole day",
  fewerHours: "Show fewer hours",
  add: "Add hours",
  unsaved: "You have changes that are not saved.",
  /** Under the calendar, only while something is not saved (the founder, 22 December 2026: no sentence, "Save changes" and "Cancel"). */
  save: "Save changes",
  saving: "Saving…",
  undo: "Cancel",
  newTitle: "New hours",
  changeTitle: "Change these hours",
  day: "Day",
  from: "From",
  to: "To",
  midnight: 'To end at midnight, enter 00:00 as the "to" time.',
  repeat: "Repeat",
  everyWeek: "Every week",
  alsoOn: "On these days",
  /** Who can book a block: one of two, chosen with radio buttons (the founder, 14 December 2026). The second choice is `membersOnly`. */
  /** Above the calendar for a host who came by "Add hours just for members": what she adds now is for members, until she saves. */
  membersNow: "Hours you add now are for your members only, shown in blue.",
  whoTitle: "Who can book",
  everyone: "Everyone",
  membersOnly: "Members only",
  membersHint: 'Hours marked "Members only" can be booked by your members with their membership time, and by nobody else. They count toward the room you have for members like any other hours.',
  done: "Done",
  remove: "Remove",
  close: "Close",
  closed: "Closed on this date",
  backToUsual: "Back to my usual hours",
  onlyMark: "Only this date",
  membersMark: "Members",
  ownNote: "This date has its own hours, so a change here is for this date only. To go back to your usual week on this date, press the date's name over the calendar.",
  farNote: "This date is more than a year ahead, so a change here is for every week.",
  timeOff: "Time off",
  keyUsual: "Open every week",
  keyOwn: "Only this date",
  bothTimes: "Enter both times, for example 09:00 and 12:00.",
  endAfterStart: "The end must be later than the start. To go past midnight, add the rest on the next day.",
  noDay: "Choose at least one day.",
  thisWeek: "This week",
  today: "Today",
  followsUsual: "This date follows your usual week.",
  hasOwn: "This date has its own hours. They stand in place of your usual week on this date.",
  isClosed: "You are closed on this date, whatever your usual week says.",
  closeDate: "Close this date",
  ownShort: "Own hours",
  closedShort: "Closed",
  notSent: "That could not be sent. Check your connection, then press Save again.",
  needsScripts: "The calendar you set your hours on appears here in a moment. If it does not, scripts (JavaScript) are switched off in your browser, and the calendar needs them.",
  usualTitle: "My usual week",
  ownTitle: "Dates with their own hours",
  leave: "You have changes that are not saved. Leave this page without saving them?",
  /** The same question under a heading that already says what is not saved (the phone's own box). */
  leaveAsk: "Leave this page without saving them?",
} as const;

/** "Every Monday": the choice that changes her usual week. */
export const everyWords = (weekday: number) => `Every ${weekdayName(weekday)}`;
/** "Only Monday, December 21": the choice that gives one date its own hours. */
export const onlyWords = (day: string) => `Only ${dayLong(day)}`;
/** "9:00 AM to 12:00 PM". */
export const blockWords = (block: { startMinute: number; endMinute: number }) => `${clockWords(block.startMinute)} to ${clockWords(block.endMinute)}`;
const overlapWords = (name: string) => `Those hours overlap hours you already have on ${name}.`;
const tooManyWords = (name: string) => `That is a lot of separate hours for ${name}. Remove some first.`;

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

/** What is wrong with a day's list of hours, in words, or null: an end that is not after its start, two that overlap, too many. */
function problemOf(blocks: Block[], name: string): string | null {
  const sorted = inOrder(blocks);
  if (sorted.some((block) => !Number.isInteger(block.startMinute) || !Number.isInteger(block.endMinute) || block.startMinute < 0 || block.endMinute > 1440 || block.endMinute <= block.startMinute)) return GRID_WORDS.endAfterStart;
  if (sorted.some((block, index) => index > 0 && block.startMinute < sorted[index - 1].endMinute)) return overlapWords(name);
  if (sorted.length > HOURS_GRID.mostADay) return tooManyWords(name);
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
 * Answers with the new draft, or with what is wrong in words; then the draft is as it was.
 */
export function applyChange(saved: SavedHours, draft: Draft, change: { day: string; ref: BlockRef | null; block: Block | null; scope: "usual" | "date"; weekdays?: number[] }): { draft: Draft } | { problem: string } {
  const { day, ref, block } = change;
  if (block && block.endMinute <= block.startMinute) return { problem: GRID_WORDS.endAfterStart };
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
      if (touched.length === 0) return { problem: GRID_WORDS.noDay };
      weekly = [...weekly, ...touched.map((weekday) => ({ ...plain(block), id: null, weekday, key: `new-${++made}` }))];
    }
    for (const weekday of touched) {
      const problem = problemOf(weekly.filter((one) => one.weekday === weekday), weekdayName(weekday));
      if (problem) return { problem };
    }
    return { draft: { ...draft, weekly, made } };
  }
  // The date's own list: from what the day shows now.
  const shown = blocksOn(saved, draft, day).blocks;
  const at = ref ? shown.findIndex((one) => (ref.kind === "usual" ? one.ref.kind === "usual" && one.ref.key === ref.key : one.ref.kind === "date" && one.ref.index === ref.index)) : -1;
  if (ref && at < 0) return { draft };
  const list = shown.map(plain);
  if (!ref) {
    if (!block) return { draft };
    list.push(plain(block));
  } else if (block) list[at] = plain(block);
  else list.splice(at, 1);
  const problem = problemOf(list, dayLong(day));
  if (problem) return { problem };
  return { draft: withDate(saved, draft, day, inOrder(list)) };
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
