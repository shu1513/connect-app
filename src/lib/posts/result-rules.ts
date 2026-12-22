/**
 * Post results (plans/161-post-results.md): the plain rules. No database here.
 *
 * Maya is a host. Her page "Post results" has a chart on top: every request for a call that was sent to her, day
 * by day, for the last 28 days on her own clock, with a dot on each day she posted (R7). The chart claims nothing
 * about which post brought which request. Under it stand her newest posts.
 */
import { dayOf } from "@/lib/home/rules";

export const RESULTS = {
  /** The chart: today on her own clock and the 27 days before (R7). */
  chartDays: 28,
  /** How many of her posts stand under the chart, the newest first. */
  listed: 30,
  /** How many of her text posts are read at most: she can keep 3 of a day, so the chart's days never hold more. */
  textsRead: 100,
  /** The tallest bar, in pixels. */
  barPixels: 64,
} as const;

const DAY_MS = 24 * 3_600_000;

/** One day of the chart: "2026-12-12", "Dec 12", the requests sent to her that day and the posts that went up. */
export type ChartDay = { day: string; label: string; requests: number; posts: number };

/** A calendar day as the chart and the list write it: "Dec 12". */
export function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00.000Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/**
 * A moment before the first day of the chart begins, whatever her time zone: requests are read from here on, and
 * the ones of a day the chart does not hold are left out when they are put into their days.
 */
export const chartFrom = (now: Date): Date => new Date(now.getTime() - (RESULTS.chartDays + 1) * DAY_MS);

/**
 * The chart's days, the oldest first and today last, each with how many requests were sent to her and how many
 * posts went up on that day. A day is a day on her own clock: a request sent at 11 PM her time counts for that
 * evening, wherever the customer is. Days are counted on the calendar, so the day the clocks change is a day like
 * any other.
 */
export function chartDays(now: Date, timeZone: string, requests: readonly Date[], posts: readonly Date[]): ChartDay[] {
  const [year, month, date] = dayOf(now, timeZone).split("-").map(Number);
  const perDay = (moments: readonly Date[]) => {
    const counted = new Map<string, number>();
    for (const moment of moments) {
      const day = dayOf(moment, timeZone);
      counted.set(day, (counted.get(day) ?? 0) + 1);
    }
    return counted;
  };
  const [asked, posted] = [perDay(requests), perDay(posts)];
  return Array.from({ length: RESULTS.chartDays }, (_, at) => {
    const day = new Date(Date.UTC(year, month - 1, date - (RESULTS.chartDays - 1 - at))).toISOString().slice(0, 10);
    return { day, label: dayLabel(day), requests: asked.get(day) ?? 0, posts: posted.get(day) ?? 0 };
  });
}

/** How tall a day's bar is: the busiest day is the tallest, and a day with one request can still be seen. No bar for no request. */
export function barPixels(requests: number, most: number): number {
  if (requests <= 0 || most <= 0) return 0;
  return Math.max(4, Math.round((requests / most) * RESULTS.barPixels));
}

/** The day a post went up, on her own clock, as the list writes it: "Dec 12", and with its year once that is not this year. */
export function postDay(at: Date, now: Date, timeZone: string): string {
  const day = dayOf(at, timeZone);
  return day.slice(0, 4) === dayOf(now, timeZone).slice(0, 4) ? dayLabel(day) : `${dayLabel(day)}, ${day.slice(0, 4)}`;
}

// ---------------------------------------------------------------------------
// Part 2: the numbers under each post.
// ---------------------------------------------------------------------------

/** The rules of the counting (plans/161-post-results.md, R1 to R12). */
export const COUNTING = {
  /** A view: at least this much of the post on the screen (R1) ... */
  viewPart: 0.5,
  /** ... for this long, in milliseconds. */
  viewMs: 1000,
  /** A request counts for the post whose name he pressed within so many minutes before (R3). The press note lives as long. */
  pressMinutes: 30,
  /** Counting for a post stops so many days after it went up (R10). */
  days: 7,
  /** A host with fewer followers than this gets no numbers per post (R8, the founder: "do 5"). */
  followersNeeded: 5,
  /** How many posts one signal names at most: as many as the feed hands out at a time. */
  perSignal: 10,
} as const;

/** The earliest moment a post may have gone up to still be counted now (R10). */
export const countedSince = (now: Date): Date => new Date(now.getTime() - COUNTING.days * DAY_MS);

/** The earliest moment of a press that a request sent now still counts for (R3). */
export const pressedSince = (now: Date): Date => new Date(now.getTime() - COUNTING.pressMinutes * 60_000);

export type PostNumbers = { views: number; opens: number; requests: number; newRequests: number };

const some = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

/**
 * The share of the views that led to a press on her name: "10%". None without a view, and none where more presses
 * than views were counted (a quick press can come before the one-second view): a share above 100% would say nothing.
 */
export function openShare(views: number, opens: number): string | null {
  if (views <= 0 || opens <= 0 || opens > views) return null;
  const percent = Math.round((opens / views) * 100);
  return percent < 1 ? "under 1%" : `${percent}%`;
}

/**
 * The line under one of her posts: "320 views · 32 opened your page (10%) · 3 requests · 2 from new people". The
 * last part only while it is above zero (R14). No line at all while views, presses and requests are all zero
 * (R12): never "0 views".
 */
export function resultLine(numbers: PostNumbers): string | null {
  const { views, opens, requests, newRequests } = numbers;
  if (views <= 0 && opens <= 0 && requests <= 0) return null;
  const share = openShare(views, opens);
  const parts = [some(views, "view", "views"), `${opens.toLocaleString("en-US")} opened your page${share ? ` (${share})` : ""}`, some(requests, "request", "requests")];
  if (newRequests > 0) parts.push(newRequests === 1 ? "1 from a new person" : `${newRequests.toLocaleString("en-US")} from new people`);
  return parts.join(" · ");
}
