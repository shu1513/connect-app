import { appRequest } from "@/lib/app-door/gate";
import { receiveNotes } from "@/lib/quality/notes";

/**
 * POST /api/app/calls/[id]/quality: the phone app's call screen sends its notes about connection
 * quality here, in the background, as the website's call screen sends its own to
 * /api/calls/[id]/quality (plans/45-phone-apps/09b-during-the-call.md, decision 3). It is that
 * address's twin: the app is let in by the door, where the website's address asks "did one of our
 * own pages send this?", and every other check (the person, the room's time, the size, repeats)
 * is the same shared code, receiveNotes.
 *
 * Also for someone whose account was paused a moment ago: they may still be in the call, and
 * what they saw of the connection is evidence like anyone's (the website's address takes it too).
 * And for someone who still has terms to accept, or whose copy of the app has become too old meanwhile: a safety
 * address, as the call's live state is (plans/184). The notes of a call must not stop in the middle of it.
 * The answer never says more than a status: nothing waits for it.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/calls/[id]/quality">) {
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const text = await request.text().catch(() => "");
  const status = await receiveNotes({ userId: asked.person!.id, callId: id, headers: null, text, now: new Date() });
  return new Response(null, { status, headers: { "cache-control": "private, no-store" } });
}
