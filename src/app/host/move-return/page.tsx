import { redirect } from "next/navigation";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { profileCountry } from "@/lib/payments/hosts";
import { countrySaid } from "@/lib/profiles/country-said";
import { finishMove, lastSwitchOf } from "@/lib/profiles/move";
import { requireUser } from "@/lib/session";

/**
 * Where Stripe sends a host back after the form for the new payout account of her move
 * (plans/83-a-host-changes-her-country.md, part 2). Arriving here proves nothing, so Stripe is asked whether the
 * new account is ready; only then is she switched (profiles/move.ts).
 */
export default async function MoveReturnPage() {
  const user = await requireUser("/host/move-return");
  // The Hosting page shows the sentence as it arrives, so it is made here, in the reader's language (plans/171, piece 3h).
  const mine = await countrySaid();
  let notice: string | null;
  try {
    const outcome = await finishMove(user.id);
    const last = outcome === "switched" ? await lastSwitchOf(user.id) : null;
    // (No move under way: the helper switched her a moment ago, or she cancelled. The Hosting page says where she stands.)
    notice = outcome === "switched" ? mine.switched(last?.to ?? (await profileCountry(user.id)) ?? "", last?.across) : outcome === "waiting" ? mine.said.waiting : null;
  } catch (error) {
    console.error("[profiles] a move could not be checked with Stripe", error instanceof Error ? error.name : "error");
    notice = mine.said.notChecked;
  }
  redirect(notice ? hostPartAddress("profile", notice) : "/host");
}
