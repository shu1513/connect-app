import { errorSummary } from "@/lib/email";
import { viewerLanguage } from "@/lib/language";
import { FaceCheckError, startFaceCheck } from "@/lib/safety/face-check";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Starts a face check before a call (plans/62-stand-in-hosts.md, part 4). The body is
 * { callId, agreed, shown }: the call, the tick, and the version of the Face Check Notice the page
 * showed. Without the host's agreement no check is started. Answers Amazon's number for the
 * check, which the browser sends the video to, the try's own number, and a mark that ties both to this host and call.
 *
 * What it refuses with is said in the reader's language (plans/171, part 4, piece 4g): the area
 * "face-check-refusals". "Please sign in." is the sentence the phone apps' door says for the same thing, and "Your
 * account is paused, so you cannot join calls." the one a call's room is refused with.
 */
export async function POST(request: Request) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  if (user.paused) return Response.json({ error: words(language, "room-refusals").paused }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { callId?: unknown; agreed?: unknown; shown?: unknown } | null;
  try {
    return Response.json(await startFaceCheck({ userId: user.id, callId: String(body?.callId ?? ""), agreed: body?.agreed === true, shown: typeof body?.shown === "string" ? body.shown : null, now: new Date() }));
  } catch (error) {
    if (error instanceof FaceCheckError) return Response.json({ error: refusalSaid(error, language) }, { status: 409 });
    console.error(`[face check] starting a check failed (${errorSummary(error)})`);
    return Response.json({ error: words(language, "face-check-refusals").couldNot }, { status: 500 });
  }
}
