import { callSaid } from "@/lib/call-page/call-said";
import { viewerLanguage } from "@/lib/language";
import { syncPaymentFor } from "@/lib/payments/steps";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * Asks Stripe for the real state of this call's hold and records it.
 * The browser calls this after the card form finishes; what the browser
 * claims is never trusted.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/calls/[id]/payment/sync">) {
  const user = await getUser();
  // What this address answers with is shown on the call's page: in the language of that page.
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  const { id } = await ctx.params;
  // The work is in one function, which the phone app's address calls too (src/lib/payments/steps.ts).
  const checked = await syncPaymentFor(user.id, id, new Date(), callSaid(language));
  if ("refused" in checked) return Response.json({ error: checked.refused.message }, { status: checked.refused.status });
  return Response.json(checked);
}
