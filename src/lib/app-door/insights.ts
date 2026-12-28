/**
 * "Insights", for the phone app (plans/161-post-results.md, part 4): what the website's page /host/insights shows
 * a host, from the very same functions. Her followers day by day, "Share my link", the lines about visits, the
 * requests of the same 30 days, and her newest posts with how each did.
 *
 * The answer is built field by field, and holds only numbers, days and her own posts' words: nobody is named.
 */
import "server-only";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, followerLineSaid, graphSaidIn, graphTitleSaid as followersTitleSaid, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { chartSaid, countSaid, graphTitleSaid, insightsDay, requestsSaid, showAllSaid } from "@/lib/home/insights-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { insightsCustomersFor, type InsightsCustomer } from "@/lib/posts/customers";
import { insightsSaid } from "@/lib/posts/post-said";
import { chartFrom, crowdedNumber, customerOrder, RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor, type ResultPost } from "@/lib/posts/results";
import { AMOUNT_WORDS, totalSaid, totalsAbout } from "@/lib/posts/words";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { visitLinesFor } from "@/lib/visits/line";
import { words } from "@/words/areas";
import { contactKey, named } from "./people";
import type { AppInsights, AppInsightsGraph, AppInsightsPost, AppSwitches } from "./types";

/**
 * This person's own "Insights" at this moment. Every day is worked out here, on the clock saved on her account, as
 * on the website. No members are named in the lines about visits while memberships are off for the apps, as on the
 * apps' home screen before.
 *
 * `language`: the asker's (plans/171, piece 3u). Every sentence is said in it; a day that stands alone (under the
 * graph, beside a post) is written its way. Her followers' own sentences are the area "people". What names her
 * members is the area "insights-members" (part 4, piece 4d). The one line that names tips is said here only while
 * the founder's switch for tips in the apps is on (`switches.tips`: her way to say a tip may be named there), and
 * then in English, as it always was: this file never reads the area its sentence stands in ("insights-web").
 */
