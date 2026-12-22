/**
 * Post results (plans/161-post-results.md), part 1: what a host's page "Post results" is drawn from. The chart
 * uses nothing new: the requests that were sent to her, which she already sees, and the days her own posts went up.
 *
 * Only ever asked for the signed-in person herself: nothing in an address chooses a host.
 */
import { and, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { sentToHost } from "@/lib/people/contacts";
import { resultLinesOf } from "./result-counting";
import { chartDays, chartFrom, postDay, RESULTS, type ChartDay } from "./result-rules";
import { shownTextPostsOf } from "./text";
import { firstWords } from "./text-rules";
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

export type PostResults = {
  /** The chart: 28 days, the oldest first. */
  days: ChartDay[];
  /**
   * Her newest posts under it: the title of a video or the start of a text post, the day it went up ("Dec 12"),
   * and how it did ("320 views · 32 opened your page (10%) · 3 requests"; null while there is nothing to say, the
   * counting is switched off, or she has fewer than 5 followers).
   */
  posts: Array<{ id: string; words: string; day: string; line: string | null }>;
  /** The handle of her page while it is open to everyone (approved and not hidden): what "Share your link" shares. Null otherwise. */
  handle: string | null;
};

/**
 * The page "Post results" of one host at this moment: every request that was sent to her in the last 28 days, on
 * the day it was sent by her own clock, whatever became of it (the count beside her page's visits uses the same
 * rule, `sentToHost`), and her posts. A host whose page is not open to everyone has no posts here: nobody sees them.
 */
export async function postResultsFor(hostId: string, timeZone: string, now: Date): Promise<PostResults> {
  const profiles = schema.hostProfiles;
  const [sent, [open]] = await Promise.all([
    db.select({ at: schema.bookings.requestedAt }).from(schema.bookings).where(and(eq(schema.bookings.hostId, hostId), sentToHost(), gte(schema.bookings.requestedAt, chartFrom(now)))),
    db.select({ handle: profiles.handle }).from(profiles).where(and(eq(profiles.userId, hostId), eq(profiles.status, "approved"), eq(profiles.hidden, false))),
  ]);
  const posts = open ? await shownPostsOf(hostId) : [];
  // The chart has a dot for every post of its days; only the list under it is cut to the newest 30.
  const listed = posts.slice(0, RESULTS.listed);
  const lines = await resultLinesOf(
    hostId,
    listed.map((post) => post.id),
  );
  return {
    days: chartDays(
      now,
      timeZone,
      sent.flatMap((request) => request.at ?? []),
      posts.map((post) => post.at),
    ),
    posts: listed.map((post) => ({ id: post.id, words: post.words, day: postDay(post.at, now, timeZone), line: lines.get(post.id) ?? null })),
    handle: open?.handle ?? null,
  };
}
