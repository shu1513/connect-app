import type { Payment } from "@/db/schema";
import type { Language } from "./languages";
import { moneyText } from "./money";
import { say } from "./say";

/**
 * The sentences of the money line of a call, each one whole (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2a). An amount is written "$50.00" in every language. Where a call has several things to say (what was
 * charged, what is still held, that it needs review), each is a sentence of its own and `list` puts them in a row.
 */
export const PAYMENT_LINE_WORDS = {
  free: "Free",
  /** A call now that is paid for after the call, whose card payment did not go through. */
  notPaid: "{amount} not paid: the card payment did not go through",
  paidAfter: "Paid for after the call",
  /** Nothing is paid before a call: its price is held on the card, and charged after it. So "not held yet", never "not paid yet". */
  notHeldYet: "{price}, not held yet",
  /** A call with member time and the rest by card: the member's part is set aside, the card's part is not held yet. */
  asideNotHeldYet: "{aside} of membership time set aside, {price} not held yet",
  paidFromMembership: "Paid from the membership: {amount}",
  charged: "Charged {amount}",
  /** On a member's call the card paid only for time added to it: the words say that it is the card they speak of. */
  chargedByCard: "Charged {amount} by card",
  refundedInFull: "Refunded in full",
  cardRefundedInFull: "Card charge refunded in full",
  notCharged: "Not charged",
  notChargedByCard: "Not charged by card",
  setAside: "{amount} of membership time set aside",
  held: "{amount} held",
  heldOnCard: "{amount} held on the card",
  /** Never the first in a row: it follows what is held. */
  needsReview: "needs review",
  nothingFromMembership: "Nothing used from the membership",
  /** Two things in a row: "Charged $40.00, $10.00 held". With more, `before` is the row so far. */
  list: "{before}, {next}",
} as const;

/**
 * What a list of calls says about a call's money, in the reader's language (`words` is the area "payment-line" as
 * said to them). Whether the call is free or still unpaid is read from its own payment; what is held and what was
 * charged are added up over every payment of the call, each on its own (the call's own payment can end uncharged
 * while added time was charged).
 *
 * When nothing of what the card was charged is left (plans/75-easier-to-use.md, choice L), the line does not say
 * "Charged $0.00": it says "Refunded in full" when the card was really charged something and all of it was given
 * back, and "Not charged" otherwise. That goes by every card payment of the call together: a call whose own
 * payment was given back while time added during it was charged still says what was charged.
 */
export function paymentLine(words: typeof PAYMENT_LINE_WORDS, all: Payment[], language: Language): string {
  const own = all.find((p) => p.extensionId === null);
  if (!own) return words.free;
  // Every payment of a call is in the call's own money (plans/182, part 6).
  const money = (cents: number) => moneyText(cents, own.currency);
  // A call now that is paid for after the call (plans/85-call-now-pay-after.md): nothing is asked for before it.
  // While none of its parts is held or charged, the line says that it is paid afterwards, or what is owed for it
  // when a card payment did not go through. Later, what is held and charged is added up as for every call.
  if (own.payAfter) {
    const owed = all.filter((p) => p.status === "awaiting_payment" && p.unpaidAt !== null);
    if (owed.length > 0) return say(words.notPaid, { amount: money(owed.reduce((sum, p) => sum + p.bookedCents, 0)) }, language);
    if (all.every((p) => p.status === "awaiting_payment")) return words.paidAfter;
    // Nothing is paid before a call: its price is held on the card, and charged after it. So "not held yet", never "not paid yet".
  } else if (own.status === "awaiting_payment") {
    // (A call with member time and the rest by card, plans/169: the member's part is set aside since the host's yes.)
    const aside = all.filter((p) => p.kind === "member_call" && p.status === "held");
    const price = money(own.bookedCents);
    return aside.length > 0 ? say(words.asideNotHeldYet, { aside: money(aside.reduce((sum, p) => sum + p.bookedCents, 0)), price }, language) : say(words.notHeldYet, { price }, language);
  }
  const charged = all.filter((p) => p.status === "charged");
  const held = all.filter((p) => p.status === "held");
  const parts: string[] = [];
  // A call booked with a membership is paid from the member's month: nothing is held or charged on a card for it.
  const fromMembership = own.kind === "member_call";
  // Each kind on its own: time added to a member's call can be paid by card, and that part is a card charge like any other.
  const paid = (some: Payment[]) => money(some.reduce((sum, p) => sum + (p.chargedCents ?? 0) - p.refundedCents, 0));
  const booked = (some: Payment[]) => money(some.reduce((sum, p) => sum + p.bookedCents, 0));
  const fromMonth = (p: Payment) => p.kind === "member_call";
  const byCard = (p: Payment) => p.kind !== "member_call";
  if (charged.some(fromMonth)) parts.push(say(words.paidFromMembership, { amount: paid(charged.filter(fromMonth)) }, language));
  if (charged.some(byCard)) {
    const cards = charged.filter(byCard);
    const left = cards.reduce((sum, p) => sum + (p.chargedCents ?? 0) - p.refundedCents, 0);
    const taken = cards.some((p) => (p.chargedCents ?? 0) > 0);
    // On a member's call the card paid only for time added to it: the words say that it is the card they speak of.
    if (left !== 0) parts.push(say(fromMembership ? words.chargedByCard : words.charged, { amount: paid(cards) }, language));
    else if (taken) parts.push(fromMembership ? words.cardRefundedInFull : words.refundedInFull);
    else parts.push(fromMembership ? words.notChargedByCard : words.notCharged);
  }
  if (held.some(fromMonth)) parts.push(say(words.setAside, { amount: booked(held.filter(fromMonth)) }, language));
  if (held.some(byCard)) parts.push(say(fromMembership ? words.heldOnCard : words.held, { amount: booked(held.filter(byCard)) }, language));
  if (held.some((p) => p.needsReview)) parts.push(words.needsReview);
  if (parts.length === 0) return fromMembership ? words.nothingFromMembership : words.notCharged;
  // One thing after the other, in the reader's own way of writing a row.
  return parts.reduce((before, next) => say(words.list, { before, next }, language));
}

/**
 * Tells a money line that says nothing but "Charged $50.00": the list of past calls leaves that one out (the
 * founder, 21 December 2026: a row says only what is not ordinary). Made from the sentence itself, as it is said to
 * the reader, so that it holds in every language; the amount is written "$50.00" in all of them ("A$50.00" for a
 * call in Australian dollars: plans/182, part 6).
 */
export function plainCharge(words: Pick<typeof PAYMENT_LINE_WORDS, "charged">): RegExp {
  const letters = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // (A sentence that waits for its translation on a test server stands between two marks: they are plain letters here.)
  // (In a sentence written from the right the amount stands between the two unseen signs that keep it together: `say`.)
  return new RegExp(`^${words.charged.split(/\{\s*amount\s*\}/).map(letters).join("\u2068?(?:[A-Z]{1,2})?\\$[\\d,.]+\u2069?")}$`);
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
