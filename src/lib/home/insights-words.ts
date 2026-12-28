/**
 * The sentences of a host's page "Insights" (plans/161-post-results.md; the founder's name for it, 22 December
 * 2026), of the same numbers on her home page, of the numbers under each of her posts, and of the lines about
 * visits to her page (plans/72-page-visits.md): the area "insights"
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3u). Only she ever reads them.
 *
 * Not here, on purpose:
 *  - "Share my link": its own area ("share-link", ./share-link-words.ts), and a sentence stands once.
 *  - A length of time ("9 hours 30 minutes"): the area "lengths" (./length-words.ts).
 *  - Her members, what they pay for a month, and tips: part 4 of the plan. Those stay English for now, in
 *    src/lib/posts/words.ts and src/lib/visits/rules.ts.
 *  - Her followers as a line and the heading over them: the followers' own piece (src/lib/follows/graph-rules.ts).
 *  - "3 requests": the block of a requested time on her calendar says it already (the area "host-calendar",
 *    `askBlock`), and a sentence stands once. `countSaid` reads it from there.
 *
 * `{count}`, `{days}`, `{visits}`, `{requests}`: a number the sentence counts itself; `#` writes it the reader's
 * way, a thousand with its comma. `{amount}`: a length of time or an amount of money, already written. `{day}`: a
 * day of the calendar, already written ("Dec 12"). `{numbers}`: several counted things in a row
 * ("3 requests, 2 from posts"), each a sentence of its own, put in a row by the area "host-card" (`list`).
 *
 * Sentences only. The functions that pick and fill one stand below the object.
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { plainDaySaid, sentenceLanguage } from "./day-names";
import { HOST_CALENDAR_WORDS } from "./host-calendar-words";
import { cardRow, HOST_CARD_WORDS } from "./host-card-words";
import { ENGLISH, type Language } from "./languages";
import { LENGTH_WORDS, lengthSaid } from "./length-words";
import { moneysText, moneyText, type MoneySum } from "./money";
import { say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";

export const INSIGHTS_WORDS = {
  /** The page's title, and the link to it on her home page. */
  title: "Insights",
  /** Over the one graph: her followers as a line, her requests as bars under it. "Last 30 days". */
  graphTitle: "Last {days, plural, one {# day} other {# days}}",
  /**
   * The line right under the heading, over the graph (the founder, 23 December 2026): "9 hours 30 minutes talked ·
   * $412.50 earned". Each amount stands out. A part with nothing to say is not there: never "0 minutes talked",
   * never "$0.00 earned". The same two under each name of "People I talked with".
   */
  talked: "<b>{amount}</b> talked",
  earned: "<b>{amount}</b> earned",
  /** The small "i" at the end of that line: what a screen reader calls it. */
  about: "About these numbers",
  /** What the "i" opens: one short line for each part of the line, with her own numbers in it. */
  aboutTalked: "Talked: {amount} in your calls.",
  aboutEarned: "Earned: {amount} received in these {days, plural, one {# day} other {# days}}, after fees.",

  /** The people she earned from or talked with in the graph's days (the founder, 23 December 2026: not "customers"). */
  customers: {
    title: "People I talked with",
    byEarned: "Most earned",
    byTime: "Most time talked",
    calls: "{count, plural, one {# call} other {# calls}}",
    showAll: "{count, plural, one {Show all #} other {Show all #}}",
  },

  // Counted things, each said alone or in a row with others.
  followers: "{count, plural, one {# follower} other {# followers}}",
  // (Under the graph, every request sent to her in those days, "25 requests": the area "host-calendar", `askBlock`.)
  posts: "{count, plural, one {# post} other {# posts}}",
  /** Beside the total, with a small square in the bars' second colour: the requests that came from a post. Not shown for none. */
  fromPosts: "{count, plural, one {# from a post} other {# from posts}}",
  /** And the requests made while she was "Available now" (the founder's words). Not shown for none. */
  fromNow: "{count, plural, one {# from Available now} other {# from Available now}}",

  /** One day of a graph, under the pointer: "Dec 12: 120 followers, 3 requests, 2 from posts". */
  dayNumbers: "{day}: {numbers}",
  /** The same as one sentence among others, for someone who cannot see the graph: "Dec 12: 3 requests, 2 from posts." */
  dayNumbersSaid: "{day}: {numbers}.",
  /** The requests of the graph in words, before its days: "Requests, last 30 days: 25, 14 from posts, 6 from Available now." */
  requestsSaid: "Requests, last {days, plural, one {# day} other {# days}}: {numbers}.",

  /** A change of her price, under the graph: "Dec 5 · $50.00 → $60.00 for 30 minutes". The amounts and the length are said as on her page. */
  priceLine: "{day} · {was} → {now} for {length}",
  /** The same for someone who cannot see the arrow. */
  priceSaid: "{day}: your price changed from {was} to {now} for {length}",
  /** And as one sentence among others, where the whole graph is read out. */
  priceSentence: "{day}: your price changed from {was} to {now} for {length}.",

  /** The two orders of the list of her posts: the first is the one she sees first. */
  orderMost: "Most requests",
  orderNewest: "Newest",
  none: "No posts yet.",

  // The chart of requests alone, which a copy of the phone app from before the one graph draws.
  chartTitle: "Requests · last {days, plural, one {# day} other {# days}}",
  /** Beside a dot under that chart: a day she posted. */
  dot: "Post",
  /** That chart in words, before its days: "Last 30 days: 12 requests." */
  chartSaid: "Last {days, plural, one {# day} other {# days}}: {requests, plural, one {# request} other {# requests}}.",

  // The numbers under one of her posts: "320 views · 32 opened your page (10%) · 3 requests · 2 from new people".
  views: "{count, plural, one {# view} other {# views}}",
  opened: "{count, plural, one {# opened your page} other {# opened your page}}",
  /** With the share of the views that led to a press on her name. */
  openedShare: "{count, plural, one {# opened your page} other {# opened your page}} ({share})",
  share: "{percent}%",
  shareUnder: "under 1%",
  fromNew: "{count, plural, one {# from a new person} other {# from new people}}",

  // The lines about visits to her page, under "Share my link" (switched off until the founder switches visit counting on).
  visits: {
    /** "Last 7 days: 42 visits to your page · 3 call requests". */
    last: "Last {days, plural, one {# day} other {# days}}: {visits, plural, one {# visit} other {# visits}} to your page · {requests, plural, one {# call request} other {# call requests}}",
    /** "The 7 days before: 30 visits · 2 call requests". */
    before: "The {days, plural, one {# day} other {# days}} before: {visits, plural, one {# visit} other {# visits}} · {requests, plural, one {# call request} other {# call requests}}",
    estimate: "Visits are an estimate.",
    /** In the first two weeks: since when visits are counted. `{day}`: "December 10". */
    estimateSince: "Visits are an estimate. Counted since {day}.",
  },
} as const;

