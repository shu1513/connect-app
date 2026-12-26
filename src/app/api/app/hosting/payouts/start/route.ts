import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { startPayoutsAfterCheck, startPayoutsFor } from "@/lib/app-door/payouts";
import type { AppHostingPayoutsStart } from "@/lib/app-door/types";
import { PayoutSetupError } from "@/lib/payments/hosts";
import { words } from "@/words/areas";

/**
 * Starts the payout setup at Stripe, or goes on with it, from the phone app
 * (plans/45-phone-apps/14b-outside-pages.md, decision 1): the website's button, on the same
 * functions.
 *
 *   POST /api/app/hosting/payouts/start             her payout account
 *   POST /api/app/hosting/payouts/start { earlier }  one she had before she moved to another country
 *   POST /api/app/hosting/payouts/start { check }    right after the ID check that "Confirm my ID and set up payouts"
 *                                                    started (plans/176, part 3): `url` is null when that check
 *                                                    does not lead on, and the app shows the check's own screen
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
  // `{ earlier: id }`: Stripe's form for a payout account she had before she moved to another country (plans/83, part 2).
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    if (sent.check !== undefined) {
      const url = await startPayoutsAfterCheck({ id: me.id, email: me.email, name: me.name }, sent.check);
      return url === "paused" ? refuse("paused", undefined, undefined, asked.language) : answer({ url } satisfies AppHostingPayoutsStart);
    }
    return answer({ url: await startPayoutsFor({ id: me.id, email: me.email, name: me.name }, typeof sent.earlier === "string" ? sent.earlier : null) } satisfies AppHostingPayoutsStart);
  } catch (error) {
    // A reason the host can read (no profile yet, or an account in another country than their profile's).
    // Said in the asker's language (plans/171, piece 3h).
    if (error instanceof PayoutSetupError) return refuseWith("not_valid", error, asked.language);
    console.error("[payments] could not start payout setup for the app", error instanceof Error ? error.name : "error");
    return refuse("not_valid", words(asked.language, "payouts").notStartedNow, undefined, asked.language);
  }
}
