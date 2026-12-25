import { chooseFor } from "@/lib/app-door/disputes";
import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import type { AppDisputeChosen } from "@/lib/app-door/types";

/**
 * "Fight it" or "Give the money back" from the phone app
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md): the website's two buttons, on the same
 * function.
 *
 *   POST /api/app/hosting/disputes/[id]/choose   { choice: "fight" | "give_back" }
 *
 * For whoever is signed in, a paused account too, as on the website. Whose dispute it is comes
 * from the sign-in alone, and whether the app shows it is checked before the choice is looked at:
 * one that does not exist, one that is somebody else's and one the app does not show are the same
 * "not found", and nothing is changed.
 *
 * Saved: the website's sentence for that choice. Refused: the website's own reason (neither of
 * the two, already chosen, nothing to choose any more), and nothing was changed. The app then
 * reads the dispute again and shows what stands.
 *
 * Both are said in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4h): a refusal by its sentence, from the area "dispute-refusals".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosting/disputes/[id]/choose">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as unknown;
  const sent = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const done = await chooseFor(asked.person!, id, sent.choice, asked.language);
  if (done === null) return refuse("not_found", undefined, undefined, asked.language);
  if ("refused" in done) return typeof done.refused === "string" ? refuse("not_valid", done.refused, undefined, asked.language) : refuseWith("not_valid", done.refused, asked.language);
  return answer(done satisfies AppDisputeChosen);
}
