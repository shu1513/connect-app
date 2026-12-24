import type { Payment } from "@/db/schema";
import { moneyText } from "./money";

/**
 * What a list of calls says about a call's money. Whether the call is free or still unpaid is read
 * from its own payment; what is held and what was charged are added up over every payment of the
 * call, each on its own (the call's own payment can end uncharged while added time was charged).
 *
 * When nothing of what the card was charged is left (plans/75-easier-to-use.md, choice L), the line does not say
 * "Charged $0.00": it says "Refunded in full" when the card was really charged something and all of it was given
 * back, and "Not charged" otherwise. That goes by every card payment of the call together: a call whose own
 * payment was given back while time added during it was charged still says what was charged.
 */
export function paymentLine(all: Payment[]): string {
  const own = all.find((p) => p.extensionId === null);
  if (!own) return "Free";
  // A call now that is paid for after the call (plans/85-call-now-pay-after.md): nothing is asked for before it.
  // While none of its parts is held or charged, the line says that it is paid afterwards, or what is owed for it
  // when a card payment did not go through. Later, what is held and charged is added up as for every call.
  if (own.payAfter) {
    const owed = all.filter((p) => p.status === "awaiting_payment" && p.unpaidAt !== null);
    if (owed.length > 0) return `${moneyText(owed.reduce((sum, p) => sum + p.bookedCents, 0))} not paid: the card payment did not go through`;
    if (all.every((p) => p.status === "awaiting_payment")) return "Paid for after the call";
    // Nothing is paid before a call: its price is held on the card, and charged after it. So "not held yet", never "not paid yet".
  } else if (own.status === "awaiting_payment") {
    // (A call with member time and the rest by card, plans/169: the member's part is set aside since the host's yes.)
    const aside = all.filter((p) => p.kind === "member_call" && p.status === "held");
    return `${aside.length > 0 ? `${moneyText(aside.reduce((sum, p) => sum + p.bookedCents, 0))} of membership time set aside, ` : ""}${moneyText(own.bookedCents)}${aside.length > 0 ? " not held yet" : ", not held yet"}`;
  }
  const charged = all.filter((p) => p.status === "charged");
  const held = all.filter((p) => p.status === "held");
  const parts: string[] = [];
  // A call booked with a membership is paid from the member's month: nothing is held or charged on a card for it.
  const fromMembership = own.kind === "member_call";
  // Each kind on its own: time added to a member's call can be paid by card, and that part is a card charge like any other.
  const paid = (some: Payment[]) => moneyText(some.reduce((sum, p) => sum + (p.chargedCents ?? 0) - p.refundedCents, 0));
  const booked = (some: Payment[]) => moneyText(some.reduce((sum, p) => sum + p.bookedCents, 0));
  const fromMonth = (p: Payment) => p.kind === "member_call";
  const byCard = (p: Payment) => p.kind !== "member_call";
  if (charged.some(fromMonth)) parts.push(`Paid from the membership: ${paid(charged.filter(fromMonth))}`);
  if (charged.some(byCard)) {
    const cards = charged.filter(byCard);
    const left = cards.reduce((sum, p) => sum + (p.chargedCents ?? 0) - p.refundedCents, 0);
    const taken = cards.some((p) => (p.chargedCents ?? 0) > 0);
    // On a member's call the card paid only for time added to it: the words say that it is the card they speak of.
    if (left !== 0) parts.push(`Charged ${paid(cards)}${fromMembership ? " by card" : ""}`);
    else if (taken) parts.push(fromMembership ? "Card charge refunded in full" : "Refunded in full");
    else parts.push(fromMembership ? "Not charged by card" : "Not charged");
  }
  if (held.some(fromMonth)) parts.push(`${booked(held.filter(fromMonth))} of membership time set aside`);
  if (held.some(byCard)) parts.push(`${booked(held.filter(byCard))} held${fromMembership ? " on the card" : ""}`);
  if (held.some((p) => p.needsReview)) parts.push("needs review");
  return parts.length > 0 ? parts.join(", ") : fromMembership ? "Nothing used from the membership" : "Not charged";
}

/** The price of the call is not held on the customer's card yet: its page asks for that before anyone can enter. */
export function notPaidYet(all: Payment[]): boolean {
  const own = all.find((p) => p.extensionId === null);
  // (Never a call that is paid for afterwards, plans/85: nothing is asked for before it, and nobody is kept out.)
  return own?.status === "awaiting_payment" && !own.payAfter;
}

/** Every payment of each of these calls: its own, and one for each time more time was added during it. */
export function paymentsByCall(payments: Payment[]): Map<string, Payment[]> {
  const byCall = new Map<string, Payment[]>();
  for (const payment of payments) {
    // Asked for by call, so each has one; a payment without a call (expired member time) is never listed.
    if (payment.callId) byCall.set(payment.callId, [...(byCall.get(payment.callId) ?? []), payment]);
  }
  return byCall;
}
