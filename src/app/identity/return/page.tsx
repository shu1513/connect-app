import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { PayoutSetupError, websitePayoutForm } from "@/lib/payments/hosts";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { pathBeforeCheck } from "@/lib/safe-next";
import { leadsOnAfterCheck, refreshIdentity, type IdentityState } from "@/lib/safety/identity";
import { afterCheck, withConfirmedMark } from "@/lib/safety/identity-rules";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Where Stripe sends people back. Coming back proves nothing; we ask Stripe.
 *
 * Where the person goes from here (plans/200-confirm-id-where-you-book.md, rule 6; `afterCheck`): passed, back to
 * the page they came from, which says so in green (`ID_CHECK_WORDS.confirmed`); Stripe still looking, the waiting
 * screen; opened and not sent in, back to the page they came from, where the box stands as before; everything
 * else, the page "Verify who I am", which says what happened.
 *
 * A host who pressed the one button for her ID check and her payouts together is led on from here to Stripe's payout form, without a
 * page of ours in between (plans/176-two-steps-to-start.md, part 3). The address says so ("then=payouts") and
 * carries the number of the one check that button started, which nobody else knows. She is led on only when that
 * check is hers, is less than an hour old, and Stripe says of it "verified" or "processing"; and only while she
 * still needs a payout account. Any other arrival starts nothing: a link made up by
 * someone else does nothing, and her own old link at most opens her own payout form again.
 */
export default async function IdentityReturnPage(props: PageProps<"/identity/return">) {
  const query = await props.searchParams;
  const next = pathBeforeCheck(query.next);
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  const then = query.then === "payouts" && typeof query.check === "string" ? query.check : null;
  // Someone who arrives logged out (the check can be finished on another device) logs in and lands here again.
  const user = await requireUser(`/identity/return${carry}${then ? `${carry ? "&" : "?"}then=payouts&check=${encodeURIComponent(then)}` : ""}`);
  const language = await viewerLanguage();
  const said = words(language, "id-check");
  let state: IdentityState | null = null;
  let pausedNow = false;
  let leadOn = false;
  try {
    state = await refreshIdentity(user.id);
    // A result of "under 18" pauses the account, here or a moment ago by the helper. Read now, not from before the
    // look at Stripe: a paused person is shown the page that says why, wherever they would go otherwise.
    const [row] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
    pausedNow = Boolean(row?.pausedAt);
    // Asked after Stripe's answer was written down. A check that did not go through leads nowhere: the page says why.
    leadOn = then !== null && !pausedNow && (await leadsOnAfterCheck(user.id, then, new Date())) && (await acceptNeedsOf(user.id)).payoutsOpen;
  } catch (error) {
    // Never the error itself: nothing Stripe answered about a check may reach a log (plans/86).
    console.error(`[identity] could not read the result (${error instanceof Error ? error.name : "unknown error"})`);
    state = null;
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
  if (state === null) redirect(withNotice(`/identity${carry}`, said.backNotRead));
  const to = afterCheck(state, next !== null);
  if (to === "back_confirmed") redirect(withConfirmedMark(next!));
  if (to === "wait") redirect(`/identity/wait${carry}`);
  if (to === "back") redirect(next!);
  // The page "Verify who I am" says the rest by itself, to the person it is true of: that they have passed, why a
  // check did not go through, the tries left, an ID that is refused. (No message travels in the address for it: an
  // address that says someone has passed could be handed to someone else.)
  redirect(`/identity${carry}`);
}
