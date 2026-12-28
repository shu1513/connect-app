/**
 * Post results (plans/161-post-results.md): the plain rules. No database here.
 *
 * Maya is a host. Her page "Post results" has a chart on top: every request for a call that was sent to her, day
 * by day, for the last 30 days on her own clock, with a dot on each day she posted (R7). The chart claims nothing
 * about which post brought which request. Under it stand her newest posts.
 */
import { plainDaySaid, sentenceLanguage } from "@/lib/home/day-names";
import { countSaid, INSIGHTS_ENGLISH, INSIGHTS_WORDS, talkSaid, type InsightsSaid } from "@/lib/home/insights-words";
import { sumByMoney, type MoneySum } from "@/lib/home/money";
import { dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";

export const RESULTS = {
  /** The chart: today on her own clock and the 29 days before (R7). 30 days since 24 December 2026 (the founder: people think in months, and 28 looked odd); 28 before. */
  chartDays: 30,
  /** How many of her posts stand under the chart, the newest first. */
  listed: 30,
  /** How many of her text posts are read at most: she can keep 3 of a day, so the chart's days never hold more. */
  textsRead: 100,
  /** The tallest bar, in pixels. */
  barPixels: 64,
  /** How long a day's number of requests from a post, and a change of her price, are kept (part 5): the graph's 30 days and five days to spare. Left at 35 when the graph went from 28 days to 30 (24 December 2026): nothing is kept longer than before, and the Privacy Policy's "35 days" stays true. */
  keptDays: 35,
  /** How many of her posts that brought requests stand on her home page (part 5, choice F). */
  homePosts: 3,
  /** How many changes of her price the graph marks at most: the last two of its 30 days (F20). */
  priceMarks: 2,
  /** How many of her customers of the graph's days are listed before "Show all 23" (part 7). */
  customersShown: 5,
} as const;

const DAY_MS = 24 * 3_600_000;

/**
 * One day of the chart: "2026-12-12", "Dec 12", the requests sent to her that day and the posts that went up. And
 * how many of those requests came from a post (part 5): never more than the day's requests.
 */
export type ChartDay = { day: string; label: string; requests: number; posts: number; fromPosts: number };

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
 * The first moment of a day on a clock ("2026-11-26", "America/Los_Angeles"): where the graph's first day begins.
 * Looked for in steps of 15 minutes from the earliest it can be (a clock 14 hours ahead), with the very reading of
 * days the graph uses (`dayOf`), so a payment and a request of the same moment never fall on two different days.
 */
export function dayBegins(day: string, timeZone: string): Date {
  let at = Date.parse(`${day}T00:00:00.000Z`) - 14 * 60 * 60_000;
  // (Two days of steps at most: no clock is further from UTC than that.)
  for (let step = 0; step < 2 * 24 * 4 && dayOf(new Date(at), timeZone) < day; step++) at += 15 * 60_000;
  return new Date(at);
}

/** The graph's days as two moments on her clock: where its first day begins, and where its last day (today) ends. */
export function graphMoments(now: Date, timeZone: string): { from: Date; before: Date } {
  const [year, month, date] = dayOf(now, timeZone).split("-").map(Number);
  const day = (back: number) => new Date(Date.UTC(year, month - 1, date - back)).toISOString().slice(0, 10);
  return { from: dayBegins(day(RESULTS.chartDays - 1), timeZone), before: dayBegins(day(-1), timeZone) };
}

/**
 * Her customers of the graph's days in one of their two orders (part 7): by what she earned from them, or by how
 * long they talked; the other number decides between two who are level, then the name, and between two of one
 * name and the same numbers their account's id: the order never depends on how the database handed them over.
 *
 * A host who earned in two moneys (plans/182-a-hosts-own-currency.md, rule 4; part 12): cents of two moneys are
 * never added and never compared, and no exchange rate is used. `cents` is what she earned from the person in the
 * money of her price today, and that decides first, the largest first; `otherCents` are the amounts in her other
 * moneys, the same moneys in the same order for everyone, and decide between two who are level in the first.
 */
export function customerOrder<T extends { id: string; name: string; cents: number; seconds: number; otherCents?: readonly number[] }>(customers: readonly T[], by: "earned" | "time"): T[] {
  const others = (a: T, b: T): number => {
    const [mine, theirs] = [a.otherCents ?? [], b.otherCents ?? []];
    for (let at = 0; at < Math.max(mine.length, theirs.length); at++) if ((theirs[at] ?? 0) !== (mine[at] ?? 0)) return (theirs[at] ?? 0) - (mine[at] ?? 0);
    return 0;
  };
  const money = (a: T, b: T): number => b.cents - a.cents || others(a, b);
  const time = (a: T, b: T): number => b.seconds - a.seconds;
  return [...customers].sort((a, b) => (by === "earned" ? money(a, b) || time(a, b) : time(a, b) || money(a, b)) || a.name.localeCompare(b.name, "en") || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * The moneys those people's amounts are in, each once: the money of her price today first, the others by their
 * letters (the order `sumByMoney` gives, asked here with one for each amount so that no money falls away).
 */
export function moneysOf(sums: ReadonlyArray<readonly MoneySum[]>, first: string): string[] {
  return sumByMoney(sums.flat().map(({ currency }) => ({ currency, cents: 1 })), first).map((one) => one.currency);
}

/**
 * One person's amounts as `customerOrder` reads them: `cents` in the first of her moneys, `otherCents` in each of
 * the others, nothing where the person paid nothing in a money. A host with one money has no `otherCents` at all.
 */
export function orderCents(sums: readonly MoneySum[], moneys: readonly string[]): { cents: number; otherCents?: number[] } {
  const [cents = 0, ...otherCents] = moneys.map((code) => sums.find((one) => one.currency === code)?.cents ?? 0);
  return otherCents.length > 0 ? { cents, otherCents } : { cents };
}

/**
 * The chart's days, the oldest first and today last, each with how many requests were sent to her and how many
 * posts went up on that day. A day is a day on her own clock: a request sent at 11 PM her time counts for that
 * evening, wherever the customer is. Days are counted on the calendar, so the day the clocks change is a day like
 * any other.
 */
export function chartDays(now: Date, timeZone: string, requests: readonly Date[], posts: readonly Date[], fromPosts: ReadonlyMap<string, number> = new Map()): ChartDay[] {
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
    const requested = asked.get(day) ?? 0;
    // (Her clock can change between the counting and the reading: a day never shows more "from posts" than it has requests.)
    return { day, label: dayLabel(day), requests: requested, posts: posted.get(day) ?? 0, fromPosts: Math.max(0, Math.min(requested, fromPosts.get(day) ?? 0)) };
  });
}

/**
 * A length of talk time as the line over the graph writes it (part 6): "45 minutes", "1 hour", "9 hours 30 minutes".
 * To the nearest minute; null for less than half a minute, which is not said. `said`: the area "insights" in the
 * reader's language (English when left out), here and below.
 */
export function talkWords(seconds: number, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  return talkSaid(seconds, said);
}

/** How tall a day's bar is: the busiest day is the tallest, and a day with one request can still be seen. No bar for no request. */
export function barPixels(requests: number, most: number): number {
  if (requests <= 0 || most <= 0) return 0;
  return Math.max(4, Math.round((requests / most) * RESULTS.barPixels));
}

/**
 * A day's bar in two colours (part 5): how tall the whole bar is, and how much of it, from the bottom, is the
 * requests that came from a post. The height is worked out once for the whole bar and then shared, and each colour
 * that has a request gets at least one pixel.
 */
export function barParts(requests: number, fromPosts: number, most: number): { whole: number; warm: number } {
  const whole = barPixels(requests, most);
  if (whole === 0 || fromPosts <= 0) return { whole, warm: 0 };
  if (fromPosts >= requests) return { whole, warm: whole };
  return { whole, warm: Math.min(whole - 1, Math.max(1, Math.round((whole * fromPosts) / requests))) };
}

/**
 * Whether a day's number over its bar has no room on a phone. A number of three digits is wider than a day's
 * column there, and runs into the number or the bar of a day beside it that has requests too. A number of two
 * digits fills its column: beside another of two digits or more the two read as one ("98" and "99" as "9899").
 * Such a number is left out on a narrow screen (the bar, the total and the spoken sentence still say it); on a
 * wide one all fit.
 */
export function crowdedNumber(requests: readonly number[], index: number): boolean {
  const beside = [requests[index - 1] ?? 0, requests[index + 1] ?? 0];
  if (requests[index] >= 100) return beside.some((other) => other > 0);
  return requests[index] >= 10 && beside.some((other) => other >= 10);
}

/**
 * The changes of her price that the graph marks (part 5, F20): the last two of the graph's own days (`days`, the 28
 * day keys), the earlier first, each on the day of its moment on her clock of now. A change from or to a price of
 * zero is never among them: the graph never says "free".
 */
export function priceMarks<T extends { changedAt: Date; wasPer15Cents: number; nowPer15Cents: number }>(changes: readonly T[], days: ReadonlySet<string>, timeZone: string): Array<T & { day: string }> {
  return changes
    .filter((change) => change.wasPer15Cents > 0 && change.nowPer15Cents > 0 && change.wasPer15Cents !== change.nowPer15Cents)
    .map((change) => ({ ...change, day: dayOf(change.changedAt, timeZone) }))
    .filter((change) => days.has(change.day))
    .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime())
    .slice(-RESULTS.priceMarks);
}

