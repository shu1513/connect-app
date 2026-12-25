import { followersFor } from "@/lib/app-door/followers";
import { answer, appRequest } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";
import { followersPageAsked } from "@/lib/follows/followers";

/**
 * "My followers", for the phone app (plans/98-your-followers.md, part 2): what the website's
 * page /host/followers shows a host.
 *
 *   GET /api/app/hosting/followers          the newest followers
 *   GET /api/app/hosting/followers?page=2   the next page
 *
 * For whoever is signed in, a paused account too: a paused host still reads her list, as on the
 * website. Whose followers are read is decided by the sign-in alone; nothing in the address
 * chooses a host. Someone nobody follows reads "Nobody follows you yet." It only reads.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const page = followersPageAsked(new URL(request.url).searchParams.get("page") ?? undefined);
  return answer(await followersFor(asked.person!, page, switchesForApps(asked.switches), new Date(), asked.language));
}
