import { answer, appRequest } from "@/lib/app-door/gate";
import { membershipListFor } from "@/lib/app-door/membership";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * A person's own memberships as a member, for the phone app
 * (plans/45-phone-apps/13-memberships.md, decision 2): the way to each of them, in every position
 * of the apps' switch, "off" included. A person whose membership renews must always find it.
 * Reading it only reads. (An invitation is listed only where the apps may show one.)
 *
 * With it comes the newest open invitation, for the box the app shows once over whatever screen is
 * in front (plans/124-invite-after-a-call.md): the app asks this address while it is at the front.
 *
 * Answered in the asker's language (plans/171, part 4, piece 4b2).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await membershipListFor(asked.person!, switchesForApps(asked.switches).memberships, new Date(), asked.language));
}
