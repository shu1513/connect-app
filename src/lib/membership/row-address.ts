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

/** What a form sent, cut down to what a price and a time can be: nothing else is ever written into an address. */
export function membershipTyped(price: unknown, minutes: unknown): MembershipTyped {
  return { price: String(price ?? "").trim().replace(/[^0-9.,]/g, "").slice(0, 12), minutes: String(minutes ?? "").replace(/\D/g, "").slice(0, 5) };
}

/** `notice`: a sentence to show at the top of the open row (signed for the Hosting page, as every notice is). */
export function membershipRow(typed: MembershipTyped | null, step: MembershipRowStep | null = null, notice = ""): string {
  const asked = [`at=membership`, ...(typed ? [`memberPrice=${encodeURIComponent(typed.price)}`, `memberMinutes=${encodeURIComponent(typed.minutes)}`] : []), ...(step ? [`step=${step}`] : [])].join("&");
  return `${notice ? `${withNotice("/host", notice)}&` : "/host?"}${asked}#membership`;
}

/** The step a page address names, or null. */
export function membershipRowStep(value: unknown): MembershipRowStep | null {
  return value === "hours" || value === "ask-on" || value === "ask-off" ? value : null;
}
