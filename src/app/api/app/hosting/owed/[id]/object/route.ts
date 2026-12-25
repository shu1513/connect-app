import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { objectFor } from "@/lib/app-door/owed";
import type { AppOwedObjected } from "@/lib/app-door/types";

/**
 * "I think this is wrong" from the phone app (plans/45-phone-apps/16b-money-owed-back.md): the
 * website's button, on the same function.
 *
 *   POST /api/app/hosting/owed/[id]/object   { objection }
 *
 * For whoever is signed in, a paused account too, as on the website: an objection takes nothing
 * and stops a taking, so a paused host must not lose it. Whose take-back it is comes from the
 * sign-in alone, and that is checked before her text is looked at: one that does not exist, one
 * that is somebody else's and one the app does not show are the same "not found", and nothing is
 * changed.
 *
 * Taken: the website's sentence for that. Refused: the website's own reason (too short, too long,
 * already objected to, already answered, no longer possible), and nothing was changed. Her text
 * is never sent back. The app then reads the take-back again and shows what stands.
 *
 * Both are said in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4h): a refusal by its sentence, from the area "owed-refusals".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosting/owed/[id]/object">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as unknown;
  const sent = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const done = await objectFor(asked.person!.id, id, sent.objection, asked.language);
  if (done === null) return refuse("not_found", undefined, undefined, asked.language);
  if ("refused" in done) return typeof done.refused === "string" ? refuse("not_valid", done.refused, undefined, asked.language) : refuseWith("not_valid", done.refused, asked.language);
  return answer(done satisfies AppOwedObjected);
}
