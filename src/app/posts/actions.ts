"use server";

import { feedCards, type FeedCard } from "@/lib/posts/views";
import { requireUser } from "@/lib/session";

/**
 * The next cards of the home feed (plans/103-new-videos-as-posts.md, C9): asked for by the page as
 * the person nears the end. The numbers are the ones the page was given when it opened; each is
 * looked up afresh for the person who is signed in, so a post they may no longer see is left out.
 * Whose feed it is comes from the login; what the browser sends is only read as a few numbers.
 */
export async function moreFeedAction(ids: string[]): Promise<FeedCard[]> {
  const user = await requireUser();
  if (!Array.isArray(ids)) return [];
  return feedCards(user.id, ids.slice(0, 10), new Date());
}
