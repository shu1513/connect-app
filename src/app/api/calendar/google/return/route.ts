/**
 * Where Google sends a person back after "Connect Google Calendar"
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md). This one address is registered with
 * Google. From the website, the person ends on the Account page: with the line "Connected to Google Calendar.",
 * or with one sentence when nothing was connected.
 *
 * A return that was started in the phone app is told first, by the shape of the value Google hands back. Then no
 * cookie is read or removed and nobody has to be signed in to the website: the phone's browser sheet has no
 * sign-in of ours, and whoever it does know is not the person in the app. Who the try is for is read from the
 * try. It ends on a fixed page that says nothing about the result; the app asks for that itself.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { finishConnect, finishConnectFromApp, isAppState } from "@/lib/calendar/connections";
import { GOOGLE_CALENDAR_COOKIE, GOOGLE_CALENDAR_COOKIE_PATH, googleCalendarSettings } from "@/lib/calendar/google";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const back = { settings: googleCalendarSettings(), code: query.get("code"), state: query.get("state"), refused: query.has("error"), now: new Date() };
  if (isAppState(back.state)) {
    await finishConnectFromApp(back).catch((error: unknown) => {
      console.error("[calendar] a return from the phone app failed", error instanceof Error ? error.name : "error");
    });
    redirect("/calendar/done");
  }
  const jar = await cookies();
  const note = jar.get(GOOGLE_CALENDAR_COOKIE)?.value;
  // Removed first, before the login check, the settings or any request: a second visit to this address finds no
  // note, so a return counts once.
  jar.delete({ name: GOOGLE_CALENDAR_COOKIE, path: GOOGLE_CALENDAR_COOKIE_PATH });

  // Someone who is not logged in is sent to log in, and has to start again from the Account page.
  const user = await requireUser("/account");
  const said = await finishConnect({ ...back, note, userId: user.id }).catch((error: unknown) => {
    console.error("[calendar] a return failed", error instanceof Error ? error.name : "error");
    return ACCOUNT_WORDS.calendarNotConnected;
  });
  // Connected: the page's own line says so, and nothing else is said.
  redirect(`${said ? withNotice("/account", said) : "/account"}#calendar`);
}
