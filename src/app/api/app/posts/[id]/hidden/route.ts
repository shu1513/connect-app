import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppHostingDone } from "@/lib/app-door/types";
import { isPostId } from "@/lib/posts/rules";
import { setPostHidden } from "@/lib/posts/sources";
import { accountsSaid } from "@/lib/profiles/accounts-said";

/**
 * "Hide" and "Show again" under one of her own videos, from the phone app (plans/103-new-videos-as-posts.md,
 * part 3), on the function the website's buttons call:
 *
 *   POST /api/app/posts/[id]/hidden   { hidden: true | false }
 *
 * For an account that is not paused. Whose post it is is decided on the server from who is signed in: a number
 * that is not one of her own posts changes nothing, and is answered like one that is. The answer's sentence is said
 * in the asker's language (plans/171, piece 3e).
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { id } = await context.params;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (!isPostId(id) || typeof sent.hidden !== "boolean") return refuse("not_valid", undefined, undefined, asked.language);
  const now = await setPostHidden(asked.person!.id, id, sent.hidden);
  return answer({ said: (await accountsSaid(asked.language)).videoHidden(sent.hidden, now) } satisfies AppHostingDone);
}
