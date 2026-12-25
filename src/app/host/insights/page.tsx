import type { Metadata } from "next";
import Link from "next/link";
import { ShareLink } from "@/components/copy-link";
import { shareLinkSaid } from "@/lib/share-link-said";
import { InsightsCustomers } from "@/components/insights-customers";
import { InsightsGraph, InsightsTotals } from "@/components/insights-graph";
import { PostResult } from "@/components/post-result";
import { SitePage } from "@/components/site-page";
import { TWO_WORD_BAR } from "@/components/two-word-bar";
import { warm } from "@/components/warm-ui";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, GRAPH_WORDS, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import { personPage } from "@/lib/home/we-talked";
import { insightsCustomersFor, type InsightsCustomer } from "@/lib/posts/customers";
import { chartFrom, customerOrder, RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor } from "@/lib/posts/results";
import { RESULT_WORDS } from "@/lib/posts/words";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { requireUser } from "@/lib/session";
import { visitLinesFor } from "@/lib/visits/line";

export const metadata: Metadata = { title: RESULT_WORDS.title };

// A request or a follower can arrive at any moment: always built fresh.
export const dynamic = "force-dynamic";

/**
 * A host's page "Insights" (plans/161-post-results.md; "I want all analytics in one place", the founder): one graph
 * of the last 30 days, over it how long she talked and what she earned in those days (part 6), her followers as a line and under it the requests sent to her as bars, the part of a bar
 * that came from a post in a second colour (part 5); "Share my link" right under it; the visits to her page
 * (plans/72-page-visits.md, while the founder's switch for them is on); and her posts with how each did, the one
 * with the most requests first, or the newest first (`?order=newest`).
 *
 * Whose numbers are read is the signed-in person's own, and nobody else's: nothing in the address chooses a host.
 * Reading the page writes nothing.
 */
export default async function InsightsPage(props: PageProps<"/host/insights">) {
  const user = await requireUser("/host/insights");
  const newest = (await props.searchParams).order === "newest";
  const now = new Date();
  const zone = user.timeZone ?? "UTC";
  const [{ days, fromPosts, fromNow, totals, members, tips, prices, posts, most, handle }, spans, customers] = await Promise.all([
    postResultsFor(user.id, zone, now),
    followSpansOf(user.id, chartFrom(now)),
    // Without her customers the page is still her page.
    insightsCustomersFor(user.id, zone, now).catch((error) => {
      console.error(`[insights] her customers could not be read; the page goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
      return [] as InsightsCustomer[];
    }),
  ]);
  const graph = followerGraph(now, zone, spans.steady, spans.moving);
  const drawn = hasFollowerGraph(graph);
  // Her posts in the order she chose: the one with the most requests first while there is such an order, unless she asked for the newest.
  const listed = most && !newest ? most : posts;
  // The two orders stand in one bar (`TWO_WORD_BAR`): the chosen one is words, the other the way to it.
  const order = (label: string, href: string, chosen: boolean, second: boolean) =>
    chosen ? (
      <span className={TWO_WORD_BAR.half(true, second)} aria-current="true" data-order-chosen>
        {label}
      </span>
    ) : (
      <Link href={href} className={TWO_WORD_BAR.half(false, second)}>
        {label}
      </Link>
    );
  const hasGraph = drawn || days.some((day) => day.requests > 0);
  // The visits to her page: for a host whose page is open to everyone, as "Share my link" is.
  const visits = handle ? await visitLinesFor(user.id, now) : null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {FOLLOWERS_WORDS.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-4`}>{RESULT_WORDS.title}</h1>

      {/* What she talked and earned, and her members, are said with or without a graph (part 6). */}
      {(hasGraph || totals.length > 0 || members.length > 0) && (
        <>
          <h2 className="mt-6 text-sm font-bold">{RESULT_WORDS.graphTitle(RESULTS.chartDays)}</h2>
          <InsightsTotals totals={totals} members={members} tips={tips} />
        </>
      )}
      {/* With neither a line nor a bar there is no graph: only the sentence. */}
      {hasGraph ? (
        <div className="mt-3">
          <InsightsGraph graph={drawn ? graph : null} days={days} fromPosts={fromPosts} fromNow={fromNow} prices={prices} followersHref="/host/followers" />
        </div>
      ) : (
        <p className="mt-6 text-sm" data-no-followers>
          {GRAPH_WORDS.none}
        </p>
      )}
      {/* Right under her number: the button that brings her more followers (the founder, 22 December 2026). Only while her page is open to everyone. */}
      {handle && (
        <p className="mt-4 text-sm" data-insights-share>
          <ShareLink address={hostPageAddress(handle)} said={await shareLinkSaid()} />
        </p>
      )}
      {visits && (
        <div className="mt-4 text-sm text-[#57534e]" data-visit-lines>
          {visits.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      {/* Her customers of these 30 days (part 7), the one she earned the most from first. Not there with none. */}
      <InsightsCustomers
        rows={customers.map((one) => ({ id: one.id, name: one.name, href: one.hasPage ? personPage(one.id) : null, photoId: one.photoId, member: one.member, earned: one.earned, talked: one.talked, calls: one.calls }))}
        byTime={customerOrder(customers, "time").map((one) => customers.indexOf(one))}
        shown={RESULTS.customersShown}
        words={{ title: RESULT_WORDS.customers.title, byEarned: RESULT_WORDS.customers.byEarned, byTime: RESULT_WORDS.customers.byTime, member: RESULT_WORDS.customers.member, earned: RESULT_WORDS.earned, talked: RESULT_WORDS.talked, showAll: RESULT_WORDS.customers.showAll(customers.length) }}
      />

      {/* The two orders, only while a post of these 30 days has a request: otherwise there is nothing to choose. */}
      {most && (
        <p className="mt-10 mb-2" data-result-orders>
          <span className={TWO_WORD_BAR.bar}>
            {order(RESULT_WORDS.orderMost, "/host/insights", !newest, false)}
            {order(RESULT_WORDS.orderNewest, "/host/insights?order=newest", newest, true)}
          </span>
        </p>
      )}
      {listed.length === 0 ? (
        <p className="mt-8 text-sm" data-no-posts>
          {RESULT_WORDS.none}
        </p>
      ) : (
        <ul className={`${most ? "mt-2" : "mt-10"} space-y-4 text-sm`}>
          {listed.map((post) => (
            <PostResult key={post.id} post={post} />
          ))}
        </ul>
      )}
    </SitePage>
  );
}