/** The first calendar day whose number of requests from a post is still kept: 35 days before today, by the calendar (UTC). Older days are deleted. */
export function keptFromDay(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - RESULTS.keptDays)).toISOString().slice(0, 10);
}

/** The earliest moment of a change of her price that is still kept: 35 days ago. */
export const keptSince = (now: Date): Date => new Date(now.getTime() - RESULTS.keptDays * DAY_MS);

/**
 * "Most requests" (part 5): her posts that went up on one of the graph's days (`days`, the 28 day keys), the one with the most requests
 * first; with the same number, the newer one first; so the posts without a request follow, the newest first. Cut to
 * the list's 30 only after the ordering: the best post may be an old one.
 */
export function byMostRequests<T extends { id: string; at: Date; requests: number }>(posts: readonly T[], days: ReadonlySet<string>, timeZone: string): T[] {
  return posts
    .filter((post) => days.has(dayOf(post.at, timeZone)))
    .sort((a, b) => b.requests - a.requests || b.at.getTime() - a.at.getTime() || (a.id < b.id ? -1 : 1))
    .slice(0, RESULTS.listed);
}

/**
 * The day a post went up, on her own clock, as the list writes it: "Dec 12", and with its year once that is not
 * this year. It stands alone in its row, so it is written the reader's way at once.
 */
