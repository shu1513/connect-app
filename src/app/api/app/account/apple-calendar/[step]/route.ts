import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppSubscribeCalendarStart } from "@/lib/app-door/types";
import { db } from "@/db";
import { appleCalendarOpenFor } from "@/lib/calendar/apple";
import { connectionStateOf } from "@/lib/calendar/connections";
import { startSubscription } from "@/lib/calendar/feed";

/**
 * "Subscribe in Apple Calendar" on the phone app's Account screen (plans/145-calls-in-your-own-calendar/05-icloud.md):
 *
 *   POST /api/app/account/apple-calendar/start   answers with the address of the person's own list, for the app
 *                                                to hand to the phone, which asks "Subscribe?"
 *
 * Whose list it is is decided by the app's sign-in alone. Not for a paused account, only while subscribing is
 * open for this person, and not beside a calendar that is connected already. ("Unlink" is the one step under
 * Google's address: it removes whichever calendar is connected.)
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if ((await context.params).step !== "start") return refuse("not_found", undefined, undefined, asked.language);
  try {
    const open = !me.paused && appleCalendarOpenFor(me.email) && (await connectionStateOf(db, me.id)) !== "working";
    const url = open ? await startSubscription({ userId: me.id, now: new Date() }) : null;
    return url ? answer({ url } satisfies AppSubscribeCalendarStart) : refuse("not_found", undefined, undefined, asked.language);
  } catch (error) {
    console.error("[app account] a subscription could not be started", error instanceof Error ? error.name : "error");
    return refuse("not_valid", undefined, undefined, asked.language);
  }
}
