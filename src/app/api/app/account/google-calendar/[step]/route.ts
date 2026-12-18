import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone, AppConnectCalendarDone, AppConnectCalendarStart } from "@/lib/app-door/types";
import { connectTryState, startConnectFromApp, unlinkCalendar } from "@/lib/calendar/connections";
import { calendarConnectOpenFor, googleCalendarSettings } from "@/lib/calendar/google";

/**
 * "Your calendar" on the phone app's Account screen
 * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md; decision 7 of the plan's overview: nobody
 * has to leave the app for the website to connect a calendar):
 *
 *   POST /api/app/account/google-calendar/start    "Connect Google Calendar": answers with Google's own page for the app to open, and the id of the try
 *   POST /api/app/account/google-calendar/done     back from Google's page: the sentence of that try (body: tryId), and whether to ask again
 *   POST /api/app/account/google-calendar/unlink   "Unlink"
 *
 * Built like "Use my TikTok photo" in the app: the server starts a try and names the outside page, the app opens
 * it in the phone's browser sheet, then asks what the try came to. The sheet has no sign-in of ours, so the try
 * itself says who it is for (src/lib/calendar/connections.ts). Whose calendar is connected or unlinked is decided
 * by the app's sign-in alone, and a try is only ever asked about by the person who started it.
 *
 * Starting is for an account that is not paused, as on the website, and only while connecting is open for this
 * person. Asking about a try and "Unlink" are for whoever is signed in, a paused account too: taking our key away
 * is never refused.
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  try {
    if (step === "start") {
      const settings = googleCalendarSettings();
      if (me.paused || !settings || !calendarConnectOpenFor(me.email)) return refuse("not_found");
      return answer((await startConnectFromApp({ userId: me.id, now: new Date(), settings })) satisfies AppConnectCalendarStart);
    }
    if (step === "done") {
      const body: unknown = await request.json().catch(() => null);
      const tryId = body && typeof body === "object" && "tryId" in body && typeof body.tryId === "string" ? body.tryId : "";
      return answer((await connectTryState({ userId: me.id, tryId, now: new Date() })) satisfies AppConnectCalendarDone);
    }
    if (step === "unlink") {
      await unlinkCalendar(me.id, new Date());
      // Nothing is said: the line "Connected to Google Calendar." is gone, and the button is back.
      return answer({ said: "" } satisfies AppAccountDone);
    }
    return refuse("not_found");
  } catch (error) {
    console.error("[app account] a step on the calendar failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid");
  }
}
