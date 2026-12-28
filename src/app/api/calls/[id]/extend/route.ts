import { askForMoreTime, ExtendError, WayChanged } from "@/lib/extend/extend";
import { readShown } from "@/lib/extend/rules";
import { CALL_WORDS } from "@/lib/home/call-words";
import { isRefusal } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { turnedAwaySaid } from "@/lib/call-page/in-call-user";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The customer asks for more time, from inside the call. The body is { minutes }, and for a call
 * booked with a membership also what the screen showed: { shown: { paidFrom, priceCents } }.
 *
 * What it refuses with is said in the reader's language (plans/171, piece 2m). "Please sign in." is the sentence
 * the phone apps' door says for the same thing, and "Call not found." the call page's own.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/calls/[id]/extend">) {
  const user = await getUser();
  const language = await viewerLanguage();
  // (Someone who is signed in and has terms to accept is told that, not "Please sign in.": plans/184.)
  if (!user) return Response.json({ error: await turnedAwaySaid(language) }, { status: 401 });
  const notFound = () => Response.json({ error: words(language, "call").notFound }, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const body = (await request.json().catch(() => null)) as { minutes?: unknown; shown?: unknown } | null;
  const shown = readShown(body?.shown);
  try {
    // Only the call's customer can ask; anyone else gets "Call not found".
    const asked = await askForMoreTime({ callId: id, customerId: user.id, minutes: Number(body?.minutes), shown });
    return Response.json(asked);
  } catch (error) {
    // Nothing was asked and nothing is held: how it would be paid is no longer what the screen showed. The member presses again.
    if (error instanceof WayChanged) return Response.json({ error: refusalSaid(error, language), changed: error.way }, { status: 409 });
    // Which refusal it is, by its sentence, never by its English text.
    if (error instanceof ExtendError) return isRefusal(error, CALL_WORDS.notFound) ? notFound() : Response.json({ error: refusalSaid(error, language) }, { status: 409 });
    console.error(`[more time] asking failed for call ${id}`, error);
    return Response.json({ error: words(language, "more-time-refusals").wentWrong }, { status: 500 });
  }
}
