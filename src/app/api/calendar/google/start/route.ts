/**
 * "Connect Google Calendar" on the Account page
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): sends the person to Google to allow
 * Connect to make a calendar of its own in their Google Calendar. Built like "Connect your YouTube": a note of who
 * started is kept in a cookie only this server can read and that is sent only to the return address.
 *
 * The page's button is a plain form that posts here. Whatever is wrong, the person ends on a page of our own.
 * (The phone app starts through its own door, src/app/api/app/account/google-calendar.)
 */
import { cookies } from "next/headers";
import { startConnect } from "@/lib/calendar/connections";
import { calendarConnectOpenFor, GOOGLE_CALENDAR_COOKIE, GOOGLE_CALENDAR_COOKIE_PATH, googleCalendarSettings } from "@/lib/calendar/google";
import { fromThisSite } from "@/lib/same-site";
import { getUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Sends the browser on, to a page of our own or to Google's screen. Never to an address a request named. */
function goTo(address: string): Response {
  return new Response(null, { status: 303, headers: { location: address, "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  // Only from our own page: another website cannot send a signed-in person's browser off to Google.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent("/account")}`);
  if (user.paused) return goTo("/paused");
  const settings = googleCalendarSettings();
  // Not open for this person (the switch is off and they are no named test person): the page had no button, and
  // the address does nothing.
  if (!settings || !calendarConnectOpenFor(user.email)) return goTo("/account");
  const login = startConnect({ userId: user.id, now: new Date(), settings });
  (await cookies()).set(GOOGLE_CALENDAR_COOKIE, login.note, {
    httpOnly: true,
    secure: true,
    // "lax" is what lets the cookie come back when Google returns the person to us.
    sameSite: "lax",
    path: GOOGLE_CALENDAR_COOKIE_PATH,
    maxAge: login.maxAgeSeconds,
  });
  return goTo(login.url);
}
