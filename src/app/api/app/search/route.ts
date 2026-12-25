import { answer, appRequest } from "@/lib/app-door/gate";
import { searchFor } from "@/lib/app-door/host-page";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * Finding a host by name, handle or confirmed social media name, for the phone app
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md). Open to anyone, like the website's search.
 * Who is searching only matters for one thing: a pair with a block in either direction never find
 * each other. As on the website, someone with "18 and terms" still to do counts as a guest here.
 *
 * Asked with nothing typed, it answers with "Hosts to explore" (plans/75-easier-to-use.md, part 7). That list is
 * stricter about who is looking: anyone the gate knows, "18 and terms" done or not, is never shown their own page or
 * a host with a block in either direction.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "anyone");
  if (asked instanceof Response) return asked;
  const viewer = asked.person?.welcomed ? { id: asked.person.id } : null;
  return answer(await searchFor(viewer, new URL(request.url).searchParams.get("q"), switchesForApps(asked.switches), asked.person?.id ?? null, asked.language));
}
