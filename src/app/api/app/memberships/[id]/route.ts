import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { membershipPageFor } from "@/lib/app-door/membership";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * One membership for its member, for the phone app (plans/45-phone-apps/13-memberships.md): what
 * the website's pages show, from the same reading and with the same sentences. Reading it only
 * reads: it starts no payment and moves no deadline.
 *
 * It answers in every position of the apps' switch (decision 2); what the switch does not allow
 * is left out of the answer, and refused at its own address. Someone else's membership and one
 * that does not exist are the same "not found".
 *
 * Answered in the asker's language (plans/171, part 4, piece 4b2).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/memberships/[id]">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const page = await membershipPageFor(asked.person!, id, switchesForApps(asked.switches).memberships, new Date(), null, asked.language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
