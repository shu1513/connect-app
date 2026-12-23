import type { Metadata } from "next";
import Link from "next/link";
import { ShareLink } from "@/components/copy-link";
import { InsightsGraph } from "@/components/insights-graph";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, GRAPH_WORDS, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import { chartFrom, RESULTS } from "@/lib/posts/result-rules";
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
 * of the last 28 days, her followers as a line and under it the requests sent to her as bars, the part of a bar
 * that came from a post in a second colour (part 5); "Share your link" right under it; the visits to her page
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
  const [{ days, fromPosts, fromNow, posts, most, handle }, spans] = await Promise.all([postResultsFor(user.id, zone, now), followSpansOf(user.id, chartFrom(now))]);
  const graph = followerGraph(now, zone, spans.steady, spans.moving);
  const drawn = hasFollowerGraph(graph);
  // Her posts in the order she chose: the one with the most requests first while there is such an order, unless she asked for the newest.
  const listed = most && !newest ? most : posts;
  const order = (label: string, href: string, chosen: boolean) =>
    chosen ? (
      <span className="font-bold" aria-current="true" data-order-chosen>
        {label}
      </span>
    ) : (
      <Link href={href} className="inline-flex min-h-11 items-center underline underline-offset-2">
        {label}
      </Link>
    );
  // The visits to her page: for a host whose page is open to everyone, as "Share your link" is.
  const visits = handle ? await visitLinesFor(user.id, now) : null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {FOLLOWERS_WORDS.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-4`}>{RESULT_WORDS.title}</h1>

      {/* With neither a line nor a bar there is no graph and no heading for one: only the sentence. */}
      {drawn || days.some((day) => day.requests > 0) ? (
        <>
          <h2 className="mt-6 text-sm font-bold">{RESULT_WORDS.graphTitle(RESULTS.chartDays)}</h2>
          <div className="mt-3">
            <InsightsGraph graph={drawn ? graph : null} days={days} fromPosts={fromPosts} fromNow={fromNow} />
          </div>
        </>
      ) : (
        <p className="mt-6 text-sm" data-no-followers>
          {GRAPH_WORDS.none}
        </p>
      )}
      {/* Right under her number: the button that brings her more followers (the founder, 22 December 2026). Only while her page is open to everyone. */}
      {handle && (
        <p className="mt-4 text-sm" data-insights-share>
          <ShareLink address={hostPageAddress(handle)} />
        </p>
      )}
      {visits && (
        <div className="mt-4 text-sm text-[#57534e]" data-visit-lines>
          {visits.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      {/* The two orders, only while a post of these 28 days has a request: otherwise there is nothing to choose. */}
      {most && (
        <p className="mt-10 flex min-h-11 items-center gap-x-4 text-sm" data-result-orders>
          {order(RESULT_WORDS.orderMost, "/host/insights", !newest)}
          {order(RESULT_WORDS.orderNewest, "/host/insights?order=newest", newest)}
        </p>
      )}
      {listed.length === 0 ? (
        <p className="mt-8 text-sm" data-no-posts>
          {RESULT_WORDS.none}
        </p>
      ) : (
        <ul className={`${most ? "mt-2" : "mt-10"} space-y-4 text-sm`}>
          {listed.map((post) => (
            <li key={post.id} className="break-words" data-result-post>
              <span className="font-medium">{post.words}</span> <span className="whitespace-nowrap text-[#57534e]">· {post.day}</span>
              {post.requests && (
                <span className="block font-bold" data-result-requests>
                  {post.requests}
                </span>
              )}
              {post.views && (
                <span className="block text-[#57534e]" data-result-views>
                  {post.views}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SitePage>
  );
}
