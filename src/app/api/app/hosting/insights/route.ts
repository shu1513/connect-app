import { answer, appRequest } from "@/lib/app-door/gate";
import { insightsFor } from "@/lib/app-door/insights";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * "Insights", for the phone app (plans/161-post-results.md, part 4): what the website's page /host/insights shows
 * a host.
 *
 *   GET /api/app/hosting/insights
 *
 * For whoever is signed in, a paused account too, as on the website. Whose numbers are read is decided by the
 * sign-in alone; nothing in the address chooses a host. It only reads.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await insightsFor(asked.person!, switchesForApps(asked.switches), new Date(), asked.language));
}
