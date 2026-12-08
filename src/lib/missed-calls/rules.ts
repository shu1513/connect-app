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

/** missed: the other person waited and she never came. came: she was in the room. neither: the call says nothing. */
export type Judgement = "missed" | "came" | "neither";

/**
 * Judges one call whose record is final.
 *
 * - Only a customer's accepted request and a member's booking count. A call from "Available now"
 *   was not booked for a time; a check script's call and a call with no booking are nobody's.
 * - A cancelled call, and a record that is not complete, say nothing.
 * - She was in the room for any time, however late: she came.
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
}): Judgement {
  // Only a call that was booked for a time: a customer's accepted request or a member's booking. Not a call from
  // "Available now", not one a check script made ("admin"), and not a call with no booking at all.
  if (call.source === null || !BOOKED_SOURCES.includes(call.source) || call.cancelled) return "neither";
  if (!call.recordComplete || call.hostSeconds === null || call.customerSeconds === null) return "neither";
  if (call.hostSeconds > 0) return "came";
  return call.customerSeconds > 0 ? "missed" : "neither";
}

/** What is kept about a host for this rule (the columns of host_profiles). */
export type HostCount = {
  pausedAt: Date | null;
  missedInARow: number;
  onTrial: boolean;
  countFrom: Date | null;
};

/** What a judgement changes: her new count, whether her next call still decides, and a pause with who can lift it. */
export type Effect = { missedInARow: number; onTrial: boolean; pause: PauseLift | null };

/**
 * What one judged call does to a host's count, or null when it changes nothing:
 * a call that counts neither way, any call judged while she is paused, and a call that was to
 * start before her last pause was lifted (only a call after that moment can decide).
 */
export function afterJudgement(host: HostCount, call: { startsAt: Date }, judgement: Judgement): Effect | null {
  if (judgement === "neither" || host.pausedAt) return null;
  if (host.countFrom && call.startsAt.getTime() < host.countFrom.getTime()) return null;
  if (judgement === "came") return { missedInARow: 0, onTrial: false, pause: null };
  // Missed. Right after she lifted a pause herself, one is enough, and only an admin lifts the next pause.
  if (host.onTrial) return { missedInARow: 0, onTrial: false, pause: "admin" };
  const missed = host.missedInARow + 1;
  return missed >= MISSES_TO_PAUSE ? { missedInARow: 0, onTrial: false, pause: "host" } : { missedInARow: missed, onTrial: false, pause: null };
}

/** Whether this host may lift her pause herself. */
export function canLiftHerself(host: { callsPausedAt: Date | null; callsPauseLift: string | null }): boolean {
  return Boolean(host.callsPausedAt) && host.callsPauseLift === "host";
}
