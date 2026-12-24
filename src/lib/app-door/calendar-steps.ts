import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone, AppConnectCalendarDone, AppConnectCalendarStart } from "@/lib/app-door/types";
import { connectTryState, saidAfterUnlink, startConnectFromApp, unlinkCalendar } from "@/lib/calendar/connections";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { APP_NAME } from "@/lib/home/app-name";
import { saidAgain } from "@/lib/home/said-again";
import type { CalendarService } from "@/lib/calendar/services";
import { words } from "@/words/areas";

/**
 * "Your calendar" on the phone app's Account screen (plans/145-calls-in-your-own-calendar, parts 3 and 4;
 * decision 7 of the plan's overview: nobody has to leave the app for the website to connect a calendar). The
 * same three steps for each service, each under the service's own address:
 *
 *   POST /api/app/account/google-calendar/start     "Connect Google Calendar"
 *   POST /api/app/account/outlook-calendar/start    "Connect Outlook"
 *        answers with the service's own page for the app to open, and the id of the try
 *   POST …/done     back from that page: the sentence of that try (body: tryId), and whether to ask again
 *   POST …/unlink   "Unlink": whichever calendar is connected (a person has one)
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
export async function calendarAppStep(request: Request, step: string, service: CalendarService): Promise<Response> {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  try {
    if (step === "start") {
      const started = !me.paused && service.openFor(me.email) ? await startConnectFromApp({ userId: me.id, now: new Date(), service }) : null;
      return started ? answer(started satisfies AppConnectCalendarStart) : refuse("not_found", undefined, undefined, asked.language);
    }
    if (step === "done") {
      const body: unknown = await request.json().catch(() => null);
      const tryId = body && typeof body === "object" && "tryId" in body && typeof body.tryId === "string" ? body.tryId : "";
      const state = await connectTryState({ userId: me.id, tryId, now: new Date(), service });
      // The sentence of the try is one of the Account page's own: said in the asker's language (plans/171).
      const again = saidAgain([[ACCOUNT_WORDS, words(asked.language, "account")]], { app: APP_NAME }, asked.language);
      return answer({ said: state.said ? again(state.said) : "", again: state.again } satisfies AppConnectCalendarDone);
    }
    if (step === "unlink") {
      // Nothing is said for Google and Outlook: the line that said it was connected is gone, and the buttons are
      // back. For Apple's Calendar one sentence: the person removes the subscription there themselves.
      return answer({ said: saidAfterUnlink(await unlinkCalendar(me.id, new Date()), APP_NAME, words(asked.language, "account"), asked.language) } satisfies AppAccountDone);
    }
    return refuse("not_found", undefined, undefined, asked.language);
  } catch (error) {
    console.error("[app account] a step on the calendar failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", undefined, undefined, asked.language);
  }
}
