import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { resultsFor } from "@/lib/app-door/results";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * GET /api/app/calls/[id]/results: the page after a call, for one of its two people
 * (plans/45-phone-apps/10-after-a-call.md), from the same reading as the website's page
 * /calls/[id]/results: the times, a receipt for each payment, the rating, the follow box, the
 * host's note, and the ways on. It only reads. A call that does not exist and one that is
 * somebody else's are the same "not found"; the founder's view of other people's calls stays on
 * the website.
 *
 * The reading is handed the asker's language (plans/171, piece 2n).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/results">) {
  // Also for a paused person, as on the website: a receipt stays readable.
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  // (`?next=1`: the app comes from the call screen and asks whether "Next call with …" is first, plans/157.)
  const body = await resultsFor(asked.person!, id, new Date(), switchesForApps(asked.switches), { next: new URL(request.url).searchParams.get("next") === "1" }, asked.language);
  return body ? answer(body) : refuse("not_found", undefined, undefined, asked.language);
}
