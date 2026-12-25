import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { owedFor } from "@/lib/app-door/owed";

/**
 * One amount a host owes back, for the phone app (plans/45-phone-apps/16b-money-owed-back.md):
 * what the website tells her about it, after a refund or after a lost bank dispute.
 *
 *   GET /api/app/hosting/owed/[id]
 *
 * For whoever is signed in, a paused account too, as on the website. Whose take-back it is comes
 * from the sign-in alone. One that does not exist, one that is somebody else's and one the app
 * does not show are all the same "not found". Reading it changes nothing.
 *
 * Said in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosting/owed/[id]">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const page = await owedFor(asked.person!, id, asked.language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
