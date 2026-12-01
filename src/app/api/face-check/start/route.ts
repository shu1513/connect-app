import { errorSummary } from "@/lib/email";
import { FaceCheckError, startFaceCheck } from "@/lib/safety/face-check";
import { FACE_WORDS } from "@/lib/safety/face-words";
import { getUser } from "@/lib/session";

/**
 * Starts a face check before a call (plans/62-stand-in-hosts.md, part 4). The body is
 * { callId, agreed, shown }: the call, the tick, and the version of the Face Check Notice the page
 * showed. Without the host's agreement no check is started. Answers Amazon's number for the
 * check, which the browser sends the video to, the try's own number, and a mark that ties both to this host and call.
 */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
  if (user.paused) return Response.json({ error: "Your account is paused, so you cannot join calls." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { callId?: unknown; agreed?: unknown; shown?: unknown } | null;
  try {
    return Response.json(await startFaceCheck({ userId: user.id, callId: String(body?.callId ?? ""), agreed: body?.agreed === true, shown: typeof body?.shown === "string" ? body.shown : null, now: new Date() }));
  } catch (error) {
    if (error instanceof FaceCheckError) return Response.json({ error: error.message }, { status: 409 });
    console.error(`[face check] starting a check failed (${errorSummary(error)})`);
    return Response.json({ error: FACE_WORDS.couldNot }, { status: 500 });
  }
}
