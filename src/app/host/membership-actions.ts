"use server";

import { hourBox } from "@/lib/home/hourly-price";
import { redirect } from "next/navigation";
import { endMember, offerLess, offerMore, pauseMember, saveMembership, takeBackMore, takeBackOffer, undoPause } from "@/lib/membership/host-steps";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { hostRefusalSaid } from "@/lib/membership/host-said";
import { MembershipError } from "@/lib/membership/rules";
import { gatherOfferChange } from "@/lib/membership/host-page";
import { touchesNobody } from "@/lib/membership/touches-nobody";
import { WHOLE_CENTS } from "@/lib/home/membership-total";
import { membershipRow, membershipTyped } from "@/lib/membership/row-address";
import { withNotice } from "@/lib/notice";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { personPage } from "@/lib/home/we-talked";
import { requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * What the host's "Membership" part does. Every action asks the library, which checks again who
 * is asking and whether it may be done: a form is never trusted because the page that drew it was
 * allowed. The library takes the host's own id from the login, never from the form.
 *
 * Each action asks who is signed in, calls its step (src/lib/membership/host-steps.ts, which the
 * phone app's addresses are to call too), and sends the browser on with the step's sentence.
 *
 * That sentence is said in the reader's language (plans/171, part 4, piece 4d): the step is handed the language
 * and says what it did, and a refusal is said here, from the sentence it carries, with a length of time in it
 * written the reader's way (`hostRefusalSaid`).
 */

/** Back to the "Membership" part of Hosting, with a sentence to show there. (The notice is signed for the page; the part is only where the browser scrolls to.) */
const toPart = (text: string): string => hostPartAddress("membership", text);

/**
 * Where a press on a member's row sends the browser: back to the "Membership" part of Hosting, or, for a row drawn
 * on the page about one person (plans/138-manage-membership-on-the-people-list.md, rule 4; a page of their own since
 * plans/164-we-talked.md), to that page. The form only says beside whom it stood; the page decides again whether
 * that is someone she may open. The sentence is signed for that one page: a link cannot move it to another person's.
 */
function backTo(formData: FormData, text: string): string {
  const person = String(formData.get("person") ?? "");
  return /^[A-Za-z0-9_-]{1,64}$/.test(person) ? withNotice(personPage(person), text) : toPart(text);
}

function problem(error: unknown, language: Language): string {
  if (error instanceof MembershipError) return hostRefusalSaid(error, language);
  console.error("[membership] a host's action failed", error);
  return words(language, "call").wentWrong;
}

/**
 * The row's button, "Create membership", "Offer membership" or "Save" (the founder, 30 December 2026: no second page). A change that
 * touches nobody is saved at once: a first offer charges nobody and tells nobody. One that touches somebody (an
 * open invitation taken back, a member's price that goes down for good, someone half-way through joining) is shown
 * in the row first, with "Save this change". Which of the two it is, is decided here, from the same reading that
 * saving uses, never by the page. Whatever cannot be saved is said in the row, with what she typed still in it.
 */
export async function proposeMembershipAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  // A tab left open while someone else signed in in this browser saves nothing to that other account (as Save on the calendar of hours).
  if (formData.get("owner") !== user.id) redirect("/host");
  const typed = membershipTyped(formData.get("price"), formData.get("minutes"));
  const page = await gatherOfferChange(user.id, { on: true, price: typed.price, minutes: typed.minutes });
  let to: string;
  // (A price that is not in whole cents is taken as another one: she is shown what would be saved first.)
  if (page.kind !== "ok" || !touchesNobody(page) || !WHOLE_CENTS.test(typed.price)) {
    to = membershipRow(typed, "ask-on");
  } else {
    try {
      to = toPart(await saveMembership({ hostId: user.id, offer: { on: true, pricePer15Cents: page.save.priceCents, includedMinutes: page.save.minutes }, mark: page.save.mark, language }));
    } catch (error) {
      to = membershipRow(typed, null, problem(error, language));
    }
  }
  redirect(to);
}

/** "Add hours just for members": the row again, with the box of her calendar open and what she typed still in its fields. Nothing is saved. */
export async function openMemberHoursAction(formData: FormData) {
  await requireActiveUser();
  redirect(membershipRow(membershipTyped(formData.get("price"), formData.get("minutes")), "hours"));
}

/**
 * "Save this change": the proposed values and the short mark of what the page showed. If anything
 * about the membership or the members changed meanwhile, nothing is saved and the page is shown
 * again with the state as it is now.
 */
export async function saveMembershipAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  const input = { on: formData.get("on") === "1", pricePer15Cents: Number(formData.get("priceCents")), includedMinutes: Number(formData.get("minutes")) };
  let to: string;
  try {
    to = toPart(await saveMembership({ hostId: user.id, offer: input, mark: String(formData.get("mark") ?? ""), language }));
  } catch (error) {
    // Shown again, with the numbers as they are now.
    to = membershipRow({ price: hourBox(input.pricePer15Cents), minutes: String(input.includedMinutes) }, input.on ? "ask-on" : "ask-off", problem(error, language));
  }
  redirect(to);
}

/** "Pause after this month" for one member (at once, if they have no month that has started). */
export async function pauseMemberAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    // (Once the pause is saved the step only ever answers with how it came out: a failed look afterwards is never "nothing was changed".)
    notice = await pauseMember({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

/** The host undoes her own pause. It needs room; it never undoes a member's own cancelling or a "No thanks". */
export async function undoPauseAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await undoPause({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

/** "End membership": at once and for good. The "yes" to its question is checked in the step too, not only in the browser. With it go the few words she wrote for the member, if any (plans/196). */
export async function endMemberAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await endMember({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, sure: formData.get("sure") === "1", message: formData.get("message"), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

/** The host takes an unanswered offer of less time back: keeping the member at their time (which needs room), or pausing them after this month. */
export async function takeBackOfferAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await takeBackOffer({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, offerId: String(formData.get("offerId") ?? ""), keep: formData.get("keep") === "1", now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

/** "Offer more time" to one member (plans/133): the time comes from the list the row showed, and the library checks it again. */
export async function offerLessAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await offerLess({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, minutes: Number(formData.get("minutes")), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

export async function offerMoreAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await offerMore({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, minutes: Number(formData.get("minutes")), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}

/** "Take the offer back": her offer of more time, by the id the button was shown for. */
export async function takeBackMoreAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice: string;
  try {
    notice = await takeBackMore({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, offerId: String(formData.get("offerId") ?? ""), now: new Date(), language });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(backTo(formData, notice));
}
