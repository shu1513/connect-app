import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppConnectionPass } from "@/lib/app-door/types";
import { startTest } from "@/lib/connection/tests";
import { APP_NAME } from "@/lib/home/app-name";

/**
 * POST /api/app/connection-test: starts a connection check for the phone app
 * (plans/45-phone-apps/09c-the-connection-check.md, decision 2). It is the twin of
 * /api/connection-test: the app is let in by the door, where the website's address asks "did one
 * of our own pages send this?", and everything else is the same: only for someone who may join
 * calls (signed in, not paused), not while the founder's "stop joining" switch is on, and with the
 * same limits and the same private test room (startTest).
 *
 * Whatever is refused here, the person simply sees "not measured". The answer of a check is
 * worked out on their phone and never sent back.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (asked.switches.joiningOff) return refuse("switched_off", `Calls are paused across ${APP_NAME} right now, so the connection cannot be checked.`);
  try {
    const started = await startTest(asked.person!.id);
    // The limit, too soon after the last one, or the video service was too slow to make the room.
    if (!started.ok) return refuse("not_valid", "A connection check cannot be started right now. Please try again in a little while.");
    const body: AppConnectionPass = { token: started.token, serverUrl: started.serverUrl };
    return answer(body);
  } catch (error) {
    // The video service could not be asked: nothing was decided, so nothing is refused.
    console.error("[connection test] could not start a test for the app", error);
    return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
  }
}