export type InsightsWords = typeof INSIGHTS_WORDS;

/**
 * What a writer below needs: the area's sentences in the reader's language, with the three areas they borrow from
 * (a length of time, things in a row, and "3 requests" as her calendar says it), and the language itself. English
 * when a caller hands none.
 */
export type InsightsSaid = { words: InsightsWords; lengths: typeof LENGTH_WORDS; row: Pick<typeof HOST_CARD_WORDS, "list">; asked: Pick<typeof HOST_CALENDAR_WORDS, "askBlock">; language: Language };
export const INSIGHTS_ENGLISH: InsightsSaid = { words: INSIGHTS_WORDS, lengths: LENGTH_WORDS, row: HOST_CARD_WORDS, asked: HOST_CALENDAR_WORDS, language: ENGLISH };

/**
 * What is put INTO a sentence follows that sentence: English while the sentence still waits in English, so that
 * no sentence is half one language and half another (`sentenceLanguage`). `sentence` is the reader's, `english`
 * the same entry of the object above.
 */
const within = (said: InsightsSaid, sentence: string, english: string): InsightsSaid => (sentenceLanguage(sentence, english, said.language) === said.language ? said : INSIGHTS_ENGLISH);

/** A number drawn alone, written the reader's way ("1,234"), as `#` writes it inside a sentence. */
export const numberSaid = (value: number, language: string): string => say("{n, plural, other {#}}", { n: value }, language);

