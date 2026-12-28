/**
 * What a call earned its host, as the calendar on the home page says it
 * (plans/43-calendar-on-the-home-page.md, decision 8). Plain logic: the page works out the host's
 * share of each payment with the one rule for that (`currentSplit`), and hands the numbers in.
 *
 * It is her share of what was charged for the call, time added during it included, after
 * Connect's fee and after any refund that has gone through. It is not what she can collect: that
 * depends on what she has collected already, and the collection charge comes off there.
 */
// (From this folder alone: the phone app's bundler reads it. See mobile/metro.config.js.)
import { sumByMoney, type MoneySum } from "./money";

export type MoneyPart = {
  /** The payment's state: awaiting_payment, held, charged or closed_uncharged. */
  status: string;
  /** Waiting for the founder's decision. */
  needsReview: boolean;
  /** The host's share of this payment as it stands now; nothing for a payment that is not charged. */
  shareCents: number;
};

/**
 * Null while nothing of the call is charged: the page then keeps the words it has for that
 * ("$40.00 held", "Free") and never guesses a figure. `soFar` while another part of the call's
 * money is not settled yet.
 */
export function earnedFrom(parts: MoneyPart[]): { cents: number; soFar: boolean } | null {
  const charged = parts.filter((part) => part.status === "charged");
  if (charged.length === 0) return null;
  return { cents: charged.reduce((sum, part) => sum + part.shareCents, 0), soFar: unsettled(parts) };
}

/** Part of the call's money is not settled yet: held, not paid, or waiting for a decision. What it earned can still grow. */
export function unsettled(parts: MoneyPart[]): boolean {
  return parts.some((part) => part.status === "awaiting_payment" || part.status === "held" || part.needsReview);
}

/** One payment of a call she hosts, for what of it is still to come to her. */
export type ComingPart = {
  /** The payment's state: awaiting_payment, held, charged or closed_uncharged. */
  status: string;
  /** "card", or "member_call" for a call paid from a membership month. */
  kind: string;
  /** A payment of a call that is paid for after the call (plans/85): nothing of it is known before the call is over. */
  payAfter: boolean;
  /** The host's share of the amount booked, by the fee terms written on the payment: what a charge of the whole amount would bring her. */
  bookedShareCents: number;
  /** The time this payment pays for is part of the call as it stands. Not so for more time that was asked for during the call and is not accepted (yet): its payment is there before the answer. */
  inCall: boolean;
};

/**
 * What a call she hosts is still to bring her: "scheduled" in the line over the calendar
 * (plans/95-calendar-week-line.md). Her share of every card payment of the call that is held (time added during it
 * included, and one that waits for the founder's decision), and, while the call is not over, of the price of a
 * booked call whose card is not confirmed yet. It is the most the call can bring: a call she is in for only a
 * part of is charged less. Once a payment is charged, its money is "earned" (`earnedFrom`) and no longer here, so
 * no amount is ever counted twice or lost in between.
 *
 * Nothing for a call paid from a membership (its money is the month's), for a call that is paid for afterwards
 * until its money is held, for a finished call whose card was never confirmed (it is not charged), for more time
 * that was asked for and not accepted, and for what ended uncharged.
 */
export function scheduledFrom(parts: ComingPart[], finished: boolean): number {
  return parts.reduce((sum, part) => {
    if (part.kind !== "card" || !part.inCall) return sum;
    if (part.status === "held") return sum + part.bookedShareCents;
    if (part.status === "awaiting_payment" && !part.payAfter && !finished) return sum + part.bookedShareCents;
    return sum;
  }, 0);
}

/**
 * What a host earned from each person, put together from one row for each person and money
 * (plans/182-a-hosts-own-currency.md, rule 4; part 12): the amounts are added up in each money by itself, never
 * across two, so a person she earned from in two moneys has two sums. The time the two talked is one sum over all
 * of the person's rows, and a call is counted once however many of those rows name it (`callIds`: the calls the
 * two were in; one call can be paid in two moneys). People stay in the order they first come in.
 */
export function earnedByPerson(rows: ReadonlyArray<{ customerId: string; currency: string; cents: number; togetherSeconds: number; callIds: readonly string[] }>): Array<{ customerId: string; sums: MoneySum[]; togetherSeconds: number; calls: number }> {
  const ofPerson = new Map<string, Array<(typeof rows)[number]>>();
  for (const row of rows) ofPerson.set(row.customerId, [...(ofPerson.get(row.customerId) ?? []), row]);
  return [...ofPerson].map(([customerId, own]) => ({
    customerId,
    sums: sumByMoney(own),
    togetherSeconds: own.reduce((sum, row) => sum + row.togetherSeconds, 0),
    calls: new Set(own.flatMap((row) => row.callIds)).size,
  }));
}
