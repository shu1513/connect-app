/**
 * The plain logic of the app's screen "Insights" (plans/161-post-results.md, part 4): checking the server's answer
 * before the screen reads it, and where the followers' line and the requests' bars are drawn. No phone in it, so it
 * can be tested on its own.
 *
 * No rule is here: who counts as a follower on a day, which request counts and every sentence are the server's.
 */
import type { AppInsights, AppInsightsGraph, AppInsightsPost } from "../../../src/lib/app-door/types";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
/** Words a heading or a button shows: never empty. */
const isLabel = (value: unknown): value is string => typeof value === "string" && value !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
/** A count: a whole number from 0 up. */
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** Whether the server's answer really is "Insights", with the parts the screen reads. */
/** "People I talked with": at least one row, each with a name and something to say; `byTime` names every row once. */
function isCustomers(value: unknown): boolean {
  if (!isThing(value) || !isLabel(value.title) || !isThing(value.orders) || !isLabel(value.orders.earned) || !isLabel(value.orders.time) || !isThing(value.words) || !isLabel(value.words.earned) || !isLabel(value.words.talked)) return false;
  const { rows, byTime } = value;
  if (!Array.isArray(rows) || rows.length === 0) return false;
  const lineOrNull = (one: unknown) => one === null || isLabel(one);
  if (!rows.every((row) => isThing(row) && lineOrNull(row.key) && isLabel(row.name) && (row.photoId === undefined || lineOrNull(row.photoId)) && lineOrNull(row.member) && lineOrNull(row.earned) && lineOrNull(row.talked) && lineOrNull(row.calls) && (row.earned !== null || row.talked !== null))) return false;
  if (!Array.isArray(byTime) || byTime.length !== rows.length || new Set(byTime).size !== rows.length || !byTime.every((at) => Number.isInteger(at) && at >= 0 && at < rows.length)) return false;
  return isCount(value.shown) && value.shown > 0 && lineOrNull(value.showAll);
}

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
  if (!(posts.length === 0 ? isLabel(value.noPosts) : value.noPosts === null)) return false;
  // Part 5 (the one graph, the two orders, her home screen's part): a server from before it sends none of the three,
  // and its answer is still taken. A server that sends one sends all three, each whole.
  const { graph, orders, home } = value;
  // Part 7, her customers: left out by a server from before it, null with none, or the whole list.
  if (value.customers !== undefined && value.customers !== null && !isCustomers(value.customers)) return false;
  if (graph === undefined && orders === undefined && home === undefined) return true;
  if (!(graph === null || isGraph(graph))) return false;
  if (!isThing(orders) || !isOrder(orders.newest) || !(orders.most === null || isOrder(orders.most))) return false;
  return isThing(home) && isTextOrNull(home.link) && home.link !== "" && Array.isArray(home.posts) && home.posts.every(isPost);
}

const isPost = (value: unknown): value is AppInsightsPost => isThing(value) && isText(value.words) && isText(value.day) && isTextOrNull(value.requests) && isTextOrNull(value.views);
const isOrder = (value: unknown): boolean => isThing(value) && isLabel(value.label) && Array.isArray(value.posts) && value.posts.every(isPost);
/** A sentence under the graph: words, or nothing. Never empty words. */
const isLineOrNull = (value: unknown): value is string | null => value === null || isLabel(value);

/**
 * Whether this is the one graph as the screen can draw it: at least one day; her followers on every day or on
 * none; no day with more requests from posts than requests; and something to draw (a line or a bar).
 */
function isGraph(value: unknown): value is AppInsightsGraph {
  if (!isThing(value) || !isLabel(value.title) || !isText(value.said)) return false;
  // Part 6, the line over the graph: left out by a server from before it. Each part is an amount and its word.
  if (value.totals !== undefined && !(Array.isArray(value.totals) && value.totals.every((one) => isThing(one) && isLabel(one.amount) && isLabel(one.word)))) return false;
  if (value.about !== undefined && value.about !== null && !(isThing(value.about) && isLabel(value.about.label) && Array.isArray(value.about.lines) && value.about.lines.length > 0 && value.about.lines.every(isLabel))) return false;
  const days = value.days;
  if (!Array.isArray(days) || days.length === 0) return false;
  if (!days.every((day) => isThing(day) && isLabel(day.label) && (day.followers === null || isCount(day.followers)) && isCount(day.requests) && isCount(day.fromPosts) && day.fromPosts <= day.requests && typeof day.crowded === "boolean" && isCount(day.prices))) return false;
  const withLine = days.filter((day) => day.followers !== null).length;
  if (withLine !== 0 && withLine !== days.length) return false;
  // Nothing to draw is only sent with the line over the graph: what she talked and earned, her members.
  if (withLine === 0 && !days.some((day) => day.requests > 0) && !value.totals?.length) return false;
  if (!Array.isArray(value.prices) || !value.prices.every((price) => isThing(price) && isLabel(price.line) && isLabel(price.said))) return false;
  // The sentence about her followers stands with the line, and only with it.
  if ((withLine > 0) !== isLabel(value.followers)) return false;
  return isLineOrNull(value.followers) && isLineOrNull(value.requests) && isLineOrNull(value.fromPosts) && isLineOrNull(value.fromNow);
}

/**
 * A part of a line as one sentence, in the order its language puts it (plans/171, piece 3u): plain words, and the
 * words that stand out ("9 hours 30 minutes" in "9 hours 30 minutes talked"). Null when the server sent none (a
 * server from before that piece) or something the screen cannot draw: it then writes the amount and its word one
 * after the other, as before.
 */
export type SentenceBit = string | { bold: string };
export function sentenceOf(value: unknown): SentenceBit[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return value.every((part) => isText(part) || (isThing(part) && isText(part.bold))) ? (value as SentenceBit[]) : null;
}

/** That sentence as plain words, for a screen reader. */
export const sentenceWords = (parts: readonly SentenceBit[]): string => parts.map((part) => (typeof part === "string" ? part : part.bold)).join("");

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
 * reaches half the line's thickness past both points, so two boxes meet without a gap. `left` is the drawing's own
 * left in every language: a graph over time runs from the left (plans/171, part 6, rule 2).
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

/**
 * A day's bar in two colours (plans/161-post-results.md, part 5), as on the website: how tall the whole bar is, and
 * how much of it, from the bottom, is the requests that came from a post. The height is worked out once for the
 * whole bar and then shared, and each colour that has a request gets at least one point.
 */
export function barParts(requests: number, fromPosts: number, most: number): { whole: number; warm: number } {
  const whole = barHeight(requests, most);
  if (whole === 0 || fromPosts <= 0) return { whole, warm: 0 };
  if (fromPosts >= requests) return { whole, warm: whole };
  return { whole, warm: Math.min(whole - 1, Math.max(1, Math.round((whole * fromPosts) / requests))) };
}

/**
 * What a host's home screen shows of her numbers (plans/161-post-results.md, part 5, point 4):
 * - "waiting": no answer yet. Nothing is drawn ("Share my link" is at the top of Home since 29 December 2026).
 * - "new": the answer of a server with part 5. The graph (if there is one), the link, her button, her best posts.
 * - "old": the answer of a server from before part 5, or no answer at all after a failed reading: her button and
 *   the two links the home screen had before ("5 followers", "Insights"), so she is never left without a way.
 */
export function homeNumbersKind(answer: AppInsights | null, failed: boolean): "waiting" | "new" | "old" {
  if (answer) return answer.graph !== undefined && answer.home !== undefined ? "new" : "old";
  return failed ? "old" : "waiting";
}