type Counted = "followers" | "requests" | "posts" | "fromPosts" | "fromNow" | "views" | "fromNew";

/** One counted thing: "3 requests", "1 from a post". */
export const countSaid = (name: Counted, count: number, said: InsightsSaid = INSIGHTS_ENGLISH): string => say(name === "requests" ? said.asked.askBlock : said.words[name], { count }, said.language);

/** Several of them in a row: "3 requests, 2 from posts". */
const rowSaid = (parts: readonly string[], said: InsightsSaid): string => cardRow(said.row, parts, said.language);

/** A day of the calendar ("2026-12-12") as a graph and a list write it when it stands alone: "Dec 12". */
export const insightsDay = (day: string, said: InsightsSaid = INSIGHTS_ENGLISH): string => plainDaySaid(day, "short", said.language);

/** "Last 30 days", over the graph. */
export const graphTitleSaid = (days: number, said: InsightsSaid = INSIGHTS_ENGLISH): string => say(said.words.graphTitle, { days }, said.language);

/**
 * A length of talk time: "45 minutes", "1 hour", "9 hours 30 minutes". To the nearest minute; null for less than
 * half a minute, which is not said.
 */
export function talkSaid(seconds: number, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  return minutes <= 0 ? null : lengthSaid(said.lengths, minutes, said.language);
}

/** "9 hours 30 minutes talked", the amount to stand out. Null with nothing to say. */
export function talkedParts(seconds: number, said: InsightsSaid = INSIGHTS_ENGLISH): SentencePart[] | null {
  const amount = talkSaid(seconds, within(said, said.words.talked, INSIGHTS_WORDS.talked));
  return amount === null ? null : sentenceParts(said.words.talked, { amount }, {}, said.language);
}

/**
 * What she earned as it is written, for the place of the one amount in a sentence: "$412.50", and for a host who
 * earned in two moneys "$80.00 + A$40.00" (plans/182-a-hosts-own-currency.md, rule 4; part 12: each money added up
 * by itself, in the order the list comes in). A number is US-dollar cents. Null for nothing: a sum that is not
 * above nothing is never written.
 */
export function earnedAmount(earned: number | readonly MoneySum[]): string | null {
  const sums = (typeof earned === "number" ? [{ currency: "usd", cents: earned }] : earned).filter((one) => one.cents > 0);
  return sums.length > 0 ? moneysText(sums) : null;
}

/** "$412.50 earned", the amount to stand out. Null for nothing: never "$0.00 earned". `earned`: US-dollar cents, or her sums by money. */
export function earnedParts(earned: number | readonly MoneySum[], said: InsightsSaid = INSIGHTS_ENGLISH): SentencePart[] | null {
  const amount = earnedAmount(earned);
  return amount === null ? null : sentenceParts(said.words.earned, { amount }, {}, said.language);
}

/** "Talked: 9 hours 30 minutes in your calls." Null with nothing to say. */
export function aboutTalkedSaid(seconds: number, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  const amount = talkSaid(seconds, within(said, said.words.aboutTalked, INSIGHTS_WORDS.aboutTalked));
  return amount === null ? null : say(said.words.aboutTalked, { amount }, said.language);
}

/** "Earned: $897.75 received in these 30 days, after fees." `earned`: US-dollar cents, or her sums by money ("Earned: $80.00 + A$40.00 received …"). */
export const aboutEarnedSaid = (earned: number | readonly MoneySum[], days: number, said: InsightsSaid = INSIGHTS_ENGLISH): string =>
  say(said.words.aboutEarned, { amount: typeof earned === "number" ? moneyText(earned) : moneysText(earned), days }, said.language);

/** "9 calls", under a name of "People I talked with". */
export const callsSaid = (count: number, said: InsightsSaid = INSIGHTS_ENGLISH): string => say(said.words.customers.calls, { count }, said.language);

/** "Show all 23", under the first few of them. */
export const showAllSaid = (count: number, said: InsightsSaid = INSIGHTS_ENGLISH): string => say(said.words.customers.showAll, { count }, said.language);

/**
 * One day of the one graph, under the pointer: "Dec 12: 120 followers, 3 requests, 2 from posts". Only the parts
 * that are drawn (`followers` is null without the line), and never "0 requests": a day without a request says
 * only its followers, and nothing at all (null) when there is no line either.
 */
