import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { feeFollowsCard } from "@/lib/contributions/charge";
import { contributionSaid } from "@/lib/contributions/contribution-said";
import { canPay, contributionFor } from "@/lib/contributions/start";
import { tipFeeOnCard } from "@/lib/contributions/tip-card";
import { onCardWords } from "@/lib/contributions/tip-rules";
import type { NameIn } from "@/lib/home/person-words";
import { viewerLanguage } from "@/lib/language";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/** A confirmation token of Stripe's, as Stripe names one. */
const TOKEN = /^ctoken_[A-Za-z0-9]{1,200}$/;

/**
 * What the card step of a tip says once the card is known, before the last press (plans/182-a-hosts-own-currency.md,
 * decision 12): what the host receives with this very card, and that the rest is the payment processing fee.
 *
 * The card form sends the token Stripe made of the card that was typed; the fee for that card is worked out in
 * src/lib/contributions/tip-card.ts. Nothing is written and nothing is held here.
 *
 * For the contributor of that tip only, and only while its payment can still be paid: not after the card step's
 * time has run out, so that a tab left open does not lead to a hold that would only be let go again.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/contributions/[id]/card-fee">) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });

  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { payment?: unknown; token?: unknown } | null;
  const found = await contributionFor(user.id, id);
  const payment = found?.payments.find((one) => one.id === (typeof body?.payment === "string" ? body.payment.toLowerCase() : ""));
  const token = typeof body?.token === "string" && TOKEN.test(body.token) ? body.token : null;
  // Someone else's payment, one of another contribution and one that does not exist all look the same.
  if (!found || !payment || !token || found.contribution.kind !== "tip" || !canPay(payment, new Date()) || !feeFollowsCard(payment)) return Response.json({ error: "Tip not found." }, { status: 404 });

  try {
    const { feeCents } = await tipFeeOnCard(payment, token);
    // Asked again now that Stripe has answered: the card step's time may have run out meanwhile, and a fee line
    // would lead straight to a hold that is only let go again.
    const again = (await contributionFor(user.id, id))?.payments.find((one) => one.id === payment.id);
    if (!canPay(again, new Date())) return Response.json({ error: "Tip not found." }, { status: 404 });
    const language = await viewerLanguage();
    const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, found.contribution.hostId));
    const hostName: NameIn = profile?.displayName ?? ((inside) => contributionSaid(inside).shared.theHost);
    return Response.json({ line: onCardWords({ paidCents: payment.amountCents, feeCents, currency: payment.currency, hostName }, { terms: words(language, "tip-terms"), language }) });
  } catch (error) {
    console.error("[tips] could not read the card of a tip", error);
    return Response.json({ error: "Could not read the card. Please try again." }, { status: 502 });
  }
}
