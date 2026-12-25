import { calendarFor } from "@/lib/app-door/calendar";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * A host's hours and rules, for the phone app (plans/45-phone-apps/15-a-hosts-hours.md).
 *
 *   GET /api/app/hosting/calendar
 *
 * What the website's calendar page shows, the times kept for one person included.
 * For someone with a host profile, a paused one too, who can read it and change none of it.
 * Reading it only reads.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if (!(await hasProfile(me.id))) return refuse("not_found");
  return answer(await calendarFor(me, switchesForApps(asked.switches).memberships, new Date(), asked.language));
}
