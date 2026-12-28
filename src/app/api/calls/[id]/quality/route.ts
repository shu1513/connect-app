import { userInCall } from "@/lib/call-page/in-call-user";
import { receiveNotes } from "@/lib/quality/notes";

/**
 * The call screen sends its notes about connection quality here, in the
 * background. What is accepted, and from whom, is decided in receiveNotes.
 * The answer never says more than a status: nothing waits for it.
 *
 * Also from someone who still has terms to accept: what they saw of the connection is evidence like anyone's, and
 * a new version that takes effect in the middle of a call must not end it (plans/184).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/calls/[id]/quality">) {
  const { id } = await ctx.params;
  const user = await userInCall();
  const text = await request.text().catch(() => "");
  const status = await receiveNotes({ userId: user?.id ?? null, callId: id, headers: request.headers, text, now: new Date() });
  return new Response(null, { status, headers: { "cache-control": "no-store" } });
}
