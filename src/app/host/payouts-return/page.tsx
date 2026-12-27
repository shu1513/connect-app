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
  let notice: string;
  try {
    notice = (await refreshPayoutsReady(user.id))
      ? said.readyOnReturn
      : said.notReady;
  } catch (error) {
    console.error("[payments] could not check a payout account with Stripe", error);
    notice = said.notCheckedOnReturn;
  }
  redirect(hostPartAddress("paid", notice));
}
