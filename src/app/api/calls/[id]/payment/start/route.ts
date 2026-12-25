import { callSaid } from "@/lib/call-page/call-said";
import { viewerLanguage } from "@/lib/language";
import { startPaymentFor } from "@/lib/payments/steps";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * Starts the customer's confirm-and-pay step. Returns what the browser needs to show Stripe's card form, and,
 * when the saved card only needs its bank's approval, what it needs to offer that first (`approve`,
 * plans/65-approve-with-the-saved-card.md).
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/calls/[id]/payment/start">) {
  const user = await getUser();
  // What this address answers with is shown on the call's page: in the language of that page.
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  const { id } = await ctx.params;
  // The work is in one function, which the phone app's address calls too (src/lib/payments/steps.ts).
  const started = await startPaymentFor(user, id, new Date(), callSaid(language));
  if ("refused" in started) return Response.json({ error: started.refused.message, ...(started.refused.wait ? { wait: true } : {}) }, { status: started.refused.status });
  return Response.json(started);
}
