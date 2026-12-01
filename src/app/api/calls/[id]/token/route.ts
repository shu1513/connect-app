import { getUser } from "@/lib/session";
import { enterCall } from "@/lib/video/enter";

/**
 * The join check. Hands out an entry pass only to a logged-in person who is
 * on this call, only while the room is open, and for a paid call only while
 * the money is held. The check itself is `enterCall`, which the phone app's
 * address uses too.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/calls/[id]/token">) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const pass = await enterCall(user, id);
  // `why` is sent only for the face check, so that the call's screen can show the way to it (plans/62-stand-in-hosts.md, part 4).
  if ("refused" in pass) return Response.json({ error: pass.refused.message, ...(pass.refused.why === "face_check" ? { why: "face_check" } : {}) }, { status: pass.refused.status });
  return Response.json(pass);
}
