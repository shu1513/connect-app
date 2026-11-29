import { redirect } from "next/navigation";
import { withNotice } from "@/lib/notice";
import { refreshPayoutsReady } from "@/lib/payments/hosts";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { requireUser } from "@/lib/session";

/**
 * Where Stripe sends a host back after its payout form. Arriving here proves
 * nothing, so we ask Stripe whether the account can now receive money.
 */
export default async function PayoutsReturnPage() {
  const user = await requireUser("/host/payouts-return");
  let notice: string;
  try {
    notice = (await refreshPayoutsReady(user.id))
      ? PAYOUT_WORDS.readyOnReturn
      : PAYOUT_WORDS.notReady;
  } catch (error) {
    console.error("[payments] could not check a payout account with Stripe", error);
    notice = PAYOUT_WORDS.notCheckedOnReturn;
  }
  redirect(withNotice("/host", notice));
}
