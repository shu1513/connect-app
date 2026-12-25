/**
 * The sentences of one call's page before the call (who and when, the customer's confirm-and-pay
 * step, cancelling), kept in one place so that the website's page and the phone app say the same
 * (plans/45-phone-apps/08-the-calls-page.md).
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 */
import type { Part } from "@/lib/booking/book-words";
import { END_NOW_RULE } from "@/lib/booking/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { cardSaid, SMALL_WORDS } from "@/lib/home/small-words";

/** The host's cancelling rule for this call, as the customer reads it before paying. */
export function cancelRuleSentence(freeCancelMinutes: number, bookedPrice: string): string {
  if (freeCancelMinutes === 0) return "You can cancel for free at any time before the call starts.";
  const hours = freeCancelMinutes / 60;
  const when = hours === 1 ? "1 hour" : `${hours} hours`;
  return `You can cancel for free until ${when} before the call starts. After that, cancelling costs the full ${bookedPrice}, unless the host chooses to refund you.`;
}

/** What follows the booked times in the line under the title: how the call is paid for. */
export function paidHowWords(input: { kind: string | null; role: "host" | "customer"; pricePer15: string | null; upTo: string | null; /** A call now that is paid for after the call: its price by the minute, "$1.33". */ perMinute?: string | null; /** A call with member time and the rest by card (plans/169): the member's minutes. */ memberMinutes?: number | null }): string {
  if (input.kind === null) return "Free call";
  if (input.memberMinutes) return `${input.memberMinutes} min member time + up to ${input.upTo}`;
  // No "up to": such a call has no length (plans/85-call-now-pay-after.md, decisions 1 and 2).
  if (input.perMinute) return `${input.pricePer15} per 15 minutes (${input.perMinute} a minute), for the time you are both in the call`;
  return input.kind === "member_call" ? `paid from ${input.role === "customer" ? "your" : "the customer's"} membership, up to ${input.upTo}` : `up to ${input.upTo}`;
}

/** The points of the confirm-and-pay step: what it costs, that it is only held, what is paid for, and the cancelling rule. */
export function payPoints(input: {
  pricePer15: string;
  bookedPrice: string;
  cancelRule: string;
  /** This booking was made under words that say what "End call now" costs (plans/51). */
  wholeBookingSaid?: boolean;
  /** The card entered at this step is kept until the call is over (plans/64-a-card-typed-in-again-is-kept.md). */
  cardKept?: boolean;
  /** Until when the card can be confirmed, for a booked call (plans/101-booking-on-short-notice.md, rule 3): said first. */
  payBy?: Date | null;
  /** A call with member time and the rest by card (plans/169): the member's minutes. */
  memberMinutes?: number | null;
}): Part[][] {
  const { bookedPrice } = input;
  return [
    ...(input.payBy ? [["Confirm your card by ", { time: input.payBy.toISOString() }, ". After that this call is cancelled at no cost to you."] as Part[]] : []),
    [`This call costs ${input.pricePer15} per 15 minutes, up to `, { bold: bookedPrice }, input.memberMinutes ? ` by card. ${input.memberMinutes} minutes of it are from your member time.` : " in total."],
    [`${bookedPrice} is held on your card now. Nothing is charged until after the call, and you are never charged more than that.`],
    ["You pay for the time the host is in the call during the booked time. ", { bold: "That includes time the host spends waiting if you are late or do not join." }],
    ["If the host is late, leaves early or does not show up, you do not pay for that time."],
    ...(input.wholeBookingSaid ? [[END_NOW_RULE] as Part[]] : []),
    [input.cancelRule],
    ...(input.memberMinutes ? [[`A late cancellation also uses your ${input.memberMinutes} minutes of member time.`] as Part[]] : []),
    ...(input.cardKept ? [[CARD_KEPT_RULE] as Part[]] : []),
  ];
}

/**
 * The step at which a customer pays what he owes for a call now that was paid for afterwards and whose card payment
 * did not go through (plans/85-call-now-pay-after.md, decision 8). `amount`: what he owes, "$16.00".
 */
export function owedPoints(input: { amount: string; pricePer15: string; hostName: string }): Part[][] {
  return [
    ["Your card payment for this call did not go through. You owe ", { bold: input.amount }, `: the time you and ${input.hostName} were both in the part of the call that is not paid, at ${input.pricePer15} per 15 minutes.`],
    ["Until it is paid you cannot ask for or book a new call. Calls you have already booked stay as they are."],
    ["You can pay with the same card again, or with another one. As soon as the payment has gone through, you can ask for and book calls again."],
  ];
}