export function postDay(at: Date, now: Date, timeZone: string, said: InsightsSaid = INSIGHTS_ENGLISH): string {
  const day = dayOf(at, timeZone);
  return plainDaySaid(day, day.slice(0, 4) === dayOf(now, timeZone).slice(0, 4) ? "short" : "shortYear", said.language);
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

/**
 * The share of the views that led to a press on her name: "10%". None without a view, and none where more presses
 * than views were counted (a quick press can come before the one-second view): a share above 100% would say nothing.
 */
export function openShare(views: number, opens: number, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  if (views <= 0 || opens <= 0 || opens > views) return null;
  const percent = Math.round((opens / views) * 100);
  return percent < 1 ? said.words.shareUnder : say(said.words.share, { percent }, said.language);
}

/** "32 opened your page (10%)", or without the share where there is none to say. */
function openedSaid(views: number, opens: number, said: InsightsSaid): string {
  // The share stands inside the sentence, so it follows it: English while the sentence still waits.
  const share = openShare(views, opens, sentenceLanguage(said.words.openedShare, INSIGHTS_WORDS.openedShare, said.language) === said.language ? said : INSIGHTS_ENGLISH);
  return share ? say(said.words.openedShare, { count: opens, share }, said.language) : say(said.words.opened, { count: opens }, said.language);
}

/**
 * One of her posts in the list on "Insights" (part 5, choice C): "6 requests · 4 from new people" to stand out, and
 * under it, quieter, "540 views · 61 opened your page (11%)". A line with nothing to say is left out: never
 * "0 requests". (The dot between two parts is drawn; each part is a sentence of its own.)
 */
export function resultParts(numbers: PostNumbers, said: InsightsSaid = INSIGHTS_ENGLISH): { requests: string | null; views: string | null } {
  const { views, opens, requests, newRequests } = numbers;
  return {
    requests: requests > 0 ? [countSaid("requests", requests, said), ...(newRequests > 0 ? [countSaid("fromNew", newRequests, said)] : [])].join(" · ") : null,
    views: views > 0 || opens > 0 ? `${countSaid("views", views, said)} · ${openedSaid(views, opens, said)}` : null,
  };
}

/**
 * The line under one of her posts: "320 views · 32 opened your page (10%) · 3 requests · 2 from new people". The
 * last part only while it is above zero (R14). No line at all while views, presses and requests are all zero
 * (R12): never "0 views".
 */
export function resultLine(numbers: PostNumbers, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  const { views, opens, requests, newRequests } = numbers;
  if (views <= 0 && opens <= 0 && requests <= 0) return null;
  const parts = [countSaid("views", views, said), openedSaid(views, opens, said), countSaid("requests", requests, said)];
  if (newRequests > 0) parts.push(countSaid("fromNew", newRequests, said));
  return parts.join(" · ");
}
