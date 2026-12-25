/**
 * A place worked out in numbers on a page that may be written from the right (plans/171, part 6, rule 4: Arabic).
 *
 * A calendar's days run from the side the page starts on: from the left for Maya, from the right for Noor, who
 * reads Arabic. The browser lays the days out that way by itself. What is worked out in numbers here must follow:
 * a pointer over the third day marks the third day, a block's share of its day counts from the day's start side,
 * and a box that opens beside a button opens toward the inside of the page. Kept as plain functions, each with a
 * test that turns the page.
 */

type Sides = { left: number; right: number };

/**
 * Whether the page runs from the right where this piece stands. Read from the page itself (the direction the
 * browser worked out for the piece), so no page has to hand it down.
 */
export function fromRight(node: Element | null | undefined): boolean {
  return node ? getComputedStyle(node).direction === "rtl" : false;
}

/**
 * Which of the day columns is under a pointer's x: its place in the list, or -1. Each column is found by its own
 * edges on the screen, never by "the first is the leftmost": on a page written from the right the first day is
 * the rightmost.
 *
 * `near`: for a drag that has left the days, the column nearest to the pointer (the first day when the pointer is
 * beyond the first day's outer edge, the last day beyond the last one's). Without it a pointer beside the days is
 * on no day.
 */
export function columnUnder(columns: ReadonlyArray<Sides>, x: number, near = false): number {
  const inside = columns.findIndex((one) => x >= one.left && x < one.right);
  if (inside !== -1 || !near) return inside;
  let nearest = -1;
  let least = Infinity;
  columns.forEach((one, at) => {
    const away = x < one.left ? one.left - x : x - one.right;
    if (away < least) {
      least = away;
      nearest = at;
    }
  });
  return nearest;
}

/**
 * Where a box that opens beside a pressed thing begins, in dots from the window's left edge. Its start edge
 * stands at the pressed thing's start edge and the box runs on toward the inside of the page: to the right of
 * the thing's left edge for Maya, to the left of its right edge for Noor (`rtl`). Never nearer than `edge` to
 * either side of the window; where the box is wider than the window it keeps to the left edge, as before.
 */
export function leftBeside(pressed: Sides, width: number, windowWidth: number, edge: number, rtl: boolean): number {
  const wanted = rtl ? pressed.right - width : pressed.left;
  return Math.max(edge, Math.min(wanted, windowWidth - width - edge));
}

/**
 * A block's share of its day when several stand side by side (lane 0 of 3 is the first third): counted from the
 * side the day starts on, with a dot of air at each side.
 */
export function lanePlace(lane: number, lanes: number): { insetInlineStart: string; width: string } {
  return { insetInlineStart: `calc(${(lane / lanes) * 100}% + 1px)`, width: `calc(${100 / lanes}% - 2px)` };
}

/** How far a thing stands in from the start side and from the end side of what it stands in. */
export function betweenSides(start: number | string, end: number | string): { insetInlineStart: number | string; insetInlineEnd: number | string } {
  return { insetInlineStart: start, insetInlineEnd: end };
}