export function graphDaySaid(day: string, followers: number | null, requests: number, fromPosts: number, said: InsightsSaid = INSIGHTS_ENGLISH): string | null {
  const inside = within(said, said.words.dayNumbers, INSIGHTS_WORDS.dayNumbers);
  const parts = [followers === null ? null : countSaid("followers", followers, inside), requests > 0 ? countSaid("requests", requests, inside) : null, requests > 0 && fromPosts > 0 ? countSaid("fromPosts", fromPosts, inside) : null].flatMap((one) => one ?? []);
  return parts.length > 0 ? say(said.words.dayNumbers, { day: insightsDay(day, inside), numbers: rowSaid(parts, inside) }, said.language) : null;
}

/**
 * The requests of the one graph in words, for someone who cannot see it: "Requests, last 30 days: 25, 14 from
 * posts, 6 from Available now.", then each day that has one: " Dec 12: 3 requests, 2 from posts."
 */
export function requestsSaid(total: number, fromPosts: number, fromNow: number, days: ReadonlyArray<{ day: string; requests: number; fromPosts: number }>, said: InsightsSaid = INSIGHTS_ENGLISH): string {
  const first = within(said, said.words.requestsSaid, INSIGHTS_WORDS.requestsSaid);
  const each = within(said, said.words.dayNumbersSaid, INSIGHTS_WORDS.dayNumbersSaid);
  const numbers = [numberSaid(total, first.language), fromPosts > 0 ? countSaid("fromPosts", fromPosts, first) : null, fromNow > 0 ? countSaid("fromNow", fromNow, first) : null].flatMap((one) => one ?? []);
  return [
    say(said.words.requestsSaid, { days: days.length, numbers: rowSaid(numbers, first) }, said.language),
    ...days
      .filter((day) => day.requests > 0)
      .map((day) => say(said.words.dayNumbersSaid, { day: insightsDay(day.day, each), numbers: rowSaid([countSaid("requests", day.requests, each), ...(day.fromPosts > 0 ? [countSaid("fromPosts", day.fromPosts, each)] : [])], each) }, said.language)),
  ].join(" ");
}

/** One day of the chart of requests alone: "Dec 12: 3 requests, 2 posts"; `sentence` true for the same with its full stop. */
export function chartDaySaid(day: string, requests: number, posts: number, said: InsightsSaid = INSIGHTS_ENGLISH, sentence = false): string {
  const name = sentence ? "dayNumbersSaid" : "dayNumbers";
  const inside = within(said, said.words[name], INSIGHTS_WORDS[name]);
  return say(said.words[name], { day: insightsDay(day, inside), numbers: rowSaid([countSaid("requests", requests, inside), ...(posts > 0 ? [countSaid("posts", posts, inside)] : [])], inside) }, said.language);
}

/** That whole chart in words, for someone who cannot see it: the total, then each day that has a request or a post. */
export function chartSaid(days: ReadonlyArray<{ day: string; requests: number; posts: number }>, said: InsightsSaid = INSIGHTS_ENGLISH): string {
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  return [say(said.words.chartSaid, { days: days.length, requests: total }, said.language), ...days.filter((day) => day.requests > 0 || day.posts > 0).map((day) => chartDaySaid(day.day, day.requests, day.posts, said, true))].join(" ");
}

/** A change of her price as it is written under the graph, as it is read out, and as a sentence of the graph read out whole. `was` and `now`: the amounts as her page says them; `minutes`: the call length they are for. */
export function priceSaid(change: { day: string; was: string; now: string; minutes: number }, said: InsightsSaid = INSIGHTS_ENGLISH): { line: string; said: string; sentence: string } {
  const one = (name: "priceLine" | "priceSaid" | "priceSentence") => {
    const inside = within(said, said.words[name], INSIGHTS_WORDS[name]);
    return say(said.words[name], { day: insightsDay(change.day, inside), was: change.was, now: change.now, length: lengthSaid(inside.lengths, change.minutes, inside.language) }, said.language);
  };
  return { line: one("priceLine"), said: one("priceSaid"), sentence: one("priceSentence") };
}
