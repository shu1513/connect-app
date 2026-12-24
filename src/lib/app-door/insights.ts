/**
 * "Insights", for the phone app (plans/161-post-results.md, part 4): what the website's page /host/insights shows
 * a host, from the very same functions. Her followers day by day, "Share your link", the lines about visits, the
 * requests of the same 30 days, and her newest posts with how each did.
 *
 * The answer is built field by field, and holds only numbers, days and her own posts' words: nobody is named.
 */
import "server-only";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, followerLine, graphSaid, GRAPH_WORDS, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { insightsCustomersFor, type InsightsCustomer } from "@/lib/posts/customers";
import { chartFrom, crowdedNumber, customerOrder, RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor, type ResultPost } from "@/lib/posts/results";
import { RESULT_WORDS, totalsAbout } from "@/lib/posts/words";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { visitLinesFor } from "@/lib/visits/line";
import { contactKey, named } from "./people";
import type { AppInsights, AppInsightsGraph, AppInsightsPost, AppSwitches } from "./types";

/**
 * This person's own "Insights" at this moment. Every day is worked out here, on the clock saved on her account, as
 * on the website. No members are named in the lines about visits while memberships are off for the apps, as on the
 * apps' home screen before.
 */
export async function insightsFor(person: { id: string; timeZone: string | null; paused: boolean }, switches: AppSwitches, now: Date): Promise<AppInsights> {
  const zone = person.timeZone ?? "UTC";
  const [{ days, fromPosts, fromNow, totals, members, prices, posts, most, handle }, spans, customers] = await Promise.all([
    postResultsFor(person.id, zone, now),
    followSpansOf(person.id, chartFrom(now)),
    // Without her customers the screen is still her screen.
    insightsCustomersFor(person.id, zone, now).catch((error) => {
      console.error(`[insights] her customers could not be read; the answer goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
      return [] as InsightsCustomer[];
    }),
  ]);
  const graph = followerGraph(now, zone, spans.steady, spans.moving);
  const drawn = hasFollowerGraph(graph);
  const total = days.reduce((sum, day) => sum + day.requests, 0);
  const visits = handle ? await visitLinesFor(person.id, now, { membersNamed: switches.memberships !== "off" }) : null;
  // Part 6, the line over the graph. Her members are in it only while the apps show memberships at all.
  const line = [...totals, ...(switches.memberships !== "off" ? members : [])];
  // A tip is named in the apps only while tips are on for them.
  const about = totalsAbout(line, RESULTS.chartDays, switches.tips);
  // Part 5: the one graph, as the website draws it. Nothing to draw with neither a follower on any day nor a
  // request; with that line alone, the title and the line are sent, and the days draw nothing.
  const counts = days.map((day) => day.requests);
  const one: AppInsightsGraph | null =
    drawn || total > 0 || line.length > 0
      ? {
          title: RESULT_WORDS.graphTitle(RESULTS.chartDays),
          // Part 6: one sum of everything she earned, as "All time" on her home screen; no part of it is named.
          // Her members are counted in it only while the apps show memberships at all.
          totals: line.map((one) => ({ amount: one.amount, word: one.word })),
          about: about.length > 0 ? { label: RESULT_WORDS.about, lines: about } : null,
          days: days.map((day, index) => ({
            label: day.label,
            followers: drawn ? graph.days[index].followers : null,
            requests: day.requests,
            fromPosts: day.fromPosts,
            crowded: crowdedNumber(counts, index),
            prices: prices.filter((price) => price.day === day.day).length,
          })),
          prices: prices.map((price) => ({ line: price.line, said: price.said })),
          followers: drawn ? followerLine(graph) : null,
          // Never "0 requests", "0 from posts" or "0 from Available now".
          requests: total > 0 ? RESULT_WORDS.requests(total) : null,
          fromPosts: fromPosts > 0 ? RESULT_WORDS.fromPosts(fromPosts) : null,
          fromNow: fromNow > 0 ? RESULT_WORDS.fromNow(fromNow) : null,
          said: [drawn ? graphSaid(graph.days) : null, total > 0 ? RESULT_WORDS.requestsSaid(total, fromPosts, fromNow, days) : null, ...prices.map((price) => `${price.said}.`)].filter(Boolean).join(" "),
        }
      : null;
  const inTwoLines = (post: ResultPost): AppInsightsPost => ({ words: post.words, day: post.day, requests: post.requests, views: post.views });
  return {
    title: RESULT_WORDS.title,
    followers: {
      title: GRAPH_WORDS.title(RESULTS.chartDays),
      days: drawn ? graph.days.map((day) => ({ label: day.label, followers: day.followers })) : null,
      line: drawn ? followerLine(graph) : null,
      said: drawn ? graphSaid(graph.days) : null,
      none: drawn ? null : GRAPH_WORDS.none,
    },
    // Right under her number, and only while her page is open to everyone: the address the website's button gives.
    share: handle ? { label: RESULT_WORDS.share, url: hostPageAddress(handle) } : null,
    visits,
    requests: {
      title: RESULT_WORDS.chartTitle(RESULTS.chartDays),
      days: days.map((day) => ({ label: day.label, requests: day.requests, posts: day.posts })),
      // Never "0 requests".
      total: total > 0 ? RESULT_WORDS.requests(total) : null,
      dot: days.some((day) => day.posts > 0) ? RESULT_WORDS.dot : null,
      said: RESULT_WORDS.chartSaid(
        days.length,
        total,
        days.filter((day) => day.requests > 0 || day.posts > 0).map((day) => RESULT_WORDS.daySaid(day.label, day.requests, day.posts)),
      ),
    },
    // The place in the list is a post's only name here: the app is sent no post number it could ask anything with.
    posts: posts.map((post) => ({ words: post.words, day: post.day, line: post.line })),
    noPosts: posts.length === 0 ? RESULT_WORDS.none : null,
    graph: one,
    orders: { most: most ? { label: RESULT_WORDS.orderMost, posts: most.map(inTwoLines) } : null, newest: { label: RESULT_WORDS.orderNewest, posts: posts.map(inTwoLines) } },
    // Part 7: her customers of the graph's days. The word "Member" only while the apps show memberships at all.
    customers:
      customers.length > 0
        ? {
            title: RESULT_WORDS.customers.title,
            orders: { earned: RESULT_WORDS.customers.byEarned, time: RESULT_WORDS.customers.byTime },
            words: { earned: RESULT_WORDS.earned, talked: RESULT_WORDS.talked },
            rows: customers.map((one) => ({
              key: one.hasPage ? contactKey(person.id, one.id) : null,
              // (A name that reads like an email address is never sent: "A customer" then, by the apps' one rule.)
              name: named(one.name, "customer").name,
              photoId: one.photoId,
              member: one.member && switches.memberships !== "off" ? RESULT_WORDS.customers.member : null,
              earned: one.earned,
              talked: one.talked,
              calls: one.calls,
            })),
            byTime: customerOrder(customers, "time").map((one) => customers.indexOf(one)),
            shown: RESULTS.customersShown,
            showAll: customers.length > RESULTS.customersShown ? RESULT_WORDS.customers.showAll(customers.length) : null,
          }
        : null,
    home: {
      // The way to this screen from her home screen: there with a graph, and for a host with an open page who has posts or visits to read here.
      link: one || (handle && (posts.length > 0 || Boolean(visits?.length))) ? RESULT_WORDS.title : null,
      // Her posts that brought requests, the one with the most first: three at most. None for a paused account, as on the website.
      posts: person.paused ? [] : (most ?? []).filter((post) => post.count > 0).slice(0, RESULTS.homePosts).map(inTwoLines),
    },
  };
}
