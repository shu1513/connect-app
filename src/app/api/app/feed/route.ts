import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { moreFeedForApp } from "@/lib/app-door/posts";
import { knowsTextPosts } from "@/lib/app-door/rules";
import type { AppFeedMore } from "@/lib/app-door/types";

/**
 * The next cards of the home feed, for the phone app (plans/103-new-videos-as-posts.md, part 3):
 *
 *   GET /api/app/feed?ids=<number>,<number>,…   at most ten
 *
 * The numbers are the ones the home answer gave (`feed.rest`). Each is looked up afresh for the person who is
 * signed in: a post they may no longer see is simply not in the answer, and a number that is no post's is ignored.
 * A paused person may look, as on the home page. Reading only. A text post's number gets a card only for a copy of
 * the app that knows text posts (plans/144-text-posts-by-hosts.md, part 4).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const ids = new URL(request.url).searchParams.get("ids");
  if (ids === null || ids.length > 400) return refuse("not_valid", undefined, undefined, asked.language);
  return answer({ cards: await moreFeedForApp(asked.person!.id, ids.split(",").slice(0, 10), new Date(), knowsTextPosts(asked.client), asked.language) } satisfies AppFeedMore);
}
