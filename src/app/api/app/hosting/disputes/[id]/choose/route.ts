import { chooseFor } from "@/lib/app-door/disputes";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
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
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosting/disputes/[id]/choose">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as unknown;
  const sent = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const done = await chooseFor(asked.person!, id, sent.choice);
  if (done === null) return refuse("not_found");
  if ("refused" in done) return refuse("not_valid", done.refused);
  return answer(done satisfies AppDisputeChosen);
}
