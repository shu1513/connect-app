/**
 * What the apps' calendars, graphs and home rows turn by hand in a language written from right to left (Arabic;
 * plans/171-the-app-in-your-language/06-arabic-from-the-right.md, piece 6e). No phone in it, so it can be tested on
 * its own.
 *
 * Most of a screen turns by itself: a row lays its children out from the start side, and `start`, `end`,
 * `marginStart`, `borderStartWidth` and their like follow the direction the app's root sets. A calendar's days are
 * such a row, and each day is a column that takes its own touches, so a tap or a pull lands on the same day and hour
 * in every language: no calendar of the apps reads a finger's x to find a day. What is left is here: a sign that
 * points, the room around a small button, and the few places that are still given as a number.
 */
import { foldSign as foldSignOf, signFor } from "./direction-rules";

export type Direction = "ltr" | "rtl";

/**
 * The two signs of a calendar's arrows: the one that goes to earlier days (or the month before) and the one that
 * goes on. The buttons change sides by themselves; each sign points to the side its button's days lie on.
 */
export function arrowSigns(direction: Direction): { before: string; after: string } {
  // Written as every drawn sign of the apps is (`signFor`, ./direction-rules.ts): the letter stays, and in Arabic its
  // line is told to run from the right, in which the phone itself draws "‹" as "›". Swapping the letters here as
  // well would turn the sign twice on a phone that lays a lone sign out by the screen's direction.
  return { before: signFor("‹", direction), after: signFor("›", direction) };
}

/** The small sign at the end of a row that is pressed whole: it points the way the reading goes on. */
export const onwardSign = (direction: Direction): string => arrowSigns(direction).after;

/** The same as a drawn icon. */
export const onwardIcon = (direction: Direction): "chevron-forward" | "chevron-back" => (direction === "rtl" ? "chevron-back" : "chevron-forward");

/** The sign before a line that folds: down while it is open; while it is folded it points the way the reading goes on. */
export const foldSign = (open: boolean, direction: Direction): string => foldSignOf(open, direction);

/**
 * The room around a small button in which a touch still counts, given from the start side. The phone itself takes
 * it as left and right only, so it is turned here.
 */
export function slopFrom(slop: { top: number; start: number; end: number; bottom: number }, direction: Direction): { top: number; left: number; right: number; bottom: number } {
  const [left, right] = direction === "rtl" ? [slop.end, slop.start] : [slop.start, slop.end];
  return { top: slop.top, left, right, bottom: slop.bottom };
}

/**
 * Where a block stands across its day on the home calendar when several share an hour (`lane` of `lanes`, from 0):
 * counted from the day's start side, so the first of them stands nearest the hours' names in every language.
 */
export function laneAcross(lane: number, lanes: number): { start: `${number}%`; width: `${number}%` } {
  return { start: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` };
}

/**
 * Where the little box of an "i" hangs: right under the row it belongs to (`gap` points lower), as wide as that row.
 * The phone measures a row from the left edge in every language, and `left` is counted from that same edge: this is
 * the one place that stays "left" on purpose.
 */
export function boxUnder(row: { x: number; y: number; width: number; height: number }, gap: number): { top: number; left: number; width: number } {
  return { top: row.y + row.height + gap, left: row.x, width: row.width };
}
