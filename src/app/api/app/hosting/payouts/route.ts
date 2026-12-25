import { answer, appRequest } from "@/lib/app-door/gate";
import { payoutsFor } from "@/lib/app-door/payouts";

/**
 * Where the signed-in person's payout account at Stripe stands, for the phone app
 * (plans/45-phone-apps/14b-outside-pages.md, decision 1).
 *
 *   GET /api/app/hosting/payouts
 *
 * The server asks Stripe; what happened in the phone's browser sheet is never part of the answer.
 * So the same question is right after the person came back through Connect's page, after they
 * closed the sheet by hand, and whenever the screen is opened. A paused account may look, and is
 * offered no button.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  // Said in the asker's language (plans/171, piece 3h).
  return answer(await payoutsFor(asked.person!, asked.language));
}