/**
 * Said at the confirm-and-pay step, where the customer types a card by hand: what the box they ticked when they
 * asked for the call says of the card saved there, said again of the card entered here.
 */
export const CARD_KEPT_RULE = "The card you enter here is kept for this call only: if you ask for more time during the call, the price of that time is held on it. The card is removed once the call is over.";

/** The names of the card brands as Stripe gives them, as a person knows them. Any other brand is simply a "Card". */
const CARD_BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" };

/**
 * "Visa ending 4242": all that is ever shown of a saved card (plans/65-approve-with-the-saved-card.md). In the
 * reader's language (`words` is the area "small" as said to them); the brand's own name stays as it is.
 */
export function cardName(words: typeof SMALL_WORDS, brand: string, last4: string, language: Language): string {
  return cardSaid(words, CARD_BRANDS[brand], last4, language);
}

/**
 * The step in place of the card form, when the booking's saved card only waits for the cardholder's approval at
 * the bank (plans/65-approve-with-the-saved-card.md): which card, the one button, the way to the card form, and
 * what is said when the approval does not go through. One copy for the website and the phone app.
 */
export function approveWords(card: { brand: string; last4: string }): { words: string; button: string; otherCard: string; notApproved: string; givenUp: string } {
  return {
    // plans/171, part 2: this screen is moved by a later piece.
    words: CALL_WORDS.approveWhat(cardName(SMALL_WORDS, card.brand, card.last4, ENGLISH)),
    button: CALL_WORDS.approveButton,
    otherCard: CALL_WORDS.approveOtherCard,
    notApproved: CALL_WORDS.approveNotApproved,
    givenUp: CALL_WORDS.approveGivenUp,
  };
}

/** What cancelling right now would mean, said above the button. */
export function cancelWords(input: { member: boolean; outcome: "free" | "late_charge"; bookedPrice: string | null; frozen?: boolean; /** A call with member time and the rest by card (plans/169, rule 8): the member's minutes. */ memberMinutes?: number | null }): string {
  // Both parts follow the one rule: in time both come back, late both are used.
  if (!input.member && input.memberMinutes) {
    return input.outcome === "free"
      ? "Cancelling now is free. Nothing is charged, and the member time booked for this call is given back."
      : `Cancelling now is past the free period: the full ${input.bookedPrice} is charged, and the ${input.memberMinutes} minutes of member time booked for this call are used. The host may choose to refund you.`;
  }
  if (input.member) {
    // A month whose payment is disputed at the bank is frozen: nothing of it moves, whoever cancels and whenever.
    // What becomes of the time once the month is no longer frozen is said too, with the amount: that is what is agreed to.
    if (input.frozen) {
      return input.outcome === "free"
        ? `Cancelling now is free. ${MEMBER_TIME_KEPT} If the month is freed again, the time booked for this call is given back.`
        : `Cancelling now is past the free period. ${MEMBER_TIME_KEPT} If the month is freed again, all the membership time booked for this call (${input.bookedPrice}) is used. The host may choose to give time back.`;
    }
    return input.outcome === "free"
      ? "Cancelling now is free. The membership time booked for this call is given back."
      : `Cancelling now is past the free period: all the membership time booked for this call (${input.bookedPrice}) is used. The host may choose to give time back.`;
  }
  return input.outcome === "free" ? "Cancelling now is free. Nothing is charged." : `Cancelling now is past the free period: the full ${input.bookedPrice} is charged. The host may choose to refund you.`;
}

/**
 * "Wednesday, January 14": a day in one person's own time zone, for a sentence that is sent as plain words. English
 * is the American way, as before; another language writes the day its own way (plans/171, part 2, rule 7).
 */
export function dayWords(moment: Date, timeZone: string, language: Language): string {
  return new Intl.DateTimeFormat(language === ENGLISH ? "en-US" : language, { timeZone, weekday: "long", month: "long", day: "numeric" }).format(moment);
}

