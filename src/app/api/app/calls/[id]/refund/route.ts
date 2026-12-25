import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { refundFor } from "@/lib/app-door/refund";

/**
 * GET /api/app/calls/[id]/refund: what the website's results page says about a refund, for one of
 * the call's two people (plans/45-phone-apps/10b-refunds.md), from the same reading as that page:
 * the customer's way to ask while they still can, where a request stands, and for the host what
 * she can still do with each payment (what to charge before the money is taken, what to give
 * back after). It only reads. A call that does not exist and one that is somebody else's are the
 * same "not found"; the founder's view of other people's calls stays on the website.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/refund">) {
  // Also for a paused person, as on the website: they may still ask, and still answer.
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  // Every sentence in the asker's language (plans/171, part 4, piece 4f).
  const body = await refundFor(asked.person!, id, new Date(), asked.language);
  return body ? answer(body) : refuse("not_found", undefined, undefined, asked.language);
}
