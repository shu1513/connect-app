import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { comingShown, shownFrom } from "@/lib/app-door/shown";
import type { AppWelcome, AppWelcomeDone } from "@/lib/app-door/types";
import { timeZones } from "@/lib/time-zones";
import { acceptedBefore, finishSigningUp, WELCOME_PROBLEMS, welcomeAgreements } from "@/lib/welcome";

/**
 * The last step of signing up, for the phone app (plans/45-phone-apps/03-signing-in.md): "18 or
 * older" and the general documents. For someone who is logged in with a confirmed
 * email address, whether or not the step is done: it is the one address such a person may use
 * before it.
 *
 * GET: what the app needs to show the step, with the documents the step accepts and the version
 * of each (plans/46-agreements-live.md, decision 7), and a notice for each version that is
 * announced and not yet in effect, in fixed words (plans/45-phone-apps/09a, decision 7). What is
 * accepted is still today's version and nothing else. Reading only. The saved time zone and the
 * list of zones are still sent, for older copies of the app, which showed a list to choose from.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "confirmed");
  if (asked instanceof Response) return asked;
  const person = asked.person!;
  const now = new Date();
  const agreements = welcomeAgreements(now).map(({ name, title, version, href }) => ({ name, title, version, href }));
  const body: AppWelcome = { done: person.welcomed, returning: await acceptedBefore(person.id), agreements, coming: comingShown(now), timeZone: person.timeZone, timeZones: timeZones() };
  return answer(body);
}

/**
 * POST: does the step, exactly as the website's form does (one shared function). "18 or older"
 * must be sent as `true`, and the documents shown must be the ones in effect. The app sends the
 * phone's own time zone along (an older copy sends the one chosen from its list); a missing or
 * unknown zone is no reason to refuse, it is just not saved. A `terms: true` alone, as an older
 * copy of the app sent it, is not enough: it does not say which documents the person was shown,
 * so nothing is written and the app is told to show the step again. Doing the step a second time
 * changes nothing and is answered the same.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "confirmed");
  if (asked instanceof Response) return asked;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { adult?: unknown; agreements?: unknown; timeZone?: unknown };
  const result = await finishSigningUp(asked.person!, {
    adult: given.adult === true,
    shown: shownFrom(given.agreements),
    timeZone: typeof given.timeZone === "string" ? given.timeZone : "",
  });
  if (result === "boxes" || result === "changed") return refuse("not_valid", WELCOME_PROBLEMS[result]);
  // Closed, or no longer confirmed, since the gate let her in: answered as nobody. The app asks the opening address again, which says where she stands.
  if (result === "gone") return refuse("not_signed_in");
  const body: AppWelcomeDone = { done: true };
  return answer(body);
}
