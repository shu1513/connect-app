/**
 * The rules for "available now" and instant calls that are plain logic: what
 * counts as the host being there, which call lengths fit, and the instant
 * deadlines. No database, no Stripe.
 */
import type { Interval } from "./slots";

const MINUTE = 60_000;

export const NOW = {
  /**
   * The host's page says "still here" this often; after `presenceSeconds` without it, the host is not available.
   * Closing the page says "gone" at once; this is only the fallback for a page that could not say so
   * (the browser crashed, the connection dropped).
   */
  heartbeatSeconds: 5,
  presenceSeconds: 15,
  /** The host has this long to answer an instant request. */
  answerMinutes: 2,
  /**
   * After accepting: the call starts this many seconds later. None, since plans/151-call-now-starts-at-accept.md:
   * a call now starts the moment she accepts, as a phone call does. (It was a minute while money was held at that
   * moment and the bank needed time to answer, plans/07; nothing is held then since plans/85.)
   */
  startAfterSeconds: 0,
  /** The customer's "accepted" alert is news for this long. (Until the call's start, it would be thrown away unsent: the call starts at "Accept".) */
  acceptedNoticeMinutes: 2,
  /** After a host declines an instant request, or does not answer it in time, that customer cannot ask them for an instant call for this long. */
  cooldownMinutes: 15,
  /**
   * After a call now she accepted is over, the place she is at makes her available again by itself (plans/151,
   * part 6). Only this soon after the call's end: a tab she comes back to an hour later does not switch her on.
   */
  againWithinMinutes: 5,
  /** Instant requests one host can have waiting at a time, and a customer may have outstanding (card step or waiting). */
  waitingPerHost: 5,
  outstandingPerCustomer: 1,
} as const;

/**
 * "Available now" has no end time (plans/84-available-now-slide.md): it is on until the host slides it off, her
 * page or app goes, she accepts a call, or a request runs out unanswered. The calendar's `availableUntil` still
 * says on (a date) or off (null), so every question "is she on?" reads as it always did; while she is on it holds
 * this date, far ahead. It is never shown to anyone and never counted with.
 */
export const NO_END = new Date("9999-12-31T00:00:00.000Z");

export type Availability = { availableUntil: Date | null; availableSeenAt: Date | null };

/** True while the host said they are available and their page has said "still here" recently. */
export function isAvailableNow(state: Availability, now: Date): boolean {
  if (!state.availableUntil || state.availableUntil <= now) return false;
  if (!state.availableSeenAt || now.getTime() - state.availableSeenAt.getTime() > NOW.presenceSeconds * 1000) return false;
  return true;
}

/**
 * The place that switches "available now" on, as it is written on the host's row: one browser tab ("web:…") or
 * one phone ("app:…") (plans/45-phone-apps/11-available-now.md, decision 2). The tab and the phone each make up a
 * name for themselves and send it along; it only tells places apart and is no secret. Null for anything that is
 * not such a name: a page loaded before places existed sends none, and counts as "the website, no place named".
 */
export function placeFrom(kind: "web" | "app", given: unknown): string | null {
  return typeof given === "string" && /^[A-Za-z0-9-]{8,64}$/.test(given) ? `${kind}:${given}` : null;
}

/**
 * Whether the period that is running was started in this place. Only that place keeps it alive, and only its
 * closing ends it; any other place shows the period and can switch it off on purpose.
 */
export function startedHere(state: Availability & { availablePlace: string | null }, place: string | null, now: Date): boolean {
  return isAvailableNow(state, now) && state.availablePlace === place;
}

/** The latest moment an instant call asked for now could start: after the host's full time to answer, plus the start delay. */
export function latestInstantStart(now: Date): Date {
  return new Date(now.getTime() + NOW.answerMinutes * MINUTE + NOW.startAfterSeconds * 1000);
}

/**
 * The call lengths that fit right now: the whole call plus the host's break,
 * starting as late as it might, runs into nothing the host is taken for (as
 * host or as customer). (Her availability itself has no end to fit into:
 * plans/84-available-now-slide.md, decision 3.)
 */
export function fittingLengths(input: { lengths: number[]; breakMinutes: number; busy: Interval[]; now: Date }): number[] {
  const start = latestInstantStart(input.now);
  // Anything the host is taken for from this moment on blocks a call that would overlap it.
  const from = input.now;
  return input.lengths.filter((length) => {
    const end = new Date(start.getTime() + (length + input.breakMinutes) * MINUTE);
    return !input.busy.some((b) => b.start < end && b.end > from);
  });
}

/** The instant deadlines, from the moment the request was sent, and from the moment it was accepted. */
export function instantAnswerBy(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + NOW.answerMinutes * MINUTE);
}
export function instantStart(acceptedAt: Date): Date {
  return new Date(acceptedAt.getTime() + NOW.startAfterSeconds * 1000);
}

