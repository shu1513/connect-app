"use server";

import { redirect } from "next/navigation";
import { endMember, offerLess, offerMore, pauseMember, saveMembership, takeBackMore, takeBackOffer, undoPause } from "@/lib/membership/host-steps";
import { HOST_WORDS } from "@/lib/membership/host-words";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { personPlace } from "@/lib/people/people-words";
import { requireActiveUser } from "@/lib/session";

/**
 * What the host's "Membership" part does. Every action asks the library, which checks again who
 * is asking and whether it may be done: a form is never trusted because the page that drew it was
 * allowed. The library takes the host's own id from the login, never from the form.
 *
 * Each action asks who is signed in, calls its step (src/lib/membership/host-steps.ts, which the
 * phone app's addresses are to call too), and sends the browser on with the step's sentence.
 */

/** Back to the "Membership" part of Hosting, with a sentence to show there. (The notice is signed for the page; the part is only where the browser scrolls to.) */
const toPart = (text: string): string => withNotice("/host", text) + "#membership";

/**
 * Where a press on a member's row sends the browser: back to the "Membership" part of Hosting, or, for a row drawn
 * on "People you have talked to" (plans/137-manage-membership-on-the-people-list.md, rule 4), to that person's box
 * there. The form only says beside whom it stood; the people list decides again whether that is someone on her list.
 * The sentence is signed for that one box (`personPlace`): a link cannot move it to another person's box, or to the top.
 */
function backTo(formData: FormData, text: string): string {
  const person = String(formData.get("person") ?? "");
  return /^[A-Za-z0-9_-]{1,64}$/.test(person) ? `${withNotice(`/contacts?at=${person}`, text, personPlace(person))}#person-${person}` : toPart(text);
}

function problem(error: unknown): string {
  if (error instanceof MembershipError) return error.message;
  console.error("[membership] a host's action failed", error);
  return HOST_WORDS.wrong;
}

/** Where the page that shows a change before it is saved lives, with the values it was asked about. */
function previewPath(input: { on: boolean; priceCents: number; minutes: number }): string {
  return `/host/membership?${input.on ? "on=1&" : ""}price=${(input.priceCents / 100).toFixed(2)}&minutes=${input.minutes}`;
}

/**
 * "Save this change": the proposed values and the short mark of what the page showed. If anything
 * about the membership or the members changed meanwhile, nothing is saved and the page is shown
 * again with the state as it is now.
 */
export async function saveMembershipAction(formData: FormData) {
  const user = await requireActiveUser();
  const input = { on: formData.get("on") === "1", pricePer15Cents: Number(formData.get("priceCents")), includedMinutes: Number(formData.get("minutes")) };
  let to: string;
  try {
    to = toPart(await saveMembership({ hostId: user.id, offer: input, mark: String(formData.get("mark") ?? "") }));
  } catch (error) {
    // Shown again, with the numbers as they are now.
    to = withNotice(previewPath({ on: input.on, priceCents: input.pricePer15Cents, minutes: input.includedMinutes }), problem(error));
  }
  redirect(to);
}

/** "Pause after this month" for one member (at once, if they have no month that has started). */
export async function pauseMemberAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    // (Once the pause is saved the step only ever answers with how it came out: a failed look afterwards is never "nothing was changed".)
    notice = await pauseMember({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

/** The host undoes her own pause. It needs room; it never undoes a member's own cancelling or a "No thanks". */
export async function undoPauseAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await undoPause({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

/** "End membership": at once and for good. The "yes" to its question is checked in the step too, not only in the browser. */
export async function endMemberAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await endMember({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, sure: formData.get("sure") === "1", now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

/** The host takes an unanswered offer of less time back: keeping the member at their time (which needs room), or pausing them after this month. */
export async function takeBackOfferAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await takeBackOffer({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, offerId: String(formData.get("offerId") ?? ""), keep: formData.get("keep") === "1", now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

/** "Offer more time" to one member (plans/133): the time comes from the list the row showed, and the library checks it again. */
export async function offerLessAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await offerLess({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, minutes: Number(formData.get("minutes")), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

export async function offerMoreAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await offerMore({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, minutes: Number(formData.get("minutes")), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}

/** "Take the offer back": her offer of more time, by the id the button was shown for. */
export async function takeBackMoreAction(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = await takeBackMore({ membershipId: String(formData.get("membershipId") ?? ""), hostId: user.id, offerId: String(formData.get("offerId") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  redirect(backTo(formData, notice));
}
