/**
 * The followers graph (plans/161-post-results.md, F1 to F10): the plain rules. No database here.
 *
 * Maya opens her page of numbers and sees a line: how many people followed her at the end of each of the last 28
 * days on her own clock, the same days as the chart of requests under it. Nothing is stored for this: each follow
 * keeps the moment it began, and what ended it has its own moment (his unfollow, a block between the two, his
 * account being paused or closed).
 *
 * Its words are said in the reader's language (plans/171, part 3, piece 3t): they are in the area "people"
 * (src/lib/home/people-words.ts), and `followerLineSaid`, `graphTitleSaid`, `graphDaySaid` and `graphSaidIn` below
 * fill them. The English ones (`followerLine`, `GRAPH_WORDS`, `graphSaid`) are those in English: "Insights", which
 * draws the graph, still reads them.
 */
import { plainDaySaid, sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { followersSaid, PEOPLE_WORDS, type PeopleWords } from "@/lib/home/people-words";
import { say } from "@/lib/home/say";
import { chartDays } from "@/lib/posts/result-rules";

/** One follow of hers: when it began, and when it ended (null: it has not). */
export type FollowSpan = { from: Date; until: Date | null };

/** One day of the graph: "2026-12-12", "Dec 12", and how many people followed her at the end of that day (today: now). */
export type FollowerDay = { day: string; label: string; followers: number };

export type FollowerGraph = {
  /** The 30 days, the oldest first and today last. */
  days: FollowerDay[];
  /** How many followed her at the end of the day before the first day. (No longer said in words; the checks read it.) */
  before: number;
};

/**
 * The graph's days. Someone counts on a day when his follow had begun by the end of that day and had not ended by
 * then (F6): a follow that began on the 12th counts from the 12th on, one that ended on the 15th counts up to the
 * 14th. So today's number is the number of people who follow her right now.
 *
 * `steady` is how many follows began before every day here and have not ended: they count on every day, and are
 * handed over as a number so that a host with many followers does not have each one read. `moving` are the follows
 * that began or ended near these days; one that both began and ended before the first day changes nothing.
 */
export function followerGraph(now: Date, timeZone: string, steady: number, moving: readonly FollowSpan[]): FollowerGraph {
  const days = chartDays(now, timeZone, [], []);
  // The calendar day of a moment on her clock, "2026-12-12", as `dayOf` (src/lib/home/rules.ts) writes it, with one
  // formatter for all her follows: making one for each takes a second for a host who gained 20,000 followers.
  const format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const dayOf = (moment: Date) => {
    const parts = format.formatToParts(moment);
    const part = (type: string) => parts.find((one) => one.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const spans = moving.map((span) => ({ from: dayOf(span.from), until: span.until ? dayOf(span.until) : null }));
  // Day keys ("2026-12-12") sort as the days do.
  const at = (day: string) => steady + spans.filter((span) => span.from <= day && (span.until === null || span.until > day)).length;
  const first = days[0].day;
  return {
    days: days.map(({ day, label }) => ({ day, label, followers: at(day) })),
    before: steady + spans.filter((span) => span.from < first && (span.until === null || span.until >= first)).length,
  };
}

/** No graph for a host whose number was zero on every one of those days (F7). */
export const hasFollowerGraph = (graph: FollowerGraph): boolean => graph.days.some((day) => day.followers > 0);

/**
 * The line under the graph (F5): "128 followers", today's number and nothing else. (Until 23 December 2026 it went
 * on "· 10 more than 28 days ago"; the founder: "we don't need the text". The line itself shows where she came from,
 * with its first number at its left end.)
 */
export function followerLineSaid(words: Pick<PeopleWords, "followers">, graph: FollowerGraph, language: Language): string {
  return followersSaid(words, graph.days.at(-1)?.followers ?? 0, language);
}

/**
 * A day of the graph inside one of its sentences: "Dec 12" as it always was in English, and the reader's way once
 * the sentence is translated (a sentence that still waits in English keeps its English day).
 */
function dayIn(day: FollowerDay, said: string, english: string, language: Language): string {
  const written = sentenceLanguage(said, english, language);
  return written === ENGLISH ? day.label : plainDaySaid(day.day, "short", written) || day.label;
}

/** The heading over the graph, beside "Requests · last 30 days" over the chart under it: "Followers · last 30 days". */
export function graphTitleSaid(words: Pick<PeopleWords, "graphTitle">, days: number, language: Language): string {
  return say(words.graphTitle, { days }, language);
}

/** What a day says under the pointer: "Dec 12: 120 followers". */
export function graphDaySaid(words: Pick<PeopleWords, "graphDay">, day: FollowerDay, language: Language): string {
  return say(words.graphDay, { day: dayIn(day, words.graphDay, PEOPLE_WORDS.graphDay, language), followers: day.followers }, language);
}

// plans/171, part 3: the three below are English for "Insights" (piece 3u), which draws the graph and hands the
// reader's language to the four functions around them when the pieces are joined.
export function followerLine(graph: FollowerGraph): string {
  return followerLineSaid(PEOPLE_WORDS, graph, ENGLISH);
}

/** The words around the graph. */
export const GRAPH_WORDS = {
  /** The heading over it, beside "Requests · last 30 days" over the chart under it. */
  title: (days: number) => graphTitleSaid(PEOPLE_WORDS, days, ENGLISH),
  /** In place of the graph for a host whose number was zero on every day (F7). */
  none: PEOPLE_WORDS.graphNone,
  /** What a day says under the pointer: "Dec 12: 120 followers". */
  daySaid: (day: FollowerDay) => graphDaySaid(PEOPLE_WORDS, day, ENGLISH),
} as const;

/** The drawing's size, in its own units: the line is stretched to the width of the page. */
export const GRAPH = { width: 280, height: 64, pad: 4 } as const;

/**
 * Where the line runs: one point a day, from left to right, between her lowest and her highest number of those
 * days (F4). When the two are the same the line is flat, in the middle. A day's point stands in the middle of the
 * day's share of the width, so it is right over the same day's bar in the chart of requests under it (F3).
 */
export function graphPoints(days: readonly FollowerDay[]): Array<{ x: number; y: number }> {
  const numbers = days.map((day) => day.followers);
  const [low, high] = [Math.min(...numbers), Math.max(...numbers)];
  const room = GRAPH.height - 2 * GRAPH.pad;
  return numbers.map((followers, index) => ({
    x: Math.round(((index + 0.5) / days.length) * GRAPH.width * 100) / 100,
    y: high === low ? GRAPH.height / 2 : Math.round((GRAPH.pad + (1 - (followers - low) / (high - low)) * room) * 100) / 100,
  }));
}

/**
 * Whether the number at an end of the line is written over that end or under it: over, unless the line is higher
 * on one of the three days beside it, where the number would lie on the line. (A line that goes both up and down
 * in those three days can still touch a long number on a narrow screen.)
 */
export function endSide(points: ReadonlyArray<{ y: number }>, end: "first" | "last"): "over" | "under" {
  const at = end === "first" ? points[0] : points[points.length - 1];
  const beside = end === "first" ? points.slice(1, 4) : points.slice(-4, -1);
  return beside.some((point) => point.y < at.y) ? "under" : "over";
}

/**
 * For someone who cannot see the graph: "Followers, last 30 days: from 118 on Nov 23 to 128 on Dec 22. Lowest 117,
 * highest 128." and then each day on which the number changed, with its number: " Nov 27: 117. Dec 5: 128."
 */
export function graphSaidIn(words: Pick<PeopleWords, "graphSaid" | "graphChange">, days: readonly FollowerDay[], language: Language): string {
  const numbers = days.map((day) => day.followers);
  const [first, last] = [days[0], days[days.length - 1]];
  const whole = say(
    words.graphSaid,
    {
      days: days.length,
      first: first.followers,
      firstDay: dayIn(first, words.graphSaid, PEOPLE_WORDS.graphSaid, language),
      last: last.followers,
      lastDay: dayIn(last, words.graphSaid, PEOPLE_WORDS.graphSaid, language),
      lowest: Math.min(...numbers),
      highest: Math.max(...numbers),
    },
    language,
  );
  // Each day on which the number changed is a small sentence of its own, after the first.
  const changes = days.filter((day, index) => index > 0 && day.followers !== days[index - 1].followers).map((day) => say(words.graphChange, { day: dayIn(day, words.graphChange, PEOPLE_WORDS.graphChange, language), followers: day.followers }, language));
  return [whole, ...changes].join(" ");
}

/** The same in English (see `followerLine` above). */
export function graphSaid(days: readonly FollowerDay[]): string {
  return graphSaidIn(PEOPLE_WORDS, days, ENGLISH);
}
