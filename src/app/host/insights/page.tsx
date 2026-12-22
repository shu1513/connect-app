import type { Metadata } from "next";
import Link from "next/link";
import { ShareLink } from "@/components/copy-link";
import { FollowersGraph } from "@/components/followers-graph";
import { ResultLine } from "@/components/result-line";
import { ResultsChart } from "@/components/results-chart";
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
 * A host's page "Insights" (plans/161-post-results.md; "I want all analytics in one place", the founder): how many
 * people followed her on each of the last 28 days, with "Share your link" right under it; the visits to her page
 * (plans/72-page-visits.md, while the founder's switch for them is on); a chart of the requests sent to her on the
 * same 28 days with a dot on each day she posted; and her newest posts with how each did.
 *
 * Whose numbers are read is the signed-in person's own, and nobody else's: nothing in the address chooses a host.
 * Reading the page writes nothing.
 */
export default async function InsightsPage() {
  const user = await requireUser("/host/insights");
  const now = new Date();
  const zone = user.timeZone ?? "UTC";
  const [{ days, posts, handle }, spans] = await Promise.all([postResultsFor(user.id, zone, now), followSpansOf(user.id, chartFrom(now))]);
  const graph = followerGraph(now, zone, spans.steady, spans.moving);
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

      <h2 className="mt-6 text-sm font-bold">{GRAPH_WORDS.title(RESULTS.chartDays)}</h2>
      <div className="mt-3">
        {hasFollowerGraph(graph) ? (
          <FollowersGraph graph={graph} />
        ) : (
          <p className="text-sm" data-no-followers>
            {GRAPH_WORDS.none}
          </p>
        )}
      </div>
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

      <h2 className="mt-10 text-sm font-bold">{RESULT_WORDS.chartTitle(RESULTS.chartDays)}</h2>
      <ResultsChart days={days} />

      {posts.length === 0 ? (
        <p className="mt-8 text-sm" data-no-posts>
          {RESULT_WORDS.none}
        </p>
      ) : (
        <ul className="mt-8 space-y-3 text-sm">
          {posts.map((post) => (
            <li key={post.id} className="break-words" data-result-post>
              <span className="font-bold">{post.words}</span> <span className="text-[#57534e]">· {post.day}</span>
              {post.line && (
                <span className="block text-[#57534e]" data-result-line>
                  <ResultLine line={post.line} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SitePage>
  );
}
