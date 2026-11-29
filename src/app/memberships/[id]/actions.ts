"use server";

import { redirect } from "next/navigation";
import { membershipFor } from "@/lib/membership/access";
import { cancelWithin14Days } from "@/lib/membership/fourteen-days";
import { acceptOffer, cancelAtMonthEnd, cancelNowShown, declineOffer, keepMembership } from "@/lib/membership/member-steps";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";

/**
 * A member's buttons for their own membership: cancelling (the normal way, and "Cancel now"),
 * "Keep my membership", and the answer to an offer of less time. Every action asks the library
 * (src/lib/membership/member-steps.ts, which the phone app's addresses call too), which checks
 * again that the person asking is this membership's member. Cancelling is never refused for a
 * paused account: someone must always be able to stop a payment.
 */

function problem(error: unknown): string {
  if (error instanceof MembershipError) return error.message;
  console.error("[membership] a member's action failed", error);
  return MEMBER_WORDS.wrongNothingChanged;
}

/** The membership the form is about, as this person's own; anyone else's and one that does not exist go to "Your account". */
async function mine(formData: FormData): Promise<{ userId: string; membership: { id: string; currentMonthId: string | null }; page: string }> {
  const user = await requireUser();
  const found = await membershipFor(user.id, String(formData.get("membership") ?? ""));
  if (!found) redirect("/account");
  return { userId: user.id, membership: { id: found.membership.id, currentMonthId: found.membership.currentMonthId }, page: `/memberships/${found.membership.id}` };
}

/** "Cancel membership", the normal way: the renewal is stopped. (With a payment still open there is no month to run out: it is paused at once.) */
export async function cancelAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  let notice: string;
  try {
    notice = await cancelAtMonthEnd({ membership, memberId: userId, now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(page, notice));
}

/** "Cancel now, nothing is charged": while the month's amount is only held, and for the month the page showed. */
export async function cancelNowAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  let notice: string;
  try {
    notice = await cancelNowShown({ membership, memberId: userId, shownMonthId: String(formData.get("month") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(page, notice));
}

/**
 * "Cancel within 14 days": a new membership, in its first 14 days (plans/46-part-3-money-owed.md, decision 13). It
 * ends at once; what was not used goes back to the card.
 */
export async function cancelWithin14DaysAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  const membershipId = membership.id;
  let notice: string;
  try {
    // For the month the page showed, like "Cancel now": a page left open across a renewal cancels nothing. The
    // library compares it with the membership locked, and says first if the membership has ended or is paused.
    const shown = String(formData.get("month") ?? "");
    await cancelWithin14Days({ membershipId, by: { as: "member", memberId: userId }, shownMonthId: /^[0-9a-f-]{36}$/i.test(shown) ? shown : undefined });
    notice = "Your membership is cancelled and has ended. You will not be charged for it again. What goes back to your card is on its way, and an email tells you each amount; an amount that was only held is let go.";
  } catch (error) {
    // Only a refusal in words means nothing changed. Anything else may have happened after the ending was saved.
    if (error instanceof MembershipError) notice = error.message;
    else {
      console.error("[membership] a member's cancelling within 14 days failed", error);
      notice = "We could not confirm what happened. Look at this page: if it says your membership has ended, it was cancelled and you do not need to press again.";
    }
  }
  redirect(withNotice(page, notice));
}

/** "Keep my membership": takes back the member's own cancelling (and the stop from the host's switch). It never takes back the host's pause, and its sentence never promises a renewal by itself. */
export async function keepAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  let notice: string;
  try {
    notice = await keepMembership({ membership, memberId: userId, now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(page, notice));
}

/** The member accepts the smaller time the host offered. The button carries the offer's own id, so an old button answers nothing. */
export async function acceptOfferAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  let notice: string;
  try {
    notice = await acceptOffer({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(page, notice));
}

/** "No thanks": the member keeps the month they paid for and is paused when it ends. */
export async function declineOfferAction(formData: FormData) {
  const { userId, membership, page } = await mine(formData);
  let notice: string;
  try {
    notice = await declineOffer({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(page, notice));
}
