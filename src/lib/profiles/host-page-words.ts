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
  return `A private one-to-one video call. ${CANCEL_RULE[freeCancelMinutes] ?? ""}`.trim();
}

/** One length in a list to choose from: "30 minutes, $40.00", or only the length when the call is free. */
export function lengthChoice(minutes: number, pricePer15Cents: number): string {
  return `${lengthWords(minutes)}${pricePer15Cents > 0 ? `, ${moneyText(bookedTotalCents(pricePer15Cents, minutes * 60))}` : ""}`;
}

/** The button in the price box that leads down to the calendar of open times (plans/75-easier-to-use.md, choice A). */
export const SEE_TIMES = "See open times";

/**
 * On the website, a host who offers this many lengths or fewer gets a button per length; with more it is a drop-down
 * (plans/75, choice C: a host may offer up to 72 lengths). The apps show a button for every length.
 */
export const LENGTH_BUTTONS_MOST = 6;

/** The heading over the ordinary way of asking for a call. */
export function askTitle(member: boolean, availableNow: boolean): string {
  return member ? "Or ask the ordinary way, at the regular price" : availableNow ? "Or ask for a call later" : "Ask for a call";
}

/** Why nothing can be asked for, when nothing can: the host takes no calls now, or cannot be paid yet. Null when she can be asked. */
export function notTakingWords(displayName: string, offer: { canTakePaid: boolean } | null, chosen: number | null): string | null {
  if (!offer || !chosen) return `${displayName} is not taking calls at the moment.`;
  return offer.canTakePaid ? null : `${displayName} is not taking calls yet.`;
}

export const ASK_WORDS = {
  /** Under the heading, when she can be asked. The host's name follows "and". */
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

// The heading of a host wherever a customer chooses or books (plans/62-stand-in-hosts.md, decision 28) is plain
// words with nothing of the server in it: it lives in heading.ts, and is handed on here with the page's other words.
export { connectAddress, headingInOneLine, hostHeading, type HostHeading } from "./heading";
