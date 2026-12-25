import { disputeFor } from "@/lib/app-door/disputes";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";

/**
 * One bank dispute of the signed-in host, for the phone app
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md): what the website's page tells her about it.
 *
 *   GET /api/app/hosting/disputes/[id]
 *
 * For whoever is signed in, a paused account too, as on the website: a pause must not cost a host
 * her answer to a bank. Whose dispute it is comes from the sign-in alone, and the app never asks
 * as a founder. One that does not exist, one that is somebody else's and one the app does not
 * show are all the same "not found". Reading it changes nothing.
 *
 * Said in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosting/disputes/[id]">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const page = await disputeFor(asked.person!, id, asked.language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
