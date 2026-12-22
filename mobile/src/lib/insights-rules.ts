/**
 * The plain logic of the app's screen "Insights" (plans/161-post-results.md, part 4): checking the server's answer
 * before the screen reads it, and where the followers' line and the requests' bars are drawn. No phone in it, so it
 * can be tested on its own.
 *
 * No rule is here: who counts as a follower on a day, which request counts and every sentence are the server's.
 */
import type { AppInsights } from "../../../src/lib/app-door/types";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
/** Words a heading or a button shows: never empty. */
const isLabel = (value: unknown): value is string => typeof value === "string" && value !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
/** A count: a whole number from 0 up. */
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** Whether the server's answer really is "Insights", with the parts the screen reads. */
export function isInsights(value: unknown): value is AppInsights {
  if (!isThing(value) || !isLabel(value.title)) return false;
  const { followers, share, visits, requests, posts } = value;
  if (!isThing(followers) || !isLabel(followers.title)) return false;
  // Either the graph with its line, or the sentence that nobody follows her: never both, and never neither.
  if (followers.days === null) {
    if (!isLabel(followers.none) || followers.line !== null || followers.said !== null) return false;
  } else {
    if (!Array.isArray(followers.days) || followers.days.length === 0 || !followers.days.every((day) => isThing(day) && isLabel(day.label) && isCount(day.followers))) return false;
    if (!isLabel(followers.line) || !isLabel(followers.said) || followers.none !== null) return false;
  }
  // The button shares her page's own address on the web, and nothing else.
  if (share !== null && !(isThing(share) && isLabel(share.label) && isText(share.url) && /^https?:\/\/[^\s]+$/.test(share.url))) return false;
  if (visits !== null && !(Array.isArray(visits) && visits.every(isText))) return false;
  if (!isThing(requests) || !isLabel(requests.title) || !isTextOrNull(requests.total) || !isTextOrNull(requests.dot) || !isText(requests.said)) return false;
  if (!Array.isArray(requests.days) || requests.days.length === 0 || !requests.days.every((day) => isThing(day) && isLabel(day.label) && isCount(day.requests) && isCount(day.posts))) return false;
  if (!Array.isArray(posts) || !posts.every((post) => isThing(post) && isText(post.words) && isText(post.day) && isTextOrNull(post.line))) return false;
  // "No posts yet." is said under an empty list, and nowhere else.
  return posts.length === 0 ? isLabel(value.noPosts) : value.noPosts === null;
}

/** The followers' line: how tall its drawing is, the room kept over and under it, and how thick the line is. */
export const GRAPH = { height: 64, pad: 4, stroke: 2 } as const;
/** The tallest bar of the requests' chart, as on the website. */
export const BAR = 64;

/**
 * Where each day's point of the followers' line lies in a drawing so wide: the lowest number of the days at the
 * bottom, the highest at the top, a number that never changed in the middle. A day's point stands in the middle of
 * its own column, so it is right over the same day's bar in the chart of requests under it.
 */
export function graphPoints(numbers: readonly number[], width: number): { x: number; y: number }[] {
  const [low, high] = [Math.min(...numbers), Math.max(...numbers)];
  const room = GRAPH.height - 2 * GRAPH.pad;
  return numbers.map((followers, index) => ({
    x: ((index + 0.5) / numbers.length) * width,
    y: high === low ? GRAPH.height / 2 : GRAPH.pad + (1 - (followers - low) / (high - low)) * room,
  }));
}

/**
 * The line as thin boxes, one from each day's point to the next (the phone has no drawing tool for a line): where
 * the box lies before it is turned, how long it is, and by how much it is turned around its own middle. Each box
 * reaches half the line's thickness past both points, so two boxes meet without a gap.
 */
export function graphBoxes(points: readonly { x: number; y: number }[]): { left: number; top: number; width: number; turn: number }[] {
  return points.slice(1).map((to, index) => {
    const from = points[index];
    const length = Math.hypot(to.x - from.x, to.y - from.y) + GRAPH.stroke;
    return { left: (from.x + to.x) / 2 - length / 2, top: (from.y + to.y) / 2 - GRAPH.stroke / 2, width: length, turn: Math.atan2(to.y - from.y, to.x - from.x) };
  });
}

/**
 * Whether the number at an end of the line is written over that end or under it: over, unless the line is higher
 * on one of the three days beside it, where the number would lie on the line. As on the website.
 */
export function endSide(points: readonly { y: number }[], end: "first" | "last"): "over" | "under" {
  const at = end === "first" ? points[0] : points[points.length - 1];
  const beside = end === "first" ? points.slice(1, 4) : points.slice(-4, -1);
  return beside.some((point) => point.y < at.y) ? "under" : "over";
}

/** How tall a day's bar is: the day with the most requests is the tallest, and a day with a request is never too low to see. */
export function barHeight(requests: number, most: number): number {
  if (requests <= 0 || most <= 0) return 0;
  return Math.max(4, Math.round((requests / most) * BAR));
}
