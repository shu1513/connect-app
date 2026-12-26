import { errorSummary } from "@/lib/email";
import { viewerLanguage } from "@/lib/language";
import { FaceCheckError, finishFaceCheck } from "@/lib/safety/face-check";
import { FACE_TRIES, faceFailedSaid, faceNoTriesSaid, faceTriesSaid, NO_CALL } from "@/lib/safety/face-words";
import { say } from "@/lib/home/say";
import { faceSaidIn } from "@/lib/safety/said";
import { getUser } from "@/lib/session";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Finishes a face check (plans/62-stand-in-hosts.md, part 4). The body is { callId, sessionId, attempt, proof }, as the
 * start gave them. The server asks Amazon and Stripe itself: nothing the browser says about the result is
 * believed. Answers how it came out, with the sentence to show, in the reader's language (plans/171, part 4,
 * piece 4g: the areas "face-check" and "face-check-refusals").
 */
export async function POST(request: Request) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  const said = faceSaidIn(language);
  const body = (await request.json().catch(() => null)) as { callId?: unknown; sessionId?: unknown; attempt?: unknown; proof?: unknown } | null;
  try {
    const callId = String(body?.callId ?? "");
    const result = await finishFaceCheck({ userId: user.id, callId, sessionId: String(body?.sessionId ?? ""), attempt: String(body?.attempt ?? ""), proof: String(body?.proof ?? ""), now: new Date() });
    // (No call: the check a host on hold starts from her own pages, plans/179, part 3. Its tries are a day's, and a pass lifts the hold.)
    const hold = callId === NO_CALL;
    if (result.outcome === "failed") {
      const noTries = hold ? say(said.refusals.holdNoTries, { tries: FACE_TRIES, supportEmail: SUPPORT_EMAIL }, language) : faceNoTriesSaid(said, SUPPORT_EMAIL);
      const tries = hold ? say(said.own.holdTries, { left: result.triesLeft, tries: FACE_TRIES }, language) : faceTriesSaid(said, result.triesLeft);
      return Response.json({ outcome: "failed", triesLeft: result.triesLeft, message: result.triesLeft > 0 ? faceFailedSaid(said, result.triesLeft) : noTries, tries });
    }
    if (result.outcome === "not_finished") return Response.json({ outcome: "not_finished", message: said.refusals.notFinished });
    return Response.json({ outcome: "done", message: hold ? said.refusals.holdDone : said.refusals.done });
  } catch (error) {
    if (error instanceof FaceCheckError) return Response.json({ error: refusalSaid(error, language) }, { status: 409 });
    console.error(`[face check] finishing a check failed (${errorSummary(error)})`);
    return Response.json({ error: said.refusals.couldNot }, { status: 500 });
  }
}
