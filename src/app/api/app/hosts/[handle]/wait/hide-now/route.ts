import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppNowRowHidden } from "@/lib/app-door/types";
import { handleShapeProblem, tidyHandle } from "@/lib/profiles/handles";
import { hideAvailableNow } from "@/lib/waits/waits";
import { words } from "@/words/areas";

/**
 * "×" on the row "Maya Chen is available now", from the phone app (plans/160, rule 5; the founder, 24 December 2026):
 *
 *   POST /api/app/hosts/[handle]/wait/hide-now
 *
 * The row is put away until she switches on again; his hours and his notifications stay. Anyone may put away their
 * own, also with a paused account. The answer is the same whether or not there is such a host, such hours or such
 * a row: nothing is given away about a handle. The app then reads its home screen again.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/wait/hide-now">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const handle = tidyHandle((await ctx.params).handle);
  try {
    if (!handleShapeProblem(handle)) await hideAvailableNow(asked.person!.id, handle);
  } catch (error) {
    console.error(`[time waits] could not put the row away from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", words(asked.language, "notify").wentWrong, undefined, asked.language);
  }
  const body: AppNowRowHidden = { done: true };
  return answer(body);
}
