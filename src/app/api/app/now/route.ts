import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { nowFor } from "@/lib/app-door/now";
import { switchesForApps } from "@/lib/app-door/start";
import { placeFrom } from "@/lib/booking/now-rules";

/**
 * A host's "available now" for the phone app (plans/45-phone-apps/11-available-now.md): whether
 * it is on, whether this phone started the period that runs (`?place=`, the name the phone made up
 * for itself), and the requests for a call right now that wait for her. Whose it is comes from the
 * sign-in. Reading it changes nothing: the screen asks this address again while it is in front,
 * and whenever the app comes back to the front (it never shows "on" from memory). Answered in
 * the asker's language (plans/171, part 3, piece 3q).
 *
 * For someone who may act, as the website's page is. Refused while "available now" is switched
 * off for the apps.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off", undefined, undefined, asked.language);
  const place = placeFrom("app", new URL(request.url).searchParams.get("place"));
  // Without the phone's own name nothing can be said about whose period runs: a period with no place is a browser tab's.
  if (!place) return refuse("not_valid", undefined, undefined, asked.language);
  return answer(await nowFor(asked.person!, place, new Date(), asked.language));
}