/**
 * For the HOST of a member's call, before she cancels it: what that means for her pay
 * (plans/130-host-warned-before-cancelling-a-members-call.md). The time is the member's again, and whatever of it he
 * has left at the month's end can go back to his card instead of to her. "Up to" and "has time left", because his
 * other time is used first (the rulebook's step 1): he can book again and still have this amount left over. "Can",
 * because time he booked with this money and then cancelled himself in time is his again as plain time.
 * `monthEnds` is null when he can no longer book from that month: the money then goes to his card at once.
 */
export function hostCancelMemberWords(input: { name: string | null; amount: string; monthEnds: string | null }): string {
  const who = input.name ?? "the member";
  if (input.monthEnds === null) return `${input.amount} goes back to ${who}'s card, and you are not paid for it.`;
  return `${input.name ?? "The member"} gets this time back. If ${who} has time left when the month ends on ${input.monthEnds}, up to ${input.amount} can go back to ${who}'s card, and you are not paid for that part.`;
}

/** What is said after a call was cancelled. */
export function cancelledWords(input: { member: boolean; outcome: "free" | "late_charge"; memberMoney?: "free" | "card" | "used" | "kept" | null; holdLetGo?: boolean }): string {
  const cancelled = input.outcome === "late_charge" ? "The call was cancelled after the free period" : "The call was cancelled";
  if (input.member) {
    // What really became of the membership time, as the step that cancelled the call settled it.
    if (input.memberMoney === "kept") return `${cancelled}. ${MEMBER_TIME_KEPT}`;
    if (input.memberMoney === "used") return `${cancelled}, so all the membership time booked for it is used.`;
    if (input.memberMoney === "free") return `${cancelled}. The time booked for it is back in the membership.`;
    if (input.memberMoney === "card") return `${cancelled}. What was set aside for it from the membership will be paid back to the card.`;
    return `${cancelled}.`;
  }
  if (input.outcome === "late_charge") return `${cancelled}, so the booked price is charged.`;
  // A hold on the card is let go right away, but the bank decides when that shows: it is not said to be gone already.
  return input.holdLetGo ? `${cancelled}. Nothing is charged, and the hold on the card is being let go.` : `${cancelled}. Nothing is charged.`;
}

/** Said of a member's call whose month is frozen. */
const MEMBER_TIME_KEPT = "This month's membership payment is frozen because of a dispute at the bank, so the time set aside for this call stays where it is while that lasts.";

