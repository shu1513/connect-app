import { errorSummary } from "@/lib/email";
import { FaceCheckError, finishFaceCheck } from "@/lib/safety/face-check";
import { FACE_WORDS } from "@/lib/safety/face-words";
import { getUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";

/**
 * Finishes a face check (plans/62-stand-in-hosts.md, part 4). The body is { callId, sessionId, attempt, proof }, as the
 * start gave them. The server asks Amazon and Stripe itself: nothing the browser says about the result is
 * believed. Answers how it came out, with the sentence to show.
 */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { callId?: unknown; sessionId?: unknown; attempt?: unknown; proof?: unknown } | null;
  try {
    const result = await finishFaceCheck({ userId: user.id, callId: String(body?.callId ?? ""), sessionId: String(body?.sessionId ?? ""), attempt: String(body?.attempt ?? ""), proof: String(body?.proof ?? ""), now: new Date() });
    if (result.outcome === "failed") return Response.json({ outcome: "failed", triesLeft: result.triesLeft, message: result.triesLeft > 0 ? FACE_WORDS.failed(result.triesLeft) : FACE_WORDS.noTries(SUPPORT_EMAIL), tries: FACE_WORDS.tries(result.triesLeft) });
    if (result.outcome === "not_finished") return Response.json({ outcome: "not_finished", message: FACE_WORDS.notFinished });
    return Response.json({ outcome: "done", message: FACE_WORDS.done });
  } catch (error) {
    if (error instanceof FaceCheckError) return Response.json({ error: error.message }, { status: 409 });
    console.error(`[face check] finishing a check failed (${errorSummary(error)})`);
    return Response.json({ error: FACE_WORDS.couldNot }, { status: 500 });
  }
}