export async function insightsFor(person: { id: string; timeZone: string | null; paused: boolean }, switches: AppSwitches, now: Date, language: Language = ENGLISH): Promise<AppInsights> {
  const zone = person.timeZone ?? "UTC";
  const said = insightsSaid(language);
  const insights = said.words;
  const [{ days, fromPosts, fromNow, totals, members, prices, posts, most, handle }, spans, customers] = await Promise.all([
    postResultsFor(person.id, zone, now, said),
    followSpansOf(person.id, chartFrom(now)),
    // Without her customers the screen is still her screen.
    insightsCustomersFor(person.id, zone, now, said).catch((error) => {
      console.error(`[insights] her customers could not be read; the answer goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
      return [] as InsightsCustomer[];
    }),
  ]);
  const graph = followerGraph(now, zone, spans.steady, spans.moving);
  const drawn = hasFollowerGraph(graph);
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  const visits = handle ? await visitLinesFor(person.id, now, { membersNamed: switches.memberships !== "off" }, said) : null;
  // Part 6, the line over the graph. Her members are in it only while the apps show memberships at all.
  const line = [...totals, ...(switches.memberships !== "off" ? members : [])];
  // A tip is named in the apps only while tips are on for them.
  // What the line says about her members, in the asker's language.
  const more = { members: words(language, "insights-members") };
  const about = totalsAbout(line, RESULTS.chartDays, switches.tips, said, more);
  // Part 5: the one graph, as the website draws it. Nothing to draw with neither a follower on any day nor a
  // request; with that line alone, the title and the line are sent, and the days draw nothing.
  const counts = days.map((day) => day.requests);
  // Her followers in words and the sentence about them are their own sentences (the area "people").
  const people = words(language, "people");
  const followersLine = drawn ? followerLineSaid(people, graph, language) : null;
  const followersSaid = drawn ? graphSaidIn(people, graph.days, language) : null;
  const one: AppInsightsGraph | null =
    drawn || total > 0 || line.length > 0
      ? {
          title: graphTitleSaid(RESULTS.chartDays, said),
          // Part 6: one sum of everything she earned, as "All time" on her home screen; no part of it is named.
          // (One sum for each money she earned in, plans/182, part 12: `amount` and `said` are then both of them,
          // "$80.00 + A$40.00", as the server wrote them. The app adds nothing up here, so a copy from before that
          // part writes them right too.)
          // Her members are counted in it only while the apps show memberships at all. `amount` and `word` are what
          // a copy of the app from before piece 3u writes one after the other, in English; `said` is the part as
          // one sentence in the asker's language.
          totals: line.map((one) => ({ amount: one.amount, word: one.word, said: totalSaid(one, said, more) })),
          about: about.length > 0 ? { label: insights.about, lines: about } : null,
          days: days.map((day, index) => ({
            label: insightsDay(day.day, said),
            followers: drawn ? graph.days[index].followers : null,
            requests: day.requests,
            fromPosts: day.fromPosts,
            crowded: crowdedNumber(counts, index),
            prices: prices.filter((price) => price.day === day.day).length,
          })),
          prices: prices.map((price) => ({ line: price.line, said: price.said })),
          followers: followersLine,
          // Never "0 requests", "0 from posts" or "0 from Available now".
          requests: total > 0 ? countSaid("requests", total, said) : null,
          fromPosts: fromPosts > 0 ? countSaid("fromPosts", fromPosts, said) : null,
          fromNow: fromNow > 0 ? countSaid("fromNow", fromNow, said) : null,
          said: [followersSaid, total > 0 ? requestsSaid(total, fromPosts, fromNow, days, said) : null, ...prices.map((price) => price.sentence)].filter(Boolean).join(" "),
        }
      : null;
  const inTwoLines = (post: ResultPost): AppInsightsPost => ({ words: post.words, day: post.day, requests: post.requests, views: post.views });
  return {
    title: insights.title,
    followers: {
      // The followers' graph of a copy of the app from before the one graph, in her followers' own words. (A day drawn alone is written the asker's way at once, as in the chart under it.)
      title: followersTitleSaid(people, RESULTS.chartDays, language),
      days: drawn ? graph.days.map((day) => ({ label: insightsDay(day.day, said), followers: day.followers })) : null,
      line: followersLine,
      said: followersSaid,
      none: drawn ? null : people.graphNone,
    },
    // Right under her number, and only while her page is open to everyone: the address the website's button gives.
    // The button's words are the area "share-link"'s, as everywhere (piece 3b).
    share: handle ? { label: words(language, "share-link").button, url: hostPageAddress(handle) } : null,
    visits,
    requests: {
      title: say(insights.chartTitle, { days: RESULTS.chartDays }, language),
      days: days.map((day) => ({ label: insightsDay(day.day, said), requests: day.requests, posts: day.posts })),
      // Never "0 requests".
      total: total > 0 ? countSaid("requests", total, said) : null,
      dot: days.some((day) => day.posts > 0) ? insights.dot : null,
      said: chartSaid(days, said),
    },
    // The place in the list is a post's only name here: the app is sent no post number it could ask anything with.
    posts: posts.map((post) => ({ words: post.words, day: post.day, line: post.line })),
    noPosts: posts.length === 0 ? insights.none : null,
    graph: one,
    orders: { most: most ? { label: insights.orderMost, posts: most.map(inTwoLines) } : null, newest: { label: insights.orderNewest, posts: posts.map(inTwoLines) } },
    // Part 7: her customers of the graph's days. The word "Member" only while the apps show memberships at all.
    // (What she earned from each is written by the server, in each money by itself, and the order "Most earned"
    // is the server's too: plans/182, part 12.)
    customers:
      customers.length > 0
        ? {
            title: insights.customers.title,
            orders: { earned: insights.customers.byEarned, time: insights.customers.byTime },
            // What a copy of the app from before piece 3u writes after the two amounts under a name: the English words.
            words: { earned: AMOUNT_WORDS.earned, talked: AMOUNT_WORDS.talked },
            rows: customers.map((one) => ({
              key: one.hasPage ? contactKey(person.id, one.id) : null,
              // (A name that reads like an email address is never sent: "A customer" then, by the apps' one rule.)
              name: named(one.name, "customer", language).name,
              photoId: one.photoId,
              // (The word her list of people says for the same thing: the area "people".)
              member: one.member && switches.memberships !== "off" ? people.member : null,
              earned: one.earned,
              talked: one.talked,
              calls: one.calls,
              earnedSaid: one.earnedSaid,
              talkedSaid: one.talkedSaid,
            })),
            byTime: customerOrder(customers, "time").map((one) => customers.indexOf(one)),
            shown: RESULTS.customersShown,
            showAll: customers.length > RESULTS.customersShown ? showAllSaid(customers.length, said) : null,
          }
        : null,
    home: {
      // The way to this screen from her home screen: there with a graph, and for a host with an open page who has posts or visits to read here.
      link: one || (handle && (posts.length > 0 || Boolean(visits?.length))) ? insights.title : null,
      // Her posts that brought requests, the one with the most first: three at most. None for a paused account, as on the website.
      posts: person.paused ? [] : (most ?? []).filter((post) => post.count > 0).slice(0, RESULTS.homePosts).map(inTwoLines),
    },
  };
}
