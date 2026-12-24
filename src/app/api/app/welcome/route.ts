import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { shownFrom } from "@/lib/app-door/shown";
import type { AppWelcome, AppWelcomeDone } from "@/lib/app-door/types";
import { timeZones } from "@/lib/time-zones";
import { acceptedBefore, finishSigningUp, welcomeAgreements, welcomeWords } from "@/lib/welcome";
import { words } from "@/words/areas";

/**
 * The welcome step, for the phone app (plans/45-phone-apps/03-signing-in.md): "18 or older" and
 * the general documents, and, for a host, a new version of the Host Agreement (plans/91). For
 * someone who is logged in with a confirmed email address, whether or not the step is done: it is
 * the one address such a person may use before it.
 *
 * GET: what the app needs to show the step: its words, whether the tick is asked for, and the
 * documents this person is asked to accept with the version of each
 * (plans/46-agreements-live.md, decision 7). Reading only. `coming` is always empty since plan 91
 * (nothing is announced on the screen any more); the place stays because a copy of the app that
 * is already installed checks that it is there. The saved time zone and the list of zones are
 * still sent, for older copies of the app, which showed a list to choose from.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "confirmed");
  if (asked instanceof Response) return asked;
  const person = asked.person!;
  const now = new Date();
  const agreements = welcomeAgreements(person.owes, now).map(({ name, title, version, href }) => ({ name, title, version, href }));
  const returning = await acceptedBefore(person.id);
  // In the asker's language (plans/171): a copy of the app from before that plan sends none and reads English.
  const said = { language: asked.language, welcome: words(asked.language, "welcome"), signIn: words(asked.language, "sign-in") };
  const { title, intro, adult, sentence, whole, button } = welcomeWords(person.owes, returning, person.name, agreements.map((one) => one.title), said);
  const body: AppWelcome = { done: person.welcomed, returning, title, words: intro, adult, sentence, whole, button, agreements, coming: [], timeZone: person.timeZone, timeZones: timeZones() };
  return answer(body);
}

/**
 * POST: does the step, exactly as the website's form does (one shared function). "18 or older"
 * must be sent as `true` when the general documents are asked for, and the documents shown must
 * be the ones in effect. The app sends the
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
  if (result === "boxes" || result === "changed") return refuse("not_valid", words(asked.language, "welcome")[result]);
  // Closed, or no longer confirmed, since the gate let her in: answered as nobody. The app asks the opening address again, which says where she stands.
  if (result === "gone") return refuse("not_signed_in", undefined, undefined, asked.language);
  const body: AppWelcomeDone = { done: true };
  return answer(body);
}