export const CALL_WORDS = {
  title: (otherName: string) => `Call with ${otherName}`,
  role: (role: "host" | "customer") => `(you are the ${role})`,
  cancelled: "This call was cancelled.",
  ended: "This call has ended.",
  details: "See the details",
  /** The customer, more than 2 days before the start. The moment stands between the two. */
  // Nothing is paid before a call: its price is held on the card and charged after it. So the words of the step
  // before a call speak of confirming the card and of a hold, never of paying.
  tooEarlyBefore: "You can confirm your card for this call from ",
  tooEarlyAfter: ".",
  tooEarlySmall: "That is 2 days before it starts.",
  hostWaits: (customerName: string) => `Waiting for ${customerName} to confirm their card.`,
  hostWaitsSmall: (bookedPrice: string) => `The call can only start once ${bookedPrice} is held on their card.`,
  updatesByItself: " This page updates by itself.",
  /** For the customer, once the hold is in place and until the booked start (plans/63-three-small-decisions.md). */
  held: (bookedPrice: string) => `${bookedPrice} is held on your card. You are charged after the call.`,
  blocked: "This call cannot go ahead because its payment is no longer in place.",
  /** For the phone app, in place of the step to pay or the way into the room, when the call's two people may no longer act (an account closed or paused, or a block between them). It says no more than that. */
  cannotGoAhead: "This call can no longer go ahead.",
  /** A call now that is paid for afterwards, in place of "Booked: … to …": it has no booked end. The moment stands after it. */
  callNowAt: "Call now: ",
  /** The same, as a label over the moment (the phone app's call page). */
  callNowLabel: "Call now",
  /** The customer's step to pay what he owes for such a call (decision 8), and what both read about it. */
  owedTitle: (amount: string) => `You owe ${amount} for this call`,
  owedButton: (amount: string) => `Pay ${amount}`,
  owedBusy: "Paying…",
  owedNotPaid: "Your card could not be charged. Please try another card.",
  /** He closed the card form of what he owes. (Not "nothing is held": an earlier part of the call may well be.) */
  owedGivenUp: "You closed the card form before the payment was made. The amount is still owed.",
  owedNotConfirmed: "The payment could not be confirmed yet.",
  owedPaid: (amount: string) => `You have paid the ${amount} you owed for this call. Thank you.`,
  /** For the customer in the minutes after the call, while what he owes is still being worked out from the call's record. */
  owedSoon: "Your card payment for this call did not go through. What you owe is worked out within a few minutes of the call's end; you can then pay it on this page. Until it is paid you cannot ask for or book a new call.",
  owedForHost: (amount: string, customerName: string) => `${customerName}'s payment of ${amount} for this call did not go through. They cannot ask for or book a new call until they pay, and you are paid for it when they do. ${APP_NAME} does not pay it in their place.`,
  payTitle: "Confirm your card",
  /**
   * For the customer, once the time to confirm the card is over and before the helper has cancelled the call. It
   * does not say "is cancelled" outright: a card confirmed in the last seconds may not be written down yet.
   */
  payOver: "The time to confirm your card for this call has passed. If your card was not confirmed in time, the call is cancelled at no cost to you.",
  payButton: (bookedPrice: string) => `Hold ${bookedPrice} and confirm the call`,
  payBusy: "Placing the hold…",
  payNotHeld: "Your card could not be held. Please try another card.",
  payNotConfirmed: "The hold could not be confirmed yet.",
  /** For the phone app, whose card form is a sheet that can be closed. */
  payGivenUp: "You closed the card form before the hold was placed. Nothing is held.",
  payCheckAgain: "Check again",
  payNotStarted: "The card step could not be started. Please try again.",
  /** No card form yet: the booking's saved card is tried first (plans/64). The website asks again by itself; in the app the button is pressed again. */
  payCardTriedFirst: "Your saved card is being tried first. If it cannot be held, you can enter a card here in a moment.",
  /** In place of the card form, when the saved card only waits for the cardholder's approval at the bank (plans/65). */
  approveWhat: (card: string) => `Your bank wants you to approve this hold yourself. Your saved card: ${card}.`,
  approveButton: "Approve with your bank",
  approveOtherCard: "Use a different card",
  approveNotApproved: "Your bank did not approve the hold. Please try again, or use a different card.",
  /** For the phone app, where the bank's approval can be closed. */
  approveGivenUp: "You closed your bank's approval before the hold was placed. Nothing is held.",
  /** (These two are also said at the step where a customer pays what he owes after a call now: they name neither a hold nor a payment.) */
  payNotChecked: "Could not check your card. Please try again.",
  payOnlyCustomer: "Only the customer can pay for this call.",
  payFromMembership: "This call is paid from your membership. There is nothing to pay by card.",
  notFound: "Call not found.",
  cancelButton: "Cancel this call",
  /** The phone app asks once more before it cancels, with the outcome's own sentence. */
  cancelYes: "Cancel the call",
  cancelNo: "Keep it",
  /** The phone app's Calls place. */
  comingTitle: "Coming calls",
  noComing: "You have no call coming up.",
  pastTitle: "Past calls",
  noPast: "No past calls yet.",
  noMore: "No more calls.",
  statusCancelled: "Cancelled",
  /** One word for a call that is over, as the call's row and the calendar say it (plans/61-walk-findings.md). */
  statusEnded: "Finished",
  aboutTitle: (customerName: string) => `My notes with ${customerName}`,
  /**
   * "Add to calendar" on a booked call's page, and its three choices
   * (plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a). No sentence stands beside them.
   */
  addToCalendar: "Add to calendar",
  calendarGoogle: "Google Calendar",
  calendarOutlook: "Outlook",
  calendarFile: "Apple Calendar or another (file)",
  /** For the phone app, when the phone opened neither its browser sheet nor its browser. */
  calendarNotOpened: "The calendar could not be opened on this phone. Please try again.",
  /**
   * In place of the button, for a person with a connected calendar whose entry of this call was written there
   * (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md).
   */
  inGoogleCalendar: "In your Google Calendar.",
  inOutlookCalendar: "In your Outlook calendar.",
  inAppleCalendar: "In your Apple Calendar.",
  /** What cancelling means changed between the page being shown and the button being pressed. */
  cancelChanged: "Cancelling this call is no longer free: it would now be charged in full. Nothing was cancelled. Please read what cancelling means now.",
  /** The website's form was sent without saying what its page showed. */
  cancelAskAgain: "Please read what cancelling means, and press the button again.",
} as const;
