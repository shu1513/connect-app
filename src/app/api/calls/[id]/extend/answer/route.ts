import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { answerExtensionOfCall, ExtendError } from "@/lib/extend/extend";
import { isRefusal } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { turnedAwaySaid } from "@/lib/call-page/in-call-user";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The host accepts or declines a request for more time, from inside the call. The body is { extensionId, accept }.
 *
 * What it refuses with is said in the reader's language (plans/171, piece 2m). "Please sign in." is the sentence
 * the phone apps' door says for the same thing; "Request not found." is the one asking for a call is refused with;
 * "Something went wrong. Nothing was changed. Please try again." is the call page's own.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/calls/[id]/extend/answer">) {
  const user = await getUser();
  const language = await viewerLanguage();
  // (Someone who is signed in and has terms to accept is told that, not "Please sign in.": plans/184.)
  if (!user) return Response.json({ error: await turnedAwaySaid(language) }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { extensionId?: unknown; accept?: unknown } | null;
  const extensionId = String(body?.extensionId ?? "");
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(id) || !uuid.test(extensionId) || typeof body?.accept !== "boolean") return Response.json({ error: words(language, "booking-refusals").requestNotFound }, { status: 404 });
  try {
    // The request must belong to the call in the address, and only the call's host can answer; anyone else gets "Request not found".
    return Response.json({ answer: await answerExtensionOfCall({ callId: id, extensionId, hostId: user.id, accept: body.accept }) });
  } catch (error) {
    // Which refusal it is, by its sentence, never by its English text.
    if (error instanceof ExtendError) return Response.json({ error: refusalSaid(error, language) }, { status: isRefusal(error, BOOKING_REFUSALS.requestNotFound) ? 404 : 409 });
    console.error(`[more time] answering failed for request ${extensionId}`, error);
    return Response.json({ error: words(language, "call").wentWrong }, { status: 500 });
  }
}
