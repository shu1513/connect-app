import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hostPageFor } from "@/lib/app-door/host-page";
import { roughFigureFor } from "@/lib/rates/reader";
import { knowsTextPosts } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * A host's page for the phone app (plans/45-phone-apps/05-search-and-a-hosts-page.md). Open to
 * anyone, like the website's page; who is looking decides what is on it, by the very rules of
 * the website's page (one shared function). `?length=30` and `?mlength=30` choose the length whose
 * open times are sent; `?after=` is where her list of posts ended, for "Show more" (a copy that knows text posts,
 * plans/144, part 4). A page that does not exist, and one this person may not open, are the same
 * "not found". As on the website, someone with "18 and terms" still to do counts as a guest here;
 * when the page cannot be shown to a guest, such a person is told to accept first (the app then
 * asks where she stands and shows the step), for every handle alike, so nothing is given away
 * (plans/91).
 *
 * The page's own sentences, and a refusal, are said in the language the app asked in (plans/171, piece 2e).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]">) {
  const asked = await appRequest(request, "anyone");
  if (asked instanceof Response) return asked;
  const { handle } = await ctx.params;
  const query = new URL(request.url).searchParams;
  const viewer = asked.person?.welcomed ? { id: asked.person.id } : null;
  const page = await hostPageFor(viewer, handle, { length: query.get("length") ?? undefined, mlength: query.get("mlength") ?? undefined, after: query.get("after") ?? undefined }, switchesForApps(asked.switches), { counted: asked.switches.pageVisitsOnAt !== null, signedInId: asked.person?.id ?? null }, knowsTextPosts(asked.client), asked.language, await roughFigureFor({ timeZone: asked.person?.timeZone ?? null, headers: request.headers }, new Date(), asked.switches.ownCurrency !== "off"));
  if (!page && asked.person && !asked.person.welcomed) return refuse("welcome_needed", undefined, undefined, asked.language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
