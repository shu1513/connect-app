import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hostMembershipFor } from "@/lib/app-door/host-membership";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * A host's own membership and her members, for the phone app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): what the "Membership" part of the website's
 * Hosting page shows, from the same reading and with the same sentences. Reading it only reads:
 * no row is made, and Stripe is not asked anything.
 *
 * For anyone signed in, a paused host included, who is sent no button. It answers in every
 * position of the apps' switch (decision 2 as changed): a host must always see whom she takes
 * payments from. What the switch does not allow is left out of the answer, and refused at its own
 * address. Someone with no host profile is "not found".
 *
 * Answered in the asker's language (plans/171, part 4, piece 4d).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  // The apps' switch as the founder's own memberships switch leaves it: off for everyone is "off" here.
  const position = switchesForApps(asked.switches).memberships;
  // THE rule, before anything is read.
  if (!mayInApp(position, "host_see")) return refuse("switched_off", undefined, undefined, asked.language);
  const page = await hostMembershipFor(asked.person!, position, new Date(), null, asked.language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
