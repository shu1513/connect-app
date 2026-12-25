import { Suspense } from "react";
import Link from "next/link";
import { ShareLink } from "@/components/copy-link";
import { InsightsGraph, InsightsTotals } from "@/components/insights-graph";
import { PostResult } from "@/components/post-result";
import { warm } from "@/components/warm-ui";
import { followSpansOf } from "@/lib/follows/followers";
import { followerGraph, hasFollowerGraph } from "@/lib/follows/graph-rules";
import { graphTitleSaid } from "@/lib/home/insights-words";
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { insightsSaid } from "@/lib/posts/post-said";
import { chartFrom, RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor } from "@/lib/posts/results";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { shareLinkSaid } from "@/lib/share-link-said";
import { visitLinesFor } from "@/lib/visits/line";

type Read = Awaited<ReturnType<typeof numbersOf>> | null;

/**
 * Starts the readings behind a host's numbers on her home page, without waiting for them: the page hands the
 * result on to `HomeNumbers`, whose parts arrive when it is there. A reading that fails is not the page's
 * matter: it is written to the log and becomes "no numbers" (null), and the page stands as it is without them.
 * `language`: the reader's, in which the numbers are said (plans/171, piece 3u).
 */
export function readHomeNumbers(hostId: string, timeZone: string, now: Date, pageOpen: boolean, language: Language): Promise<Read> {
  return numbersOf(hostId, timeZone, now, pageOpen, language).catch((error) => {
    console.error(`[home] a host's numbers could not be read; the page goes on without them (${error instanceof Error ? error.name : "unknown error"})`);
    return null;
  });
}

/**
 * A host's numbers on her home page (plans/161-post-results.md, part 5, F18): "Last 30 days" with the one graph of
 * her page "Insights" (over it "9 hours 30 minutes talked · $412.50 earned", part 6; her followers as a line, her
 * requests as bars, a change of her price), the two sentences under it, "Share my link", and at most three of her posts that brought requests. The link "Insights" stands at
 * the right of the heading. Whoever draws it has seen that the person has a host profile.
 *
 * The page does not wait for the numbers, and works without them. "Share my link" is there from the first
 * moment and stays the very same button when the graph arrives over it and the posts under it: a menu she has
 * opened meanwhile stays open. (Two parts that arrive, one reading: `numbers`.)
 *
 * - A host with neither a follower on any of the 30 days nor a request has no graph and no heading: she sees "Share
 *   your link" (and, after this part, the box for writing a post). The link "Insights" then stands alone, and only
 *   when that page has something to read: a post, or lines about visits.
 * - A host whose page is not open to everyone (`shareHandle` null) has her numbers, if there are any, and no
 *   button, no posts and no lone link.
 * - A paused host has her numbers and her button, and no posts.
 *
 * It waits for one thing only, which the page has asked already: the words of "Share my link" in the reader's
 * language (plans/171, piece 3b).
 */
export async function HomeNumbers({ numbers, shareHandle, paused }: { numbers: Promise<Read>; shareHandle: string | null; paused: boolean }) {
  if (!shareHandle) {
    return (
      <Suspense fallback={null}>
        <NumbersAlone numbers={numbers} />
      </Suspense>
    );
  }
  return (
    <section className={`${warm.card} mt-6`} data-home-numbers>
      <Suspense fallback={null}>
        <Graph numbers={numbers} />
      </Suspense>
      <p className="text-sm" data-home-share>
        <ShareLink address={hostPageAddress(shareHandle)} said={await shareLinkSaid()} />
      </p>
      {!paused && (
        <Suspense fallback={null}>
          <BestPosts numbers={numbers} />
        </Suspense>
      )}
    </section>
  );
}

const insights = (title: string) => (
  <Link href="/host/insights" className="inline-flex min-h-11 items-center text-sm underline underline-offset-2" data-insights>
    {title}
  </Link>
);

/** The heading with the link beside it and the graph; or the link alone; or nothing. */
async function Graph({ numbers }: { numbers: Promise<Read> }) {
  const read = await numbers;
  if (!read) return null;
  const { results, graph, hasGraph, hasLine, link, said } = read;
  if (!hasGraph && !hasLine) return link ? <p>{insights(said.words.title)}</p> : null;
  return (
    <div className="mb-3" data-home-graph>
      <div className="flex items-center justify-between gap-x-4">
        <h2 className="text-lg font-bold">{graphTitleSaid(RESULTS.chartDays, said)}</h2>
        {insights(said.words.title)}
      </div>
      <InsightsTotals totals={results.totals} members={results.members} tips={results.tips} said={said} close={words(said.language, "home-calendar").close} />
      {hasGraph && (
        <div className="mt-2">
          <InsightsGraph graph={hasFollowerGraph(graph) ? graph : null} days={results.days} fromPosts={results.fromPosts} fromNow={results.fromNow} prices={results.prices} followersHref="/host/followers" said={said} />
        </div>
      )}
    </div>
  );
}

/** Her posts that brought requests, the one with the most first: three at most. */
async function BestPosts({ numbers }: { numbers: Promise<Read> }) {
  const best = ((await numbers)?.results.most ?? []).filter((post) => post.count > 0).slice(0, RESULTS.homePosts);
  if (best.length === 0) return null;
  return (
    <ul className="mt-5 space-y-4 border-t border-[#e7e5e4] pt-5 text-sm" data-home-posts>
      {best.map((post) => (
        <PostResult key={post.id} post={post} />
      ))}
    </ul>
  );
}

/** For a host whose page is not open to everyone: her graph in a part of its own, when there is one. Nothing else. */
async function NumbersAlone({ numbers }: { numbers: Promise<Read> }) {
  const read = await numbers;
  if (!read?.hasGraph && !read?.hasLine) return null;
  return (
    <section className={`${warm.card} mt-6`} data-home-numbers>
      <Graph numbers={numbers} />
    </section>
  );
}

/**
 * The readings: the graph's own. `hasGraph`: a follower on one of the days, or a request. `link`: whether the
 * link "Insights" is shown: with a graph, and for a host with an open page whose page "Insights" has a post or
 * lines about visits to read. The visits are only asked about when nothing else has brought the link, and a
 * failure there costs the lone link, never the graph.
 */
async function numbersOf(hostId: string, timeZone: string, now: Date, pageOpen: boolean, language: Language) {
  const said = insightsSaid(language);
  const [results, spans] = await Promise.all([postResultsFor(hostId, timeZone, now, said), followSpansOf(hostId, chartFrom(now))]);
  const graph = followerGraph(now, timeZone, spans.steady, spans.moving);
  const hasGraph = hasFollowerGraph(graph) || results.days.some((day) => day.requests > 0);
  let link = hasGraph || (pageOpen && results.posts.length > 0);
  if (!link && pageOpen) {
    link = await visitLinesFor(hostId, now).then(
      (lines) => Boolean(lines?.length),
      () => false,
    );
  }
  // The line over the graph is shown without one too: a host who earned, or has members, with neither a follower nor a request on these days.
  const hasLine = results.totals.length > 0 || results.members.length > 0;
  return { results, graph, hasGraph, hasLine, link, said };
}