// ---------------------------------------------------------------------------
// A call now with no length, paid for after the call (plans/85-call-now-pay-after.md)
// ---------------------------------------------------------------------------

export const PAY_AFTER = {
  /** The call's first stretch. Just before it is over the bank is asked for the first time (decision 6). */
  firstMinutes: 15,
  /**
   * The first stretch when the card is known (plans/152-one-payment-for-a-call-now.md, part 3): the check near
   * minute 12 is left out, and the bank is first asked shortly before these minutes are over. A call that ends
   * before then is one payment, asked for after the call. Which card is known: src/lib/booking/known-card.ts.
   */
  knownFirstMinutes: 75,
  /** Every further stretch, given when the bank has said yes. */
  moreMinutes: 60,
  /**
   * "Available now" goes off this long before anything the host is taken for, and cannot be slid on then
   * (decision 12). The same for the one who asks: with something of their own this soon, they cannot ask.
   */
  offBeforeMinutes: 10,
  /** A call now ends this long before the next thing either of the two is taken for (decision 13). */
  gapMinutes: 2,
  /** The longest a call now runs: the longest call the app allows anywhere (decision 15; `MAX_LENGTH_MINUTES`, which a test holds it to). */
  longestMinutes: 360,
  /**
   * No call now is fixed that could not run this long before the next thing. (Asked 10 minutes before, answered
   * within 2 and ended 2 minutes before, a call has 6 minutes.)
   */
  shortestMinutes: 5,
  /**
   * A call now that both had come to is over for both when one of them has been out of it for this long (plans/151,
   * part 4): closing the page is hanging up. A connection that comes back by itself within it is not a leaving.
   */
  goneSeconds: 30,
  /**
   * A call now that one of the two has not come to this long after its start is over (plans/151, part 6): a phone
   * that is answered with nobody on the line does not stay busy. Nothing is charged for it: only the time both
   * are in a call is.
   */
  noShowSeconds: 60,
} as const;

/** The start of the soonest thing in this list that has not begun and begins within `offBeforeMinutes`, or null. */
export function bookedSoon(busy: Interval[], now: Date): Date | null {
  const limit = now.getTime() + PAY_AFTER.offBeforeMinutes * MINUTE;
  const starts = busy.filter((b) => b.start > now && b.start.getTime() <= limit).map((b) => b.start.getTime());
  return starts.length > 0 ? new Date(Math.min(...starts)) : null;
}

/** Whether something in this list is running at this moment (a call, or the time kept free after one). */
export function takenNow(busy: Interval[], now: Date): boolean {
  return busy.some((b) => b.start <= now && b.end > now);
}

/** The price by the minute, as it is shown beside the price for 15 minutes (decision 2): "$1.33 a minute" for $20.00. Only shown; what is charged is counted by the second from the price for 15 minutes. */
export function perMinuteCents(pricePer15Cents: number): number {
  return Math.round(pricePer15Cents / 15);
}

export type StoppedBy = "host_next" | "customer_next" | "longest";

/**
 * Where a "paid for afterwards" call's time ends when `minutes` are added at `from`: never later than
 * `gapMinutes` before the next thing either of the two is taken for, and never past the longest call.
 * `stoppedBy` says what cut the minutes short, or null when they fit whole.
 */
export function payAfterEnd(input: { startsAt: Date; from: Date; minutes: number; hostNextAt: Date | null; customerNextAt: Date | null }): { endsAt: Date; stoppedBy: StoppedBy | null } {
  const whole = input.from.getTime() + input.minutes * MINUTE;
  const stops: Array<[StoppedBy, number | null]> = [
    ["host_next", input.hostNextAt ? input.hostNextAt.getTime() - PAY_AFTER.gapMinutes * MINUTE : null],
    ["customer_next", input.customerNextAt ? input.customerNextAt.getTime() - PAY_AFTER.gapMinutes * MINUTE : null],
    ["longest", input.startsAt.getTime() + PAY_AFTER.longestMinutes * MINUTE],
  ];
  let endsAt = whole;
  let stoppedBy: StoppedBy | null = null;
  for (const [why, at] of stops) {
    if (at !== null && at < endsAt) {
      endsAt = at;
      stoppedBy = why;
    }
  }
  return { endsAt: new Date(endsAt), stoppedBy };
}

/**
 * Which cards may pay for a call that is paid for afterwards (decision 9): a credit or a debit card. A prepaid
 * card is refused, and so is one whose kind Stripe cannot tell: letting it through would leave a hole in the guard.
 */
export function cardAllowedForPayAfter(funding: string | null | undefined): boolean {
  return funding === "credit" || funding === "debit";
}
