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
  /** After accepting: the call starts this many seconds later, and the money must be held within `payMinutes`. */
  startAfterSeconds: 60,
  payMinutes: 2,
  /** After a host declines an instant request, or does not answer it in time, that customer cannot ask them for an instant call for this long. */
  cooldownMinutes: 15,
  /** Instant requests one host can have waiting at a time, and a customer may have outstanding (card step or waiting). */
  waitingPerHost: 5,
  outstandingPerCustomer: 1,
  /** After this many refused cards in a row within the hour, no instant requests for an hour. */
  cardFailuresBeforePause: 3,
  cardFailurePauseMinutes: 60,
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
export function instantPayBy(acceptedAt: Date): Date {
  return new Date(acceptedAt.getTime() + NOW.payMinutes * MINUTE);
}
