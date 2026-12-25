import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppPostDone } from "@/lib/app-door/types";
import { isPostId } from "@/lib/posts/rules";
import { deleteTextPost } from "@/lib/posts/text";
import { words } from "@/words/areas";

/**
 * "Delete" on one of her own text posts, from the phone app (plans/144-text-posts-by-hosts.md, part 4), on the
 * function the website's "Delete" calls:
 *
 *   POST /api/app/posts/text/[id]/delete   {}
 *
 * Whose post it is is decided on the server from who is signed in: a number that is not one of her own posts
 * changes nothing, and is answered like a post that is gone already. A post that someone reported is gone for
 * everyone too, and kept for the founder to look at; the sentence says so.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { id } = await context.params;
  if (!isPostId(id)) return refuse("not_valid", undefined, undefined, asked.language);
  const gone = await deleteTextPost(asked.person!.id, id);
  const said = words(asked.language, "posts");
  return answer({ said: gone === "deleted" ? said.removed : gone === "kept" ? said.removedKept : said.notRemoved } satisfies AppPostDone);
}
