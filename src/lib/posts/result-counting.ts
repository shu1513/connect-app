/**
 * Post results (plans/161-post-results.md), part 2: the counting, and the line a host reads under each of her posts.
 *
 * Ben follows Maya. Her post is on his screen in his home feed: one view. He presses her name on it: one "opened
 * your page", and a short note "Ben, Maya, this post, 6:02 PM". He asks her for a call at 6:10 PM: one request for
 * that post, because the note is younger than 30 minutes. Four numbers per post are all that is kept, with no names
 * and no days; the note is deleted once it is older than 30 minutes (src/lib/retention.ts).
 *
 * Every step asks the founder's switch afresh. A signal is believed only for a post the person could really have
 * in their feed right now (`feedPostsAmong`: shown, of a host they follow or are suggested, no block either way),
 * and only in the post's first 7 days (R10). Nobody's own post is ever in their own feed, so her own views and
 * presses never count (R11). The request's own count is in result-request.ts, which the booking steps load.
 */
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { followerCountOf } from "@/lib/follows/followers";
import { switches } from "@/lib/safety/switches";
import { INSIGHTS_ENGLISH, type InsightsSaid } from "@/lib/home/insights-words";
import { COUNTING, countedSince, resultLine, type PostNumbers } from "./result-rules";
import { isPostId } from "./rules";
import { feedPostsAmong } from "./views";

const videos = schema.networkPosts;
const texts = schema.textPosts;
const presses = schema.postPresses;

/**
 * Posts that were on this person's screen in their home feed (R1): one view each, for the ones they may really
 * see and that are in their first 7 days. A post named twice in one signal counts once; ten at most.
 */
export async function countViews(viewerId: string, ids: readonly string[], now: Date): Promise<void> {
  if (!(await switches()).postResults) return;
  const seen = await feedPostsAmong(viewerId, ids.slice(0, COUNTING.perSignal), now);
  const of = (text: boolean) => seen.filter((post) => post.text === text).map((post) => post.id);
  const [videoIds, textIds] = [of(false), of(true)];
  if (videoIds.length > 0) await db.update(videos).set({ resultViews: sql`${videos.resultViews} + 1` }).where(and(inArray(videos.id, videoIds), gt(videos.createdAt, countedSince(now))));
  if (textIds.length > 0) await db.update(texts).set({ resultViews: sql`${texts.resultViews} + 1` }).where(and(inArray(texts.id, textIds), gt(texts.createdAt, countedSince(now))));
}

/**
 * This person pressed the host's name on a post in their home feed (R2): the post becomes their last press for
 * that host, whatever its age (R3, R10: a press on an older post earns nothing itself, and the post pressed before
 * it earns nothing either), and a post in its first 7 days gets one "opened your page".
 */
export async function notePress(viewerId: string, postId: string, now: Date): Promise<void> {
  if (!isPostId(postId) || !(await switches()).postResults) return;
  const [post] = await feedPostsAmong(viewerId, [postId], now);
  if (!post) return;
  await db
    .insert(presses)
    .values({ customerId: viewerId, hostId: post.hostId, postId: post.id, text: post.text, pressedAt: now })
    // Only a newer press replaces the note: of two presses in two tabs, the later one stays, whichever is written last.
    .onConflictDoUpdate({ target: [presses.customerId, presses.hostId], set: { postId: post.id, text: post.text, pressedAt: now }, setWhere: lt(presses.pressedAt, now) });
  if (post.text) await db.update(texts).set({ resultOpens: sql`${texts.resultOpens} + 1` }).where(and(eq(texts.id, post.id), gt(texts.createdAt, countedSince(now))));
  else await db.update(videos).set({ resultOpens: sql`${videos.resultOpens} + 1` }).where(and(eq(videos.id, post.id), gt(videos.createdAt, countedSince(now))));
}

/**
 * Whether a host is shown what was counted for her posts at all (R8, and part 5: one decision for everything that
 * comes from the counting, the numbers per post, the second colour of the graph, "14 from posts" and the order by
 * requests): the founder's switch is on and she has at least 5 followers.
 */
export async function countedFor(hostId: string): Promise<boolean> {
  return (await switches()).postResults && (await followerCountOf(hostId)) >= COUNTING.followersNeeded;
}

/** The four numbers of a host's own posts, by the post's number. Whoever asks has asked `countedFor` first. */
export async function resultNumbersOf(hostId: string, ids: readonly string[]): Promise<Map<string, PostNumbers>> {
  const asked = [...new Set(ids)].filter(isPostId);
  const found = new Map<string, PostNumbers>();
  if (asked.length === 0) return found;
  const numbers = (table: typeof videos | typeof texts) =>
    db
      .select({ id: table.id, views: table.resultViews, opens: table.resultOpens, requests: table.resultRequests, newRequests: table.resultNewRequests })
      .from(table)
      .where(and(eq(table.userId, hostId), inArray(table.id, asked)));
  for (const { id, ...row } of [...(await numbers(videos)), ...(await numbers(texts))]) found.set(id, row);
  return found;
}

/**
 * The lines under a host's own posts, by the post's number: "320 views · 32 opened your page (10%) · 3 requests".
 * Only ever asked for the host herself. Empty while the founder's switch is off, and for a host with fewer than 5
 * followers (R8): with so few, "1 opened your page" would tell her who it was. A post whose numbers are all zero
 * has no line (R12). `said`: the area "insights" in the reader's language (English when left out).
 */
export async function resultLinesOf(hostId: string, ids: readonly string[], said: InsightsSaid = INSIGHTS_ENGLISH): Promise<Map<string, string>> {
  const asked = [...new Set(ids)].filter(isPostId);
  const lines = new Map<string, string>();
  if (asked.length === 0 || !(await countedFor(hostId))) return lines;
  for (const [id, numbers] of await resultNumbersOf(hostId, asked)) {
    const line = resultLine(numbers, said);
    if (line) lines.set(id, line);
  }
  return lines;
}
