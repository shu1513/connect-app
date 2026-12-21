/**
 * A host's page's own sentences that both the website's page and the phone app show
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md), kept in one place so the two say the same.
 */
import { lengthWords } from "@/lib/booking/rules";
// From the plain file, not from payments/access.ts, which opens the database as it loads (plans/71-link-preview.md).
import { moneyText } from "@/lib/format";
import { bookedTotalCents } from "@/lib/payments/pricing";

const CANCEL_RULE: Record<number, string> = {
  0: "Free to cancel any time before the call starts.",
  60: "Free to cancel until 1 hour before the call starts.",
  720: "Free to cancel until 12 hours before the call starts.",
  1440: "Free to cancel until 24 hours before the call starts.",
};

/** "$20.00 per 15 minutes", or that the call is free. */
export function priceWords(pricePer15Cents: number): string {
  return pricePer15Cents === 0 ? "Free private video call" : `${moneyText(pricePer15Cents)} per 15 minutes`;
}

/** What the call is, and until when it can be cancelled for free. */
export function callWords(freeCancelMinutes: number): string {
  return `A private one-on-one video call. ${CANCEL_RULE[freeCancelMinutes] ?? ""}`.trim();
}

/** One length in a list to choose from: "30 minutes, $40.00", or "30 minutes, free". (Since 14 December 2026 the lengths are where a host's page says her price: the price box left the page.) */
export function lengthChoice(minutes: number, pricePer15Cents: number): string {
  return `${lengthWords(minutes)}, ${lengthPrice(minutes, pricePer15Cents)}`;
}

/** The price of one length, as it stands on the right of its row on a host's page (plans/146-three-typed-call-lengths.md): "$40.00". ("free" only for a host page from before 19 November 2026, when a price of zero was still allowed.) */
export function lengthPrice(minutes: number, pricePer15Cents: number): string {
  return pricePer15Cents > 0 ? moneyText(bookedTotalCents(pricePer15Cents, minutes * 60)) : "free";
}

/** The button that led down to the calendar of open times (plans/75-easier-to-use.md, choice A). The website has no such button since 14 December 2026 (plans/120); an app built before still shows its own. */
export const SEE_TIMES = "See open times";

/** The button under the times of a chosen day, once a time is pressed: it goes on to the page where the call is asked for (the founder, 14 December 2026). */
export const RESERVE = "Reserve";

/** The heading over the calendar of her open times: "Book a one-on-one call with Maya" (the founder, 18 December 2026; before, "Maya's availability"). Under a member's own calendar, or under "Available now", it says what this second way is. */
export function askTitle(member: boolean, availableNow: boolean, displayName: string): string {
  return member ? "Or ask the ordinary way, at the regular price" : availableNow ? "Or ask for a call later" : `Book a one-on-one call with ${displayName}`;
}

/**
 * Under "is not taking calls at the moment", to a member of hers whose paid month is running
 * (plans/155-away-pause-invitation-and-note.md, rule 6a; the founder, 20 December 2026: "we should let the member
 * know that his unused minutes or money would be refunded at the end of the month"). He gets no email about her
 * pause, so this is where he reads it. The moment is the end of his month, written in the reader's own time. It
 * stands with the time and not with the card: the money is sent then, and his bank may take a few days.
 */
export function memberUnusedBack(endsAt: Date): Array<string | { time: string }> {
  return ["Membership time you have not used by ", { time: endsAt.toISOString() }, " goes back to your card."];
}

/** Why nothing can be asked for, when nothing can: the host takes no calls now, or cannot be paid yet. Null when she can be asked. */
export function notTakingWords(displayName: string, offer: { canTakePaid: boolean } | null, chosen: number | null): string | null {
  if (!offer || !chosen) return `${displayName} is not taking calls at the moment.`;
  return offer.canTakePaid ? null : `${displayName} is not taking calls yet.`;
}

export const ASK_WORDS = {
  /** Stood under the heading when she can be asked. Shown nowhere since 14 December 2026 (plans/120): that a host has to accept is said where the call is asked for. Kept for the check scripts that name the old page. */
  notReserved: (displayName: string) => `This sends a request. It does not reserve the time: others may ask for it too, and ${displayName} chooses.`,
  noTimes: "There are no open times for this length right now. Please look again later.",
} as const;

/** The lines about a membership that is not (or not yet) running. */
export function membershipStateWords(status: "joining" | "unpaid" | "paused"): string {
  return status === "joining"
    ? "You are at the card step: you are a member once your card is entered."
    : status === "unpaid"
      ? "Your monthly payment did not go through. Until it does you have no member time."
      : "Your membership is paused. It costs nothing and gives no member time.";
}

/**
 * The words of the way from a host's page to the viewer's own membership with her: what waits
 * there, by where the membership stands. "see": only that it can be looked at (the phone app,
 * where the apps' switch does not allow the step the other words name).
 */
export function membershipLinkWords(status: "joining" | "unpaid" | "paused" | "active" | "see"): string {
  return status === "joining"
    ? "Go to the card step"
    : status === "unpaid"
      ? "Pay now"
      : status === "paused"
        ? "See your membership, or resume it"
        : status === "active"
          ? "Your receipts, your next payment, and cancelling"
          : "See your membership";
}

// The heading of a host wherever a customer chooses or books (her name, and her first account below it) is plain
// words with nothing of the server in it: it lives in heading.ts, and is handed on here with the page's other words.
export { accountFirstHeading, connectAddress, headingInOneLine, hostHeading, typedHeading, type HostHeading } from "./heading";
