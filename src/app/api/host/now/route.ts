import { switchRefusalSaid } from "@/lib/booking/available-now-said";
import { BookingError } from "@/lib/booking/bookings";
import { availableAgain, liveForHost, setAvailableNow, stillHere } from "@/lib/booking/now";
import { placeFrom } from "@/lib/booking/now-rules";
import { isUuid } from "@/lib/booking/rules";
import { TERMS_ONLY } from "@/lib/call-page/in-call-now";
import { owesOnlyTerms } from "@/lib/call-page/in-call-user";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * A page says whom it is showing (plans/89-available-now-everywhere.md): the slide is in the top bar of every page,
 * and a tab can stay open while someone else signs in in another tab of the same browser. Such a tab is told
 * "please sign in": it is neither shown nor allowed to change anything of the person who is signed in now. (A page
 * that says nothing, such as one loaded before this came, is answered as before.)
 */
function forSomeoneElse(request: Request, userId: string): boolean {
  const meant = request.headers.get("x-connect-for");
  return meant !== null && meant !== userId;
}

/**
 * "Please sign in." With one thing more for the page that asked (plans/184-a-call-is-not-interrupted.md): a header
 * that says when the very person the page shows is signed in and only has terms to accept. A page that is in a call
 * then stays as it is; for everything else it is drawn anew, as always.
 */
async function pleaseSignIn(request: Request, language: Language): Promise<Response> {
  const owes = await owesOnlyTerms();
  const termsOnly = owes !== null && !forSomeoneElse(request, owes);
  return Response.json({ error: words(language, "door").not_signed_in }, { status: 401, headers: termsOnly ? { [TERMS_ONLY]: "1" } : undefined });
}

/**
 * What the host's "Available now" page shows; it asks every few seconds. `?place=`: the name the
 * page made up for its tab, so the answer can say whether the period that runs is this tab's own.
 *
 * What this address and the one below refuse with is said in the reader's language (plans/171, part 3, piece 3q).
 * "Please sign in." and "Your account is paused." are the sentences the phone apps' door says for the same things
 * (the area "door"); "Something went wrong. Please try again." is the sign-in pages' (the area "sign-in").
 */
export async function GET(request: Request) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user || forSomeoneElse(request, user.id)) return pleaseSignIn(request, language);
  const place = placeFrom("web", new URL(request.url).searchParams.get("place"));
  return Response.json(await liveForHost(user.id, new Date(), place, language), { headers: { "cache-control": "no-store" } });
}

/**
 * Switching "available now" on (`{ on: true }`) or off (`{ on: false }`),
 * or the page saying it is still open (`{ heartbeat: true }`), or the page she
 * is at after a call now she accepted (`{ again: true }`): she is available
 * again if that call is over, and `wait: true` says it is still running
 * (plans/151, part 6). A page that is
 * closing says `{ on: false, period }`: off, but only for the period it
 * was showing, and only if this tab started it.
 *
 * A page that was open before the slide came (plans/84-available-now-slide.md,
 * decision 7) still sends `{ minutes }`: a number of minutes is read as on,
 * and `null` as off.
 *
 * Every one of them carries `place`, the name the page made up for its tab
 * (plans/45-phone-apps/11-available-now.md, decision 2): only the place that
 * started a period keeps it alive, or ends it by closing. Switching off on
 * purpose works from any tab.
 */
export async function POST(request: Request) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user || forSomeoneElse(request, user.id)) return pleaseSignIn(request, language);
  if (user.paused) return Response.json({ error: words(language, "door").paused }, { status: 403 });
  const refusals = words(language, "available-now-refusals");
  const body = (await request.json().catch(() => ({}))) as { on?: unknown; minutes?: unknown; heartbeat?: boolean; place?: unknown; period?: unknown; until?: unknown; again?: unknown };
  const now = new Date();
  const place = placeFrom("web", body.place);
  try {
    if (body.heartbeat) return Response.json(await stillHere(user.id, now, place));
    if (body.again !== undefined) {
      if (body.again !== true || !place) return Response.json({ error: refusals.outOfDate }, { status: 400 });
      const again = await availableAgain({ hostId: user.id, now, place });
      return Response.json({ ...again.state, wait: again.wait });
    }
    const on = typeof body.on === "boolean" ? body.on : body.minutes === null ? false : typeof body.minutes === "number" ? true : null;
    if (on === null) return Response.json({ error: refusals.outOfDate }, { status: 400 });
    // A page loaded before periods had names cannot name its tab, and a period it started could not be ended by its
    // closing. It may still keep alive and end a period that was running when the update came; it starts no new one.
    if (on && !place) return Response.json({ error: refusals.outOfDateSwitch }, { status: 409 });
    // (A page loaded before periods had names says `until` as it closes, and names no period and no place: it then
    // ends only a period without a name, which is one from its own time.)
    const named = typeof body.period === "string" && isUuid(body.period) ? body.period : null;
    const closing = !on && (body.period !== undefined || body.until !== undefined) ? { period: named } : undefined;
    return Response.json(await setAvailableNow({ hostId: user.id, on, now, place, closing }));
  } catch (error) {
    // (A refusal of the switch, with the hour in it written the reader's way.)
    if (error instanceof BookingError) return Response.json({ error: switchRefusalSaid(error, language) }, { status: 409 });
    console.error("[now] could not change availability", error);
    return Response.json({ error: words(language, "sign-in").wentWrong }, { status: 500 });
  }
}
