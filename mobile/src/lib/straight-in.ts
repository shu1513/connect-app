/**
 * Straight into a call now, from the ring (plans/151-call-now-starts-at-accept.md, part 3; the website's twin is
 * src/lib/call-page/straight-in.ts). A call now is like a phone call: she presses "Accept" and is in it; his wait
 * turns into it. Neither presses "Go to the call" or "Join".
 *
 * Only from the ring, and once. The screen that was ringing (her requests with "Accept", his wait) leaves a mark
 * for this call as it sends the person on, and the room's screen takes the mark away when it reads it. Whoever
 * opens the call any other way (the list of calls, a notification, a link, later) finds no mark, and sees the
 * camera check with "Join" as before: a camera never switches on because a screen was opened.
 *
 * His wait is shown wherever he is signed in. Only the phone he pressed "Call now" on is the one he is holding,
 * so that press leaves a note of its own for that one request ("asked here"), and only that request's wait leaves
 * the mark, once.
 *
 * Both are kept in the app's own memory while it runs: not in an address, not on the phone's disk. An app that
 * was closed meanwhile has neither, and shows "Join".
 *
 * Straight in is for the phone in the person's hand, with the app open from the ring to the call. An app that is
 * put away in between (it goes to the background), or a touch on a notification, takes every mark and note away:
 * what follows is the camera check with "Join", as it always was.
 */
import { AppState } from "react-native";

/** A mark older than this counts for nothing: the way from the ring to the room's screen takes a moment. */
export const STRAIGHT_IN_MARK_SECONDS = 20;
/** Straight in only this soon after the call's start (her "Accept"). Later the person is coming back to a call that has been going on. */
export const STRAIGHT_IN_AFTER_START_SECONDS = 30;
/** Two clocks read a moment apart may disagree by this much about a call that has just started. */
export const STRAIGHT_IN_CLOCK_SLACK_SECONDS = 5;
/** "Asked here" stands this long: typing a card, the bank's own step, and her 2 minutes to answer all fit. */
export const ASKED_HERE_MINUTES = 10;

/** Whether a mark left at `at` still stands at `now` (both the phone's own clock, in milliseconds). */
export function markStands(at: number | null | undefined, now: number): boolean {
  return typeof at === "number" && Number.isFinite(at) && now >= at && now - at <= STRAIGHT_IN_MARK_SECONDS * 1000;
}

/** Whether a note "asked here" left at `at` still stands at `now`. */
export function askedHereStands(at: number | null | undefined, now: number): boolean {
  return typeof at === "number" && Number.isFinite(at) && now >= at && now - at <= ASKED_HERE_MINUTES * 60_000;
}

/** Whether the call started so short a while ago that going straight in is still "from the ring". Both moments by the server's clock. */
export function justStarted(startsAt: number, serverNow: number): boolean {
  const since = serverNow - startsAt;
  // (A call that has not started yet is not one that was just answered: a booked call's room opens before its start.)
  return Number.isFinite(since) && since >= -STRAIGHT_IN_CLOCK_SLACK_SECONDS * 1000 && since <= STRAIGHT_IN_AFTER_START_SECONDS * 1000;
}

const marks = new Map<string, number>();
const asked = new Map<string, number>();

/** Left by the ringing screen as it sends the person to the room. */
export function markStraightIn(callId: string): void {
  marks.set(callId, Date.now());
}

/** How often the app has been put away, or a notification touched, since it started. */
let breaks = 0;

/** The app was put away, or a notification was touched: nothing left by a ring counts any more. */
export function forgetTheRing(): void {
  breaks++;
  marks.clear();
  asked.clear();
}

/** Asked at one moment, answered later: whether the app has stayed open, with no such break, since. */
export function stayedHere(): () => boolean {
  const was = breaks;
  return () => breaks === was;
}

// (One listener for the app's whole life. A phone's own questions, such as "allow the microphone?", make an iPhone's
// app "inactive", not "background"; the camera check looks at those itself, mobile/src/room/lobby.tsx.)
AppState.addEventListener("change", (state) => {
  if (state === "background") forgetTheRing();
});

/** Read, and taken away, by the room's screen. True once at most for each mark. */
export function takeStraightIn(callId: string): boolean {
  const at = marks.get(callId);
  marks.delete(callId);
  return markStands(at, Date.now());
}

/** Left for the one request he made by pressing "Call now", on the phone he pressed it on. A later request, made anywhere, is another one. */
export function markAskedHere(bookingId: string): void {
  asked.set(bookingId, Date.now());
}

/** Whether this request was asked for on this phone a short while ago. Takes nothing away. */
export function askedHere(bookingId: string): boolean {
  return askedHereStands(asked.get(bookingId), Date.now());
}

/** Read, and taken away, by that request's wait when it learns of her yes. True once at most for each request. */
export function takeAskedHere(bookingId: string): boolean {
  const at = asked.get(bookingId);
  asked.delete(bookingId);
  return askedHereStands(at, Date.now());
}
