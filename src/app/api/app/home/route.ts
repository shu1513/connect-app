import { knowsTextPosts } from "@/lib/app-door/rules";
import { answer, appRequest } from "@/lib/app-door/gate";
import { homeFor } from "@/lib/app-door/home";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * The home page of someone who is signed in, for the phone app
 * (plans/45-phone-apps/04-the-home-page.md, plans/69-home-page-in-order.md): the next call and
 * whether it is urgent, the requests to answer, the calendar around the day asked for
 * (`?day=2026-11-20`; anything else is today) with this person's own requests, their member time,
 * followed hosts and suggested hosts. A paused person may look. Reading only: it never opens a room and never makes
 * suggestions.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const day = new URL(request.url).searchParams.get("day");
  return answer(await homeFor(asked.person!, day, switchesForApps(asked.switches), knowsTextPosts(asked.client), asked.language));
}
