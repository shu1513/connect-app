import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { startIdentityFor } from "@/lib/app-door/identity";
import { shownFrom } from "@/lib/app-door/shown";
import type { AppIdentityStart } from "@/lib/app-door/types";
import { AgreementError } from "@/legal/accept";
import { IdentityError, IdentityHeld } from "@/lib/safety/identity";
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
 * No box is ticked any more (plans/176-two-steps-to-start.md, part 4): `own`, which a copy of the app from before
 * then still sends, is not asked for and not read. The answer carries the number of the check that was started,
 * which the app hands back when the same press leads on to the payout form (POST /api/app/hosting/payouts/start).
 *
 * `stay: true` is sent by the one button for the ID check and the payout set-up together: Stripe then returns to the fixed page
 * whose link opens no screen of the app (/identity/done/stay), so the app stays where the button was pressed.
 *
 *   POST /api/app/identity/start   { agreements: [{ name, version }], stay?: true }
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  // The notice the app showed above its button, as GET /api/app/identity gave it: `agreements: [{ name, version }]`.
  // Pressing the button is the agreement to it; a request that does not name it, or names an older version, starts
  // nothing and writes nothing (the app then shows the notice again).
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { agreements?: unknown; stay?: unknown };
  const shown = shownFrom(given.agreements ?? null);
  try {
    const body: AppIdentityStart = await startIdentityFor(asked.person!, shown, given.stay === true);
    return answer(body);
  } catch (error) {
    if (error instanceof IdentityError || error instanceof AgreementError) return refuseWith("not_valid", error, asked.language);
    // Stripe is looking at a check of theirs, or will not check them because of their age (plans/200, rules 2 and 4):
    // nothing is started, and the app, which asks where the check stands after every press, shows that. (An account
    // paused in this very moment is told so by its next question.)
    if (error instanceof IdentityHeld) {
      const said = words(asked.language, "id-check");
      return refuse("not_valid", error.why === "checking" ? said.pending : error.why === "age" ? said.ageRefused : said.notStarted, undefined, asked.language);
    }
    console.error("[identity] could not start a check for the app", error);
    return refuse("not_valid", words(asked.language, "id-check").notStarted, undefined, asked.language);
  }
}
