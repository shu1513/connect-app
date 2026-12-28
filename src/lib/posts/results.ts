/**
 * Post results (plans/161-post-results.md): what a host's page "Insights" is drawn from. The graph uses the
 * requests that were sent to her, which she already sees, and, since part 5, one small number per day: how many of
 * that day's requests came from a post.
 *
 * Only ever asked for the signed-in person herself: nothing in an address chooses a host.
 */
import { and, eq, gte } from "drizzle-orm";
import { monthTotalCents } from "@/lib/membership/rules";
import { db, schema } from "@/db";
import { earnedOnDays } from "@/lib/home/earned-all-time";
import { INSIGHTS_ENGLISH, priceSaid, type InsightsSaid } from "@/lib/home/insights-words";
import { moneysText, sumByMoney } from "@/lib/home/money";
import { dayOf } from "@/lib/home/rules";
import { switches } from "@/lib/safety/switches";
import { askedOfHost } from "@/lib/people/contacts";
import { countedFor, resultNumbersOf } from "./result-counting";
import { lengthPrice } from "@/lib/profiles/host-page-words";
import { byMostRequests, chartDays, chartFrom, graphMoments, postDay, priceMarks, resultLine, resultParts, RESULTS, type ChartDay, type PostNumbers } from "./result-rules";
import { shownTextPostsOf } from "./text";
import { firstWords } from "./text-rules";
import { earnedTotal, RESULT_WORDS, talkedTotal, type TotalPart } from "./words";
import { postsOfHost } from "./views";

/**
 * Her posts that people can see right now, videos and text posts in one order, the newest first. A video she hid,
 * and a text post that is hidden or taken down, is not among them. Whether her page is open to everyone is the
 * caller's to ask.
 */
async function shownPostsOf(hostId: string): Promise<Array<{ id: string; words: string; at: Date }>> {
  const [videos, texts] = await Promise.all([postsOfHost(hostId), shownTextPostsOf(hostId, RESULTS.textsRead)]);
  return [...videos.map((post) => ({ id: post.id, words: post.words, at: post.publishedAt })), ...texts.map((post) => ({ id: post.id, words: firstWords(post.words), at: post.createdAt }))].sort(
    (a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? -1 : 1),
  );
}

/** Whether she has a post that people can see: only then does her home page name "Post results". For a host whose page is open to everyone. */
export async function hasShownPosts(hostId: string): Promise<boolean> {
  return (await postsOfHost(hostId)).length > 0 || (await shownTextPostsOf(hostId, 1)).length > 0;
}

/**
 * One of her posts in a list: the title of a video or the start of a text post, the day it went up ("Dec 12"), and
 * how it did. `line` is the one line of parts 2 and 4 ("320 views · 32 opened your page (10%) · 3 requests"), which
 * a copy of the app from before part 5 reads. `requests` and `views` are the same numbers as the two lines of part
 * 5: "6 requests · 4 from new people" to stand out, "540 views · 61 opened your page (11%)" under it. Each is null
 * while it has nothing to say, the counting is switched off, or she has fewer than 5 followers.
 */
export type ResultPost = { id: string; words: string; day: string; line: string | null; requests: string | null; views: string | null; count: number };

export type PostResults = {
  /** The graph's 30 days, the oldest first. */
  days: ChartDay[];
  /** How many of the requests of those days came from a post: the sum of what the bars show in their second colour. */
  fromPosts: number;
  /** How many of them were made while she was "Available now" (F23). */
  fromNow: number;
  /**
   * The line over the graph (part 6): how long she talked in her calls and what she earned, by the payments charged
   * on the graph's days ("9 hours 30 minutes" + "talked", "$412.50" + "earned"). Everything she earned as a host is
   * in the amount, as in "All time" over her calendar; her members' calls are in both. A part with nothing to say
   * is left out, so the list can be empty: then there is no line. Her own, so not a matter of the 5 followers or
   * the counting's switch. Each part knows its kind and its number; a screen says it as a sentence in the reader's
   * language (`totalSaid`, ./words.ts). What she earned is added up in each money by itself
   * (plans/182-a-hosts-own-currency.md, rule 4; part 12): a host who earned in two reads "$80.00 + A$40.00" +
   * "earned", the money of her price today first.
   */
  totals: TotalPart[];
  /**
   * What stands after those on the same line: how many members she has at this moment and what they pay for a
   * month, added up ("12" + "members", "$300.00" + "a month"). The sum is what the members pay, before the fee
   * for hosting, by each member's own time and price as her list of members says them. Empty for a host without
   * a member, and when the members could not be read. Apart from `totals`, because the phone apps leave it out
   * while memberships are switched off for them. Members who pay in two moneys are one count and two sums:
   * "12" + "members", "$200.00 + A$100.00" + "a month".
   */
  members: TotalPart[];
  /** Whether tips are switched on: only then does the "i" at the end of that line say "tips included". */
  tips: boolean;
  /**
   * The changes of her own price on the graph's days (F20): the last two, the earlier first. `day` is the graph's
   * day the mark stands under; `line` is what is written under the graph, "Dec 5 · $50.00 → $60.00 for 30 minutes";
   * `said` the same for a screen reader, `sentence` that with its full stop, for where the whole graph is read
   * out. Her own, so not a matter of the 5 followers or the counting's switch. Both prices of a change are written
   * in the money they were in (`host_price_changes.currency`): "Dec 5 · A$50.00 → A$60.00 for 30 minutes".
   */
  prices: Array<{ day: string; line: string; said: string; sentence: string }>;
  /** Her newest posts, at most 30: the order "Newest". */
  posts: ResultPost[];
  /**
   * The order "Most requests": her posts of the graph's 30 days, the one with the most requests first. Null when
   * there is nothing to order by: no post of those days has a request, the counting is off, or she has fewer than 5
   * followers. The row of two choices is only there when this is.
   */
  most: ResultPost[] | null;
  /** The handle of her page while it is open to everyone (approved and not hidden): what "Share my link" shares. Null otherwise. */
  handle: string | null;
};

