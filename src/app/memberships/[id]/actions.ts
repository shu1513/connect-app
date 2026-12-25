"use server";

import { redirect } from "next/navigation";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { membershipFor } from "@/lib/membership/access";
import { acceptMore, acceptOffer, cancelAtMonthEnd, cancelNowShown, cancelWithin14DaysShown, declineMore, declineOffer, keepMembership } from "@/lib/membership/member-steps";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * A member's buttons for their own membership: cancelling (the normal way, "Cancel now", and
 * "Cancel within 14 days"), "Keep my membership", and the answer to an offer of less time. Every action asks the library
 * (src/lib/membership/member-steps.ts, which the phone app's addresses call too), which checks
 * again that the person asking is this membership's member. Cancelling is never refused for a
 * paused account: someone must always be able to stop a payment.
 *
 * What an action answers is said in the reader's language (plans/171, part 4, piece 4b2): the step is handed the
 * language and says what it did, and a refusal is said here, from the sentence it carries.
 */

function problem(error: unknown, language: Language): string {
  if (error instanceof MembershipError) return refusalSaid(error, language);
  console.error("[membership] a member's action failed", error);
  return words(language, "call").wentWrong;
}

/** The membership the form is about, as this person's own; anyone else's and one that does not exist go to "My account". */
async function mine(formData: FormData): Promise<{ userId: string; membership: { id: string; currentMonthId: string | null }; page: string; /** The language the answer is said in. */ language: Language }> {
  const user = await requireUser();
  const found = await membershipFor(user.id, String(formData.get("membership") ?? ""));
  if (!found) redirect("/account");
  return { userId: user.id, membership: { id: found.membership.id, currentMonthId: found.membership.currentMonthId }, page: `/memberships/${found.membership.id}`, language: await viewerLanguage() };
}

/** "Cancel membership", the normal way: the renewal is stopped. (With a payment still open there is no month to run out: it is paused at once.) */
export async function cancelAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await cancelAtMonthEnd({ membership, memberId: userId, now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/** "Cancel now, nothing is charged": while the month's amount is only held, and for the month the page showed. */
export async function cancelNowAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await cancelNowShown({ membership, memberId: userId, shownMonthId: String(formData.get("month") ?? ""), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/**
 * "Cancel within 14 days": a new membership, in its first 14 days (plans/46-part-3-money-owed.md, decision 13). It
 * ends at once; what was not used goes back to the card.
 */
export async function cancelWithin14DaysAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    // For the month the page showed, like "Cancel now": a page left open across a renewal cancels nothing. The month
    // goes on as the form sent it (src/lib/membership/member-steps.ts, which the phone app's address calls too).
    notice = await cancelWithin14DaysShown({ membership, memberId: userId, shownMonthId: String(formData.get("month") ?? ""), language });
  } catch (error) {
    // Only a refusal in words means nothing changed. Anything else may have happened after the ending was saved.
    if (error instanceof MembershipError) notice = refusalSaid(error, language);
    else {
      console.error("[membership] a member's cancelling within 14 days failed", error);
      notice = words(language, "membership-web").fourteenNotKnown;
    }
  }
  redirect(withNotice(page, notice));
}

/** "Keep my membership": takes back the member's own cancelling (and the stop from the host's switch). It never takes back the host's pause, and its sentence never promises a renewal by itself. */
export async function keepAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    // With the amount of the next month that the button showed: never more than that is agreed to (plans/133). A form
    // without one is treated as a button from before that rule.
    const amount = formData.get("amount");
    notice = await keepMembership({ membership, memberId: userId, shownCents: amount === null ? undefined : Number(amount), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/** The member accepts the smaller time the host offered. The button carries the offer's own id, so an old button answers nothing. */
export async function acceptOfferAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await acceptOffer({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/** "No thanks": the member keeps the month they paid for and is paused when it ends. */
export async function declineOfferAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await declineOffer({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/** The member accepts the bigger time the host offered (plans/133). The button carries the offer's own id and the monthly amount it showed. */
export async function acceptMoreAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await acceptMore({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), shownCents: Number(formData.get("amount")), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}

/** "No thanks" to more time: nothing changes. */
export async function declineMoreAction(formData: FormData) {
  const { userId, membership, page, language } = await mine(formData);
  let notice: string;
  try {
    notice = await declineMore({ membership, memberId: userId, offerId: String(formData.get("offer") ?? ""), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(page, notice));
}
