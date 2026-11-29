import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { startPayoutsFor } from "@/lib/app-door/payouts";
import type { AppHostingPayoutsStart } from "@/lib/app-door/types";
import { PayoutSetupError } from "@/lib/payments/hosts";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";

/**
 * Starts the payout setup at Stripe, or goes on with it, from the phone app
 * (plans/45-phone-apps/14b-outside-pages.md, decision 1): the website's button, on the same
 * functions.
 *
 *   POST /api/app/hosting/payouts/start
 *
 * For an account that is not paused. Answers with Stripe's own page, which the app opens in the
 * phone's browser sheet; a link works once and runs out, so each press asks for a fresh one. When
 * the person is done, Stripe sends them to one fixed page of Connect's that anyone may open; where
 * the account stands is only ever read by GET /api/app/hosting/payouts.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  try {
    return answer({ url: await startPayoutsFor({ id: me.id, email: me.email, name: me.name }) } satisfies AppHostingPayoutsStart);
  } catch (error) {
    // A reason the host can read (no profile yet, or an account in another country than their profile's).
    if (error instanceof PayoutSetupError) return refuse("not_valid", error.message);
    console.error("[payments] could not start payout setup for the app", error instanceof Error ? error.name : "error");
    return refuse("not_valid", PAYOUT_WORDS.notStartedNow);
  }
}
