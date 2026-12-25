import { answer, appRequest } from "@/lib/app-door/gate";
import { hostingFor } from "@/lib/app-door/hosting";
import { switchesForApps } from "@/lib/app-door/start";
import { networkCountry } from "@/lib/profiles/country-guess";

/**
 * The Hosting screen of the phone app (plans/45-phone-apps/14-becoming-a-host.md): what a
 * person still needs before anyone can ask them for a call, their profile or the empty form, and
 * the two rules a host sets.
 *
 *   GET /api/app/hosting
 *
 * For a signed-in person, a paused one too (they can read all of it and change none of it), and
 * for someone who is not a host yet: this is where they apply. Reading only.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  // (Members are not named while memberships are switched off for the apps.)
  // The frame, her profile, her two rules, her accounts, her intro video and her videos' slide are said in the asker's language (plans/171, pieces 3c, 3d and 3e).
  return answer(await hostingFor(asked.person!, new Date(), networkCountry(request.headers), switchesForApps(asked.switches).memberships !== "off", asked.language));
}
