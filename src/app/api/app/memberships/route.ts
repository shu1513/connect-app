import { answer, appRequest } from "@/lib/app-door/gate";
import { membershipListFor } from "@/lib/app-door/membership";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * A person's own memberships as a member, for the phone app
 * (plans/45-phone-apps/13-memberships.md, decision 2): the way to each of them, in every position
 * of the apps' switch, "off" included. A person whose membership renews must always find it.
 * Reading it only reads. (An invitation is listed only where the apps may show one.)
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await membershipListFor(asked.person!, switchesForApps(asked.switches).memberships));
}
