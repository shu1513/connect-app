/**
 * A host who is not there for her booked calls (plans/99-host-misses-calls.md): how one call is
 * judged, and what that judgement does to her count. Plain data in, plain data out: nothing here
 * reads anything, so every case can be tested.
 *
 * The rule is the founder's (7 December 2026): two missed booked calls in a row pause her
 * hosting, and she can lift that pause herself. Her next booked call then decides: she is there,
 * and everything is reset; she is not, and she is paused again, and only an admin lifts it.
 */

/** How many booked calls in a row a host may miss before her hosting is paused. */
export const MISSES_TO_PAUSE = 2;

/** The kinds of booking that are "a booked call": a customer's accepted request and a member's booking. */
export const BOOKED_SOURCES = ["customer", "member"];

/** Who can lift a pause: the host herself, or only an admin. */
export type PauseLift = "host" | "admin";

/**
 * A host who is away (plans/155-away-pause-invitation-and-note.md; the founder, 20 December 2026: "3 requests
 * have run out plus she has not opened Connect for 14 days? then an automatic pause ... with this type of pause,
 * the host can always unpause herself"). `calls_pause_reason` says "away" for this pause and is empty for the
 * pause after missed calls.
 */
export const AWAY = "away";
/** For how many days she gave no sign of life. */
export const AWAY_DAYS = 14;
/** From how many different customers a request ran out unanswered in that time. */
export const AWAY_CUSTOMERS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The moment her being away is counted from: her last sign of life, or the moment a pause of hers was last
 * lifted where that is later (an admin's lift moves no sign of life, and must not be undone an hour later).
 * Null for a host with no such date: she is left alone.
 */
export function awayFrom(host: { lastActiveAt: Date | null; awayFrom: Date | null }): Date | null {
  if (!host.lastActiveAt) return null;
  return host.awayFrom && host.awayFrom.getTime() > host.lastActiveAt.getTime() ? host.awayFrom : host.lastActiveAt;
}

/** Whether a host is paused for being away: the whole 14 days have passed since `from`, and requests of enough different customers ran out since. */
export function isAway(from: Date | null, customersUnanswered: number, now: Date): boolean {
  return from !== null && now.getTime() - from.getTime() >= AWAY_DAYS * DAY_MS && customersUnanswered >= AWAY_CUSTOMERS;
}

/** missed: the other person waited and she never came. came: she was in the room. neither: the call says nothing. */
export type Judgement = "missed" | "came" | "neither";

/**
 * Judges one call whose record is final.
 *
 * - Only a customer's accepted request and a member's booking count. A call from "Available now"
 *   was not booked for a time; a check script's call and a call with no booking are nobody's.
 * - A cancelled call, and a record that is not complete, say nothing.
 * - She was in the room for any time, however late: she came.
 * - The customer shut her out and she has no time in the call: nothing. The record cannot say she would not have
 *   come. Two ways: he blocked her while the call was under way (a block keeps both out of the room), or he ended
 *   the call for both. (The button ends a call only while she is in it, src/lib/safety/calls.ts, so that second
 *   way is only what is left: a press before the booked start, or in the very second she came in. A host who
 *   never came cannot gain from it: her customer's press ends nothing.)
 * - She was there for zero seconds and the other person was in the room: missed.
 * - Nobody came: nothing.
 */
export function judgeCall(call: {
  /** The booking's kind: "customer", "member", "now" or "admin"; null when the call has no booking. */
  source: string | null;
  cancelled: boolean;
  /** Whether the attendance record is "complete" (not "needs_review"). */
  recordComplete: boolean;
  hostSeconds: number | null;
  customerSeconds: number | null;
  /** The customer shut her out of this call: he blocked her while it was under way, or ended it for both with "End call now" (or the button before it). */
  customerShutHerOut?: boolean;
}): Judgement {
  // Only a call that was booked for a time: a customer's accepted request or a member's booking. Not a call from
  // "Available now", not one a check script made ("admin"), and not a call with no booking at all.
  if (call.source === null || !BOOKED_SOURCES.includes(call.source) || call.cancelled) return "neither";
  if (!call.recordComplete || call.hostSeconds === null || call.customerSeconds === null) return "neither";
  if (call.hostSeconds > 0) return "came";
  if (call.customerShutHerOut) return "neither";
  return call.customerSeconds > 0 ? "missed" : "neither";
}

/**
 * A call Connect cancelled because the host did not pass the face check before it, on her last try
 * (plans/179-someone-else-took-my-call-without-staff.md, part 2, B): she could not come to it, and the customer
 * was told so. A booked one counts as missed, like one she did not come to. Every other cancelled call still
 * says nothing about her.
 */
export function judgeKeptOut(source: string | null): Judgement {
  return source !== null && BOOKED_SOURCES.includes(source) ? "missed" : "neither";
}

/** What is kept about a host for this rule (the columns of host_profiles). */
export type HostCount = {
  pausedAt: Date | null;
  /** Why she is paused: "away" (plans/155), or empty for missed calls. Left out, it is missed calls. */
  pauseReason?: string | null;
  missedInARow: number;
  onTrial: boolean;
  countFrom: Date | null;
};

/** What a judgement changes: her new count, whether her next call still decides, and a pause with who can lift it. */
export type Effect = { missedInARow: number; onTrial: boolean; pause: PauseLift | null };

/**
 * What one judged call does to a host's count, or null when it changes nothing:
 * a call that counts neither way, any call judged while she is paused for missed calls, and a call
 * that was to start before her last pause was lifted (only a call after that moment can decide).
 *
 * A pause for being away stops nothing here (plans/155, rule 9; the founder: "being away and missing
 * booked calls are 2 separate things"): her booked calls stay booked, so they are judged and counted
 * as always, and a pause this returns then takes the place of the pause for being away.
 */
export function afterJudgement(host: HostCount, call: { startsAt: Date }, judgement: Judgement): Effect | null {
  if (judgement === "neither" || (host.pausedAt && host.pauseReason !== AWAY)) return null;
  if (host.countFrom && call.startsAt.getTime() < host.countFrom.getTime()) return null;
  if (judgement === "came") return { missedInARow: 0, onTrial: false, pause: null };
  // Missed. Right after she lifted a pause herself, one is enough, and only an admin lifts the next pause.
  if (host.onTrial) return { missedInARow: 0, onTrial: false, pause: "admin" };
  const missed = host.missedInARow + 1;
  return missed >= MISSES_TO_PAUSE ? { missedInARow: 0, onTrial: false, pause: "host" } : { missedInARow: missed, onTrial: false, pause: null };
}

/** Whether this host may lift her pause herself. A pause for being away is always hers to lift. */
export function canLiftHerself(host: { callsPausedAt: Date | null; callsPauseLift: string | null; callsPauseReason?: string | null }): boolean {
  return Boolean(host.callsPausedAt) && (host.callsPauseReason === AWAY || host.callsPauseLift === "host");
}
