/**
 * A person's list of booked calls, for the calendar that subscribed to it ("Subscribe in Apple Calendar",
 * plans/145-calls-in-your-own-calendar/05-icloud.md). No sign-in: Apple's Calendar cannot sign in. The secret in
 * the address is what says whose list it is; anything else gets "not found", with nothing to tell the two apart.
 * A route handler, as the call's own calendar file is: it answers with a file, not a page.
 */
import { feedFor } from "@/lib/calendar/feed";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const file = await feedFor((await context.params).key, new Date()).catch((error: unknown) => {
    console.error("[calendar] a list could not be made", error instanceof Error ? error.name : "error");
    return null;
  });
  if (!file) return new Response("Not found.", { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(file, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, no-store" } });
}
