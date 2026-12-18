import { notFound } from "next/navigation";
import { calendarFileByKey, calendarFileOf } from "@/lib/call-page/calendar-file";
import { CALENDAR_ENTRY_FILE_NAME } from "@/lib/calendar/ics";
import { getUser } from "@/lib/session";

/**
 * The file of "Add to calendar" on a booked call's page
 * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a): the person's own entry of the call, as
 * a download. It holds no address and nothing about money.
 *
 * Only for one of the call's two people: signed in on the website, or coming from the phone app with the key
 * the app was given (the app's sign-in is not a browser's; src/lib/calendar/button.ts). Everybody else gets "not
 * found", whether or not the call exists, and so does a call that has no button: one that has started or was
 * cancelled, a "call now". A key in the address decides alone: one that is wrong or too old is "not found" also
 * in a browser that is signed in.
 *
 * Never kept by a browser or anything on the way: the call may have moved by the next press.
 */
export async function GET(request: Request, ctx: RouteContext<"/calls/[id]/calendar">) {
  const { id } = await ctx.params;
  const key = new URL(request.url).searchParams.get("key");
  const now = new Date();
  const user = key === null ? await getUser() : null;
  const file = key !== null ? await calendarFileByKey(id, key, now) : user ? await calendarFileOf(id, user.id, now) : null;
  if (!file) notFound();
  return new Response(file, {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${CALENDAR_ENTRY_FILE_NAME}"`, "cache-control": "private, no-store" },
  });
}
