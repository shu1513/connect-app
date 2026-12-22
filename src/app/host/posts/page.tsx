import type { Metadata } from "next";
import Link from "next/link";
import { ResultLine } from "@/components/result-line";
import { ResultsChart } from "@/components/results-chart";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import { RESULTS } from "@/lib/posts/result-rules";
import { postResultsFor } from "@/lib/posts/results";
import { RESULT_WORDS } from "@/lib/posts/words";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: RESULT_WORDS.title };

// A request can arrive at any moment: always built fresh.
export const dynamic = "force-dynamic";

/**
 * A host's page "Post results" (plans/161-post-results.md, part 1): a chart of the requests sent to her in the last
 * 28 days with a dot on each day she posted, and her newest posts under it.
 *
 * Whose results are read is the signed-in person's own, and nobody else's: nothing in the address chooses a host.
 * Reading the page writes nothing.
 */
export default async function PostResultsPage() {
  const user = await requireUser("/host/posts");
  const { days, posts } = await postResultsFor(user.id, user.timeZone ?? "UTC", new Date());

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {FOLLOWERS_WORDS.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-4`}>{RESULT_WORDS.title}</h1>
      <h2 className="mt-6 text-sm font-bold">{RESULT_WORDS.chartTitle(RESULTS.chartDays)}</h2>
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
