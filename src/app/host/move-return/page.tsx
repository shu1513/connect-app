import { redirect } from "next/navigation";
import { withNotice } from "@/lib/notice";
import { profileCountry } from "@/lib/payments/hosts";
import { hostCountryName } from "@/lib/profiles/countries";
import { MOVE_WORDS, moveSwitched } from "@/lib/profiles/hosting-words";
import { finishMove, switchedWordsOf } from "@/lib/profiles/move";
import { requireUser } from "@/lib/session";

/**
 * Where Stripe sends a host back after the form for the new payout account of her move
 * (plans/83-a-host-changes-her-country.md, part 2). Arriving here proves nothing, so Stripe is asked whether the
 * new account is ready; only then is she switched (profiles/move.ts).
 */
export default async function MoveReturnPage() {
  const user = await requireUser("/host/move-return");
  let notice: string | null;
  try {
    const outcome = await finishMove(user.id);
    // (No move under way: the helper switched her a moment ago, or she cancelled. The Hosting page says where she stands.)
    notice = outcome === "switched" ? ((await switchedWordsOf(user.id)) ?? moveSwitched(hostCountryName((await profileCountry(user.id)) ?? ""))) : outcome === "waiting" ? MOVE_WORDS.waiting : null;
  } catch (error) {
    console.error("[profiles] a move could not be checked with Stripe", error instanceof Error ? error.name : "error");
    notice = MOVE_WORDS.notChecked;
  }
  redirect(notice ? withNotice("/host", notice) : "/host");
}
