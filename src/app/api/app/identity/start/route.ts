import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { startIdentityFor } from "@/lib/app-door/identity";
import { shownFrom } from "@/lib/app-door/shown";
import type { AppIdentityStart } from "@/lib/app-door/types";
import { AgreementError } from "@/legal/accept";
import { IdentityError } from "@/lib/safety/identity";
import { words } from "@/words/areas";

/**
 * Starts an identity check for the signed-in person and answers with Stripe's own page for it,
 * which the app opens in the phone's browser sheet
 * (plans/45-phone-apps/06-asking-for-a-call.md, decision 6). The limit on tries is the website's.
 * When the check is over, Stripe sends the person to one fixed page of Connect's that anyone may
 * open; the result is only ever read by GET /api/app/identity. A paused account starts no check
 * (the website sends a paused person away from its page for the check as well). What a start is refused with is
 * said in the asker's language (plans/171, piece 3g).
 *
 *   POST /api/app/identity/start   { agreements: [{ name, version }], own: true }
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  // The notice the app showed above its button, as GET /api/app/identity gave it: `agreements: [{ name, version }]`.
  // Pressing the button is the agreement to it; a request that does not name it, or names an older version, starts
  // nothing and writes nothing (the app then shows the notice again).
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { agreements?: unknown; own?: unknown };
  const shown = shownFrom(given.agreements ?? null);
  // A copy of the app from before the box does not send `own` at all, and has no box to tick: it is told to update,
  // not to tick a box it cannot show.
  if (given.own === undefined) return refuse("update_needed", undefined, undefined, asked.language);
  try {
    // `own: true`: the box above the button was ticked. Anything else starts nothing.
    const body: AppIdentityStart = { url: await startIdentityFor(asked.person!, shown, given.own === true) };
    return answer(body);
  } catch (error) {
    if (error instanceof IdentityError || error instanceof AgreementError) return refuseWith("not_valid", error, asked.language);
    console.error("[identity] could not start a check for the app", error);
    return refuse("not_valid", words(asked.language, "id-check").notStarted, undefined, asked.language);
  }
}
