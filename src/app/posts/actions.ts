"use server";

import { countViews, notePress } from "@/lib/posts/result-counting";
import { homeFeedCards, type HomeCard } from "@/lib/posts/views";
import { requireUser } from "@/lib/session";

/**
 * The next cards of the home feed (plans/103-new-videos-as-posts.md, C9): asked for by the page as
 * the person nears the end. The numbers are the ones the page was given when it opened; each is
 * looked up afresh for the person who is signed in, so a post they may no longer see is left out.
 * Whose feed it is comes from the login; what the browser sends is only read as a few numbers.
 * Videos and text posts alike (plans/144-text-posts-by-hosts.md, part 3).
 */
export async function moreFeedAction(ids: string[]): Promise<HomeCard[]> {
  const user = await requireUser();
  if (!Array.isArray(ids)) return [];
  return homeFeedCards(user.id, ids.slice(0, 10), new Date());
}

/**
 * Posts that were on the person's screen in their home feed (plans/161-post-results.md, R1): one view each. Whose
 * feed it is comes from the login; what the browser sends is only read as a few numbers, and each is believed only
 * for a post that person may really see (`countViews`). A paused person's views are not counted.
 */
export async function postsSeenAction(ids: string[]): Promise<void> {
  const user = await requireUser();
  if (user.paused || !Array.isArray(ids)) return;
  await countViews(user.id, ids.filter((id): id is string => typeof id === "string").slice(0, 10), new Date());
}

/** The person pressed a host's name on a post in their home feed (plans/161-post-results.md, R2). Read as one number. */
export async function postPressedAction(id: string): Promise<void> {
  const user = await requireUser();
  if (user.paused || typeof id !== "string") return;
  await notePress(user.id, id, new Date());
}