/**
 * The page "Insights" of one host at this moment: every request that was sent to her in the last 30 days, on the
 * day it was sent by her own clock, whatever became of it (`askedOfHost`: a booking with membership time is not a
 * request here, F19), and her posts. A host whose page is not open to everyone has no posts here: nobody sees them.
 *
 * Everything that comes from the counting is one decision (`countedFor`): with the founder's switch off, or with
 * four followers, the answer holds no "from posts", no order by requests and no lines, not only the drawing.
 *
 * `said`: the area "insights" in the reader's language (English when left out): the days of her posts, the lines
 * under them and the changes of her price are written in it.
 */
export async function postResultsFor(hostId: string, timeZone: string, now: Date, said: InsightsSaid = INSIGHTS_ENGLISH): Promise<PostResults> {
  const profiles = schema.hostProfiles;
  const kept = schema.postRequestDays;
  // The graph's own 30 days: what is said beside it ("6 from Available now", "Most requests") is of these days and no other.
  const shown = new Set(chartDays(now, timeZone, [], []).map((day) => day.day));
  const firstDay = [...shown][0];
  const moments = graphMoments(now, timeZone);
  const counted = await countedFor(hostId);
  // The numbers per day are read BEFORE the requests, on purpose: a request from a post that arrives between the two
  // readings is then drawn as an ordinary one until the next look, and never the other way round (an ordinary
  // request coloured as if it came from a post). Only the days counted in the time zone she has now: a day counted
  // on another clock may be another day's requests.
  // If this one reading fails, her graph is drawn without the part from posts: everything else on the page, and
  // everything an older app reads, does not depend on it.
  const fromPostDays = counted
    ? await db
        .select({ day: kept.day, requests: kept.requests })
        .from(kept)
        .where(and(eq(kept.hostId, hostId), eq(kept.timeZone, timeZone), gte(kept.day, firstDay)))
        .catch((error) => {
          console.error(`[insights] the requests counted for posts could not be read; the graph goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
          return [];
        })
    : [];
  const changes = schema.hostPriceChanges;
  const [sent, [profile], changed, earned, members, tips] = await Promise.all([
    db
      .select({ at: schema.bookings.requestedAt, source: schema.bookings.source })
      .from(schema.bookings)
      .where(and(eq(schema.bookings.hostId, hostId), askedOfHost(), gte(schema.bookings.requestedAt, chartFrom(now)))),
    // Her profile: whether her page is open to everyone, and the money of her price today (plans/182, part 12).
    db.select({ handle: profiles.handle, status: profiles.status, hidden: profiles.hidden, priceCurrency: profiles.priceCurrency }).from(profiles).where(eq(profiles.userId, hostId)),
    db.select({ changedAt: changes.changedAt, wasPer15Cents: changes.wasPer15Cents, nowPer15Cents: changes.nowPer15Cents, currency: changes.currency, lengthMinutes: changes.lengthMinutes }).from(changes).where(and(eq(changes.hostId, hostId), gte(changes.changedAt, chartFrom(now)))).catch((error) => {
      // As for the part from posts: the graph does not depend on this one reading.
      console.error(`[insights] her price changes could not be read; the graph goes on without their marks (${error instanceof Error ? error.name : "unknown error"})`);
      return [];
    }),
    // Nor on this one: without it the line over the graph is not there.
    earnedOnDays(hostId, moments.from, moments.before).catch((error) => {
      console.error(`[insights] what she talked and earned could not be read; the graph goes on without that line (${error instanceof Error ? error.name : "unknown error"})`);
      return null;
    }),
    // The members she has now: a membership that is running, as everywhere a person is called her member. Each
    // with their own time and price for a month (what her list of members shows); where those are not written
    // down, the ones of the month they are in. The money is the one of the month they are in, as everywhere a
    // member's own price is written (plans/182, part 12).
    db
      .select({ ownPrice: schema.memberships.ownPricePer15Cents, ownMinutes: schema.memberships.ownMinutes, price: schema.membershipMonths.pricePer15Cents, minutes: schema.membershipMonths.includedMinutes, currency: schema.membershipMonths.currency })
      .from(schema.memberships)
      .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
      .where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.status, "active")))
      .catch((error) => {
        console.error(`[insights] her members could not be read; the line over the graph goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
        return [];
      }),
    // Whether tips are switched on: only then does the "i" say "tips included".
    switches().then(
      (all) => !all.tipsOff,
      () => false,
    ),
  ]);
  // Her page is open to everyone: approved and not hidden. Only then are her posts read, and her link shared.
  const open = profile && profile.status === "approved" && !profile.hidden ? profile : null;
  // Two moneys are never added (plans/182, rule 4; part 12): each total below is a sum for each money, and the
  // money of her price today stands first. A host with one money has one sum, written as it always was.
  const first = profile?.priceCurrency ?? "usd";
  const aMonth = sumByMoney(
    members.map((one) => {
      const [price, minutes] = one.ownPrice && one.ownMinutes ? [one.ownPrice, one.ownMinutes] : [one.price, one.minutes];
      return { cents: price && minutes ? monthTotalCents(price, minutes) : 0, currency: one.currency };
    }),
    first,
  ).filter((one) => one.cents > 0);
  const talked = earned ? talkedTotal(earned.togetherSeconds) : null;
  const posts = open ? await shownPostsOf(hostId) : [];
  const numbers = counted
    ? await resultNumbersOf(
        hostId,
        posts.map((post) => post.id),
      )
    : new Map<string, PostNumbers>();
  const days = chartDays(
    now,
    timeZone,
    sent.flatMap((request) => request.at ?? []),
    posts.map((post) => post.at),
    new Map(fromPostDays.map((row) => [row.day, row.requests])),
  );
  const listed = (post: { id: string; words: string; at: Date }): ResultPost => {
    const own = numbers.get(post.id);
    return { id: post.id, words: post.words, day: postDay(post.at, now, timeZone, said), line: own ? resultLine(own, said) : null, ...(own ? resultParts(own, said) : { requests: null, views: null }), count: own?.requests ?? 0 };
  };
  const most = byMostRequests(
    posts.map((post) => ({ ...post, requests: numbers.get(post.id)?.requests ?? 0 })),
    shown,
    timeZone,
  );
  return {
    days,
    fromPosts: days.reduce((sum, day) => sum + day.fromPosts, 0),
    // (Only the requests the graph's days hold: the reading starts a day early, whatever her time zone, and a request
    // sent while this page is being made may already be tomorrow's.)
    fromNow: sent.filter((request) => request.source === "now" && request.at && shown.has(dayOf(request.at, timeZone))).length,
    totals: [talked, earned ? earnedTotal(sumByMoney(earned.sums, first)) : null].flatMap((one) => one ?? []),
    tips,
    // Never "0 members", never "$0.00 a month". (`amount` and `word` are the English an old copy of the app writes; a screen of today says each part as a sentence of the area "insights-members".)
    members: [
      members.length > 0 ? ({ kind: "members", amount: members.length.toLocaleString("en-US"), word: RESULT_WORDS.members(members.length), value: members.length } as const) : null,
      members.length > 0 && aMonth.length > 0 ? ({ kind: "aMonth", amount: moneysText(aMonth), word: RESULT_WORDS.aMonth, value: aMonth[0].cents, sums: aMonth } as const) : null,
    ].flatMap((one) => one ?? []),
    // A change too small to show in what a customer reads ("$0.67 → $0.67 for 5 minutes") is no mark: it would tell her nothing.
    prices: priceMarks(
      changed.filter((change) => lengthPrice(change.lengthMinutes, change.wasPer15Cents, change.currency) !== lengthPrice(change.lengthMinutes, change.nowPer15Cents, change.currency)),
      shown,
      timeZone,
      // Each amount and the length are said as a customer reads them on her page, in the money both prices were in.
    ).map((change) => ({ day: change.day, ...priceSaid({ day: change.day, was: lengthPrice(change.lengthMinutes, change.wasPer15Cents, change.currency), now: lengthPrice(change.lengthMinutes, change.nowPer15Cents, change.currency), minutes: change.lengthMinutes }, said) })),
    // The chart's days hold every post; only the lists are cut to 30.
    posts: posts.slice(0, RESULTS.listed).map(listed),
    most: most.some((post) => post.requests > 0) ? most.map(listed) : null,
    handle: open?.handle ?? null,
  };
}
