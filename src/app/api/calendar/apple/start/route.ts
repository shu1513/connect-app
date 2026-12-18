/**
 * "Subscribe in Apple Calendar" on the Account page (plans/145-calls-in-your-own-calendar/05-icloud.md): a plain
 * form posts here, and the browser is sent to the person's own list at an address that begins with "webcal",
 * which makes an iPhone or a Mac ask "Subscribe?". Nothing changes here but a note of the try: the subscription
 * counts once Apple's Calendar has fetched the list (src/lib/calendar/feed.ts).
 */
import { db } from "@/db";
import { appleCalendarOpenFor } from "@/lib/calendar/apple";
import { connectionStateOf } from "@/lib/calendar/connections";
import { startSubscription } from "@/lib/calendar/feed";
import { fromThisSite } from "@/lib/same-site";
import { getUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function goTo(address: string): Response {
  return new Response(null, { status: 303, headers: { location: address, "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  // Only from our own page: the address this answers with is a secret of the signed-in person's.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent("/account")}`);
  if (user.paused) return goTo("/paused");
  // Not open for this person, or a calendar is connected already (the page had no button): the address does nothing.
  if (!appleCalendarOpenFor(user.email) || (await connectionStateOf(db, user.id)) === "working") return goTo("/account");
  return goTo((await startSubscription({ userId: user.id, now: new Date() })) ?? "/account");
}
