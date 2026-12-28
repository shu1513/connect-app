/**
 * The card step of a tip whose payment processing fee follows the card that pays it
 * (plans/182-a-hosts-own-currency.md, decision 12): what comes out of the tip for one card, before the last press.
 */
import type { ContributionPayment } from "@/db/schema";
import { hostWayFeeCents } from "@/lib/payments/pay-way";
import { stripe } from "@/lib/payments/stripe";

/**
 * The fee of this tip's payment with the card Stripe made `token` of (a confirmation token: the card as it was
 * typed, before anything is confirmed). Stripe is asked which country the card is from; the fee is then worked out
 * from the terms the payment was written with, by the one rule the money is split with when it is taken
 * (pay-way.ts, `feeTermsOnCard`), so what the card step says is what is written for the host. A card whose country
 * Stripe does not tell is counted there as it is here. Nothing is written and nothing is held.
 */
export async function tipFeeOnCard(payment: ContributionPayment, token: string): Promise<{ feeCents: number; cardCountry: string | null }> {
  const read = await stripe().confirmationTokens.retrieve(token);
  const cardCountry = read.payment_method_preview?.card?.country ?? null;
  return { feeCents: hostWayFeeCents({ ...payment, cardCountry }, payment.amountCents), cardCountry };
}
