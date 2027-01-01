import { withNotice } from "@/lib/notice";

/**
 * The address of the open "Membership" row of Hosting (the founder, 30 December 2026: everything about her
 * membership is done in the row itself, never on another page). What she typed travels in the address, so the row
 * is drawn again with her price and her time in its fields: nothing is kept anywhere else, and nothing is saved by
 * opening such an address.
 *
 * `step`: what the row shows beside its fields. "hours": the box with the calendar of her hours, where what she
 * paints is for members only. "ask-on" / "ask-off": what offering, changing or switching off would do, with "Save
 * this change", for a change that touches somebody.
 */
export type MembershipRowStep = "hours" | "ask-on" | "ask-off";

/** What she typed, as the address carries it. */
export type MembershipTyped = { price: string; minutes: string };

/**
 * What a form sent, when it is what a price and a time can be: nothing else is ever written into an address. A
 * price that is not plain digits ("1e1", "-5") is no price at all, never another number made from its digits.
 */
export function membershipTyped(price: unknown, minutes: unknown): MembershipTyped {
  const typed = String(price ?? "").trim();
  const time = String(minutes ?? "").trim();
  return { price: /^\d{1,9}([.,]\d{1,4})?$/.test(typed) ? typed : "", minutes: /^\d{1,5}$/.test(time) ? time : "" };
}

/** `notice`: a sentence to show at the top of the open row (signed for the Hosting page, as every notice is). */
export function membershipRow(typed: MembershipTyped | null, step: MembershipRowStep | null = null, notice = ""): string {
  const asked = [`at=membership`, ...(typed ? [`memberPrice=${encodeURIComponent(typed.price)}`, `memberMinutes=${encodeURIComponent(typed.minutes)}`] : []), ...(step ? [`step=${step}`] : [])].join("&");
  return `${notice ? `${withNotice("/host", notice)}&` : "/host?"}${asked}#membership`;
}

/**
 * The address of the page after a call with the box of a first membership open (plans/199-first-membership-after-a-call.md):
 * "open", the form in place; "hours", her calendar over it too. What she typed travels in it, as in the row's.
 * `callId` is the caller's to have checked.
 */
export type AfterCallMemberStep = "open" | "hours";

export function afterCallMembership(callId: string, typed: MembershipTyped | null, step: AfterCallMemberStep): string {
  return firstMembershipAt(`/calls/${callId}/results`, typed, step);
}

/** The same on any page that has the box (the page after a call, the page about a person): `page` is its address, without a question mark. */
export function firstMembershipAt(page: string, typed: MembershipTyped | null, step: AfterCallMemberStep): string {
  return `${page}?member=${step}${typed ? `&memberPrice=${encodeURIComponent(typed.price)}&memberMinutes=${encodeURIComponent(typed.minutes)}` : ""}`;
}

/** The step such an address names, or null. */
export function afterCallMemberStep(value: unknown): AfterCallMemberStep | null {
  return value === "open" || value === "hours" ? value : null;
}

/** The step a page address names, or null. */
export function membershipRowStep(value: unknown): MembershipRowStep | null {
  return value === "hours" || value === "ask-on" || value === "ask-off" ? value : null;
}
