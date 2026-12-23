import Link from "next/link";
import { ShareLink } from "@/components/copy-link";
import { InsightsGraph } from "@/components/insights-graph";
import { PostResult } from "@/components/post-result";
import { warm } from "@/components/warm-ui";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { chartFrom, RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor } from "@/lib/posts/results";
import { RESULT_WORDS } from "@/lib/posts/words";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { visitLinesFor } from "@/lib/visits/line";

/**
 * What stands in the place of a host's numbers on her home page until they are there, and when they cannot be
 * read: "Share your link" alone, for a host whose page is open to everyone. Nothing for anyone else.
 */
export function HomeNumbersWaiting({ shareHandle }: { shareHandle: string | null }) {
  if (!shareHandle) return null;
  return (
    <section className={`${warm.card} mt-6`} data-home-numbers="waiting">
      <p className="text-sm" data-home-share>
        <ShareLink address={hostPageAddress(shareHandle)} />
      </p>
    </section>
  );
}

/**
 * A host's numbers on her home page (plans/161-post-results.md, part 5, F18): "Last 28 days" with the one graph of
 * her page "Insights" (her followers as a line, her requests as bars, a change of her price), the two sentences
 * under it, "Share your link", and at most three of her posts that brought requests. The link "Insights" stands at
 * the right of the heading.
 *
 * It is a part of the page that may arrive after the rest: the home page does not wait for these readings, and
 * works without them. Whoever draws it has seen that the person has a host profile.
 *
 * - A host with neither a follower on any of the 28 days nor a request has no graph and no heading: she sees "Share
 *   your link" (and, after this part, the box for writing a post). The link "Insights" then stands alone, and only
 *   when that page has something to read: a post, or lines about visits.
 * - A host whose page is not open to everyone (`shareHandle` null) has her numbers, and no button and no posts.
 * - A paused host has her numbers and her button, and no posts.
 */
export async function HomeNumbers({ hostId, timeZone, now, shareHandle, paused }: { hostId: string; timeZone: string; now: Date; shareHandle: string | null; paused: boolean }) {
  let read: Awaited<ReturnType<typeof numbersOf>>;
  try {
    read = await numbersOf(hostId, timeZone, now, Boolean(shareHandle));
  } catch (error) {
    console.error(`[home] a host's numbers could not be read; the page goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
    return <HomeNumbersWaiting shareHandle={shareHandle} />;
  }
  const { results, graph, somethingToRead } = read;
  const drawn = hasFollowerGraph(graph);
  const hasGraph = drawn || results.days.some((day) => day.requests > 0);
  const linkAlone = !hasGraph && somethingToRead;
  // Her posts that brought requests, the one with the most first: three at most.
  const best = paused ? [] : (results.most ?? []).filter((post) => post.count > 0).slice(0, RESULTS.homePosts);
  if (!hasGraph && !linkAlone && !shareHandle && best.length === 0) return null;
  const insights = (
    <Link href="/host/insights" className="inline-flex min-h-11 items-center text-sm underline underline-offset-2" data-insights>
      {RESULT_WORDS.title}
    </Link>
  );
  return (
    <section className={`${warm.card} mt-6`} data-home-numbers>
      {hasGraph && (
        <>
          <div className="flex items-center justify-between gap-x-4">
            <h2 className="text-lg font-bold">{RESULT_WORDS.graphTitle(RESULTS.chartDays)}</h2>
            {insights}
          </div>
          <div className="mt-2">
            <InsightsGraph graph={drawn ? graph : null} days={results.days} fromPosts={results.fromPosts} fromNow={results.fromNow} prices={results.prices} followersHref="/host/followers" />
          </div>
        </>
      )}
      {linkAlone && <p>{insights}</p>}
      {shareHandle && (
        <p className={`text-sm ${hasGraph ? "mt-3" : ""}`} data-home-share>
          <ShareLink address={hostPageAddress(shareHandle)} />
        </p>
      )}
      {best.length > 0 && (
        <ul className="mt-5 space-y-4 border-t border-[#e7e5e4] pt-5 text-sm" data-home-posts>
          {best.map((post) => (
            <PostResult key={post.id} post={post} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The readings behind the part: the graph's own, and, only for a host with an open page, whether "Insights" has posts or visits to read. */
async function numbersOf(hostId: string, timeZone: string, now: Date, pageOpen: boolean) {
  const [results, spans] = await Promise.all([postResultsFor(hostId, timeZone, now), followSpansOf(hostId, chartFrom(now))]);
  const somethingToRead = pageOpen && (results.posts.length > 0 || Boolean((await visitLinesFor(hostId, now))?.length));
  return { results, graph: followerGraph(now, timeZone, spans.steady, spans.moving), somethingToRead };
}
