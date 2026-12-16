import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { proposalForApp } from "@/lib/app-door/proposals";

/**
 * One proposal of other times, for the phone app (plans/131-propose-all-free-times.md, part 3): for the person who
 * chooses from it and for the one who sent it. Reading it changes nothing. A proposal that does not exist and one
 * that is somebody else's are the same "not found".
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/proposals/[id]">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const page = await proposalForApp(asked.person!.id, id, new Date());
  return page ? answer(page) : refuse("not_found");
}
