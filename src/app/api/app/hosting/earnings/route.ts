import { earningsFor } from "@/lib/app-door/earnings";
import { answer, appRequest } from "@/lib/app-door/gate";

/**
 * A host's earnings, for the phone app (plans/45-phone-apps/16-a-hosts-earnings.md): what the
 * website's earnings box shows her.
 *
 *   GET /api/app/hosting/earnings
 *
 * For whoever is signed in, a paused account too: pausing stops new requests and calls, it does
 * not hide money already earned. Whose earnings are read is decided by the sign-in alone. It only
 * reads; Stripe is asked whether the payout account is ready, and the answer is not written down.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await earningsFor(asked.person!, asked.language));
}
