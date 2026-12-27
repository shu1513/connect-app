import { redirect } from "next/navigation";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { refreshPayoutsReady } from "@/lib/payments/hosts";
import { requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * Where Stripe sends a host back after its payout form. Arriving here proves
 * nothing, so we ask Stripe whether the account can now receive money.
 */
export default async function PayoutsReturnPage() {
  const user = await requireUser("/host/payouts-return");
  // The Hosting page shows the sentence as it arrives, so it is made here, in the reader's language (plans/171, piece 3h).
  const said = words(await viewerLanguage(), "payouts");
  // "Getting paid" comes back open and says itself how her account stands (ready, or not yet): only a check that
  // failed has a sentence of its own, which would otherwise stand there twice (plans/183).
  let notice = "";
  try {
    await refreshPayoutsReady(user.id);
  } catch (error) {
    console.error("[payments] could not check a payout account with Stripe", error);
    notice = said.notCheckedOnReturn;
  }
  redirect(hostPartAddress("paid", notice));
}
