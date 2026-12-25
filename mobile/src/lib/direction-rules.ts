/**
 * A language written from right to left (Arabic) lays the apps' screens out from the right
 * (plans/171-the-app-in-your-language/06-arabic-from-the-right.md). `start` and `end` in a look follow that by
 * themselves. Here: the few things that do not, each a plain rule. No screen code.
 */
export type Direction = "ltr" | "rtl";

/**
 * The unseen letter that says "this line runs from the right" (Unicode's right-to-left mark). A phone lays a line
 * of text out by its first letter, whatever the screen's direction: a sign in front of an English word would stay
 * on the word's left. With this letter first, the sign stands at the line's start, on the right.
 */
const FROM_RIGHT = "\u200F";

/**
 * A drawn sign that points along the reading (rule 3), as it is written in the direction in effect:
 * "‹" (back), "›" (this row opens), "▸" (a part folded shut) and "▾" (the same part open, which points down in
 * every language but stands at the line's start like "▸").
 *
 * "‹" and "›" are a pair like two brackets: in a line that runs from the right the phone itself draws each as
 * the other, so the letter stays and only the line is turned. A triangle is no such pair: "▸" becomes "◂".
 */
export function signFor(sign: "‹" | "›" | "▸" | "▾", direction: Direction): string {
  if (direction !== "rtl") return sign;
  return `${FROM_RIGHT}${sign === "▸" ? "◂" : sign}`;
}

/** The sign in front of a part that folds: shut it points along the reading, open it points down. */
export function foldSign(open: boolean, direction: Direction): string {
  return signFor(open ? "▾" : "▸", direction);
}

/**
 * How far a thing lies from the screen's end side (the right; in Arabic the left), for a box that hangs under it
 * with its end edge on the thing's. `x` and `wide`: where the thing begins, counted from the screen's left as a
 * phone measures it, and how wide it is. `across`: the screen's width.
 */
export function fromEnd(x: number, wide: number, across: number, direction: Direction): number {
  return direction === "rtl" ? x : across - (x + wide);
}

/**
 * How far beyond a thing a press still counts, where the two sides differ: a phone takes these as left and right,
 * so in Arabic the two change places (the wider side stays the one after the words).
 */
export function slopFor<Slop extends { left: number; right: number }>(slop: Slop, direction: Direction): Slop {
  return direction === "rtl" ? { ...slop, left: slop.right, right: slop.left } : slop;
}
