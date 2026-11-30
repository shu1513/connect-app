import { answer, appRequest } from "@/lib/app-door/gate";
import { followingFor } from "@/lib/app-door/people";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * "Hosts you follow", for the phone app (plans/45-phone-apps/17-contacts-and-following.md): what
 * the website's Following page shows, without the choice about diary posts.
 *
 *   GET /api/app/following
 *
 * For whoever is signed in, a paused account too. Whose list is read is decided by the sign-in
 * alone; nobody else ever reads it. It only reads.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await followingFor(asked.person!, switchesForApps(asked.switches), new Date()));
}
