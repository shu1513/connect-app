import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { PayoutSetupError, websitePayoutForm } from "@/lib/payments/hosts";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { returnPath } from "@/lib/safe-next";
import { leadsOnAfterCheck, refreshIdentity } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Where Stripe sends people back. Coming back proves nothing; we ask Stripe.
 *
 * What it found travels to the page "Verify who I am" in its address, already in the reader's language
 * (plans/171, piece 3g).
 *
 * A host who pressed the one button for her ID check and her payouts together is led on from here to Stripe's payout form, without a
 * page of ours in between (plans/176-two-steps-to-start.md, part 3). The address says so ("then=payouts") and
 * carries the number of the one check that button started, which nobody else knows. She is led on only when that
 * check is hers, is less than an hour old, and Stripe says of it "verified" or "processing"; and only while she
 * still needs a payout account. Any other arrival shows "Verify who I am" and starts nothing: a link made up by
 * someone else does nothing, and her own old link at most opens her own payout form again.
 */
export default async function IdentityReturnPage(props: PageProps<"/identity/return">) {
  const query = await props.searchParams;
  const next = returnPath(query.next);
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  const then = query.then === "payouts" && typeof query.check === "string" ? query.check : null;
  // Someone who arrives logged out (the check can be finished on another device) logs in and lands here again.
  const user = await requireUser(`/identity/return${carry}${then ? `${carry ? "&" : "?"}then=payouts&check=${encodeURIComponent(then)}` : ""}`);
  const language = await viewerLanguage();
  const said = words(language, "id-check");
  let notice: string;
  let pausedNow = false;
  let leadOn = false;
  try {
    const state = await refreshIdentity(user.id);
    // A result of "under 18" pauses the account, here or a moment ago by the helper. Read now, not from before the
    // look at Stripe: a paused person is shown the page that says why, whatever the notice below would be.
    const [row] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
    pausedNow = Boolean(row?.pausedAt);
    // Asked after Stripe's answer was written down. A check that did not go through leads nowhere: the page says why.
    leadOn = then !== null && !pausedNow && (await leadsOnAfterCheck(user.id, then, new Date())) && (await acceptNeedsOf(user.id)).payoutsOpen;
    notice = state.passed
      ? said.backPassed
      : state.checking
        ? said.backPending
        : // Refused for its ID (plans/86): the ID page says why, in its own box, so nothing is said twice here.
          state.refused
          ? ""
          : // Only for a check Stripe ran and that did not go through (plans/200, rule 1). Someone who opened Stripe's
            // page and came back without sending it in is told nothing; someone Stripe will not check because of
            // their age reads the page's own sentence.
            state.failedId
            ? said.backNotThrough
            : "";
  } catch (error) {
    // Never the error itself: nothing Stripe answered about a check may reach a log (plans/86).
    console.error(`[identity] could not read the result (${error instanceof Error ? error.name : "unknown error"})`);
    notice = said.backNotRead;
  }
  if (pausedNow) redirect("/paused");
  if (leadOn) {
    let form: string;
    try {
      form = await websitePayoutForm(user);
    } catch (error) {
      // Her Hosting page says how both stand, and has the button for what is left.
      if (!(error instanceof PayoutSetupError)) console.error("[payments] could not start payout setup after the identity check", error instanceof Error ? error.name : "error");
      redirect(withNotice("/host", error instanceof PayoutSetupError ? refusalSaid(error, language) : words(language, "payouts").notStartedNow));
    }
    redirect(form);
  }
  redirect(notice ? withNotice(`/identity${carry}`, notice) : `/identity${carry}`);
}
