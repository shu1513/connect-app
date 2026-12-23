/**
 * A customer's newest videos, shown to the host he books (plans/166-a-customers-videos-for-his-host.md): the rules
 * that are plain logic. No database, no network.
 *
 * The numbers are starting values, chosen by the builder (the plan's points M3 and M6).
 */
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import type { RowVideo } from "@/lib/home/customer-videos";
import { cutWords, YOUTUBE_VIDEO, type Listed } from "@/lib/posts/rules";

export const CUSTOMER_VIDEOS = {
  /** The most videos in the row (rule 8). */
  shown: 3,
  /** A channel's list is remembered in the server's memory for this long, and nowhere else (rule 12). */
  rememberedMinutes: 180,
  /** A look that got no list is not repeated for this long: a channel that is gone, or YouTube saying "you ask too often". */
  failedWaitMinutes: 10,
  /** The row gives up on YouTube after this long; the page never waits for it (rule 13). */
  withinMs: 4_000,
  /** The most channels whose list is remembered at once. The oldest leaves first. */
  rememberedMost: 500,
} as const;

/**
 * The row for a channel's list (rules 8 and 9): its newest videos first, three at most. Left out, before the three
 * are counted: a video whose title has a word the message filter refuses, and a video Connect took down before.
 */
export function rowOf(listed: Listed[], refused: ReadonlySet<string>): RowVideo[] {
  return listed
    .filter((video) => YOUTUBE_VIDEO.test(video.itemKey) && !refused.has(video.itemKey) && !hasNotAllowedWord(video.title))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .slice(0, CUSTOMER_VIDEOS.shown)
    .map((video) => ({ key: video.itemKey, title: cutWords(video.title), at: video.publishedAt.toISOString() }));
}
