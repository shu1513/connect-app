/**
 * Straight into a call now, from the ring (plans/151-call-now-starts-at-accept.md, part 2). A call now is like a
 * phone call: she presses "Accept" and is in it; his waiting page turns into it. Neither presses "Join call".
 *
 * Only from the ring, and once. The page that was ringing (her box with "Accept", his waiting line) leaves a mark
 * for this call in this tab at the moment it sends the person on; the call's page takes the mark away when it
 * reads it. Whoever opens the call's page any other way (a link, a reload, another tab or device, coming back
 * later) finds no mark and sees "Join call" as before: a camera never switches on because a page was opened.
 *
 * The mark lives in the tab's own short memory (`sessionStorage`): it is not in the address, so it cannot be
 * sent to someone or come back with a reload.
 *
 * His waiting line stands on every page of his that shows the request: a second tab, another computer. Only the
 * tab he pressed "Call now" in is the phone he is holding, so that press leaves a note of its own ("asked here"),
 * and only a waiting line that finds it leaves the mark, once: after "Back" from the call, or anywhere else, the
 * call's page shows "Join call".
 */

/** A mark older than this counts for nothing: the way from the ring to the call's page takes a second or two. */
export const STRAIGHT_IN_MARK_SECONDS = 20;
/** Straight in only this soon after the call's start (her "Accept"). Later the person is coming back to a call that has been going on, and presses "Join call". */
export const STRAIGHT_IN_AFTER_START_SECONDS = 30;

/** Two clocks read a moment apart may disagree by this much about a call that has just started. */
export const STRAIGHT_IN_CLOCK_SLACK_SECONDS = 5;

/** "Asked here" stands this long: typing a card, the bank's own step, and her 2 minutes to answer all fit. */
export const ASKED_HERE_MINUTES = 10;

const key = (callId: string) => `connect:straight-in:${callId}`;
const askedKey = (bookingId: string) => `connect:asked-now-here:${bookingId}`;

/** Whether a note "asked here" (the moment of the press, as it was written down) still stands at `now`. */
export function askedHereStands(note: string | null, now: number): boolean {
  if (!note) return false;
  const at = Number(note);
  return Number.isFinite(at) && now >= at && now - at <= ASKED_HERE_MINUTES * 60_000;
}

/** Left for the one request he made by pressing "Call now", in the tab he pressed it in. A later request, made anywhere, is another one. */
export function markAskedHere(bookingId: string): void {
  try {
    window.sessionStorage.setItem(askedKey(bookingId), String(Date.now()));
  } catch {
    // Nothing kept: "Join call" is pressed, as before.
  }
}

/** Read, and taken away, by that request's waiting line when it learns of her yes. True once at most for each request. */
export function takeAskedHere(bookingId: string): boolean {
  try {
    const note = window.sessionStorage.getItem(askedKey(bookingId));
    window.sessionStorage.removeItem(askedKey(bookingId));
    return askedHereStands(note, Date.now());
  } catch {
    return false;
  }
}

/** Whether a mark (the moment it was left, as it was written down) still stands at `now`. */
export function markStands(mark: string | null, now: number): boolean {
  if (!mark) return false;
  const at = Number(mark);
  return Number.isFinite(at) && now >= at && now - at <= STRAIGHT_IN_MARK_SECONDS * 1000;
}

/** Whether the call started so short a while ago that going straight in is still "from the ring". Both moments by the server's clock. */
export function justStarted(startsAt: number, serverNow: number): boolean {
  const since = serverNow - startsAt;
  // (A call that has not started yet is not one that was just answered: a booked call's room opens before its start.)
  return Number.isFinite(since) && since >= -STRAIGHT_IN_CLOCK_SLACK_SECONDS * 1000 && since <= STRAIGHT_IN_AFTER_START_SECONDS * 1000;
}

/** Left by the ringing page as it sends the person to the call. A browser that keeps nothing: "Join call" is pressed, as before. */
export function markStraightIn(callId: string): void {
  try {
    window.sessionStorage.setItem(key(callId), String(Date.now()));
  } catch {
    // Nothing kept: the check screen is shown.
  }
}

/** Read, and taken away, by the call's page. True once at most for each mark. */
export function takeStraightIn(callId: string): boolean {
  try {
    const mark = window.sessionStorage.getItem(key(callId));
    window.sessionStorage.removeItem(key(callId));
    return markStands(mark, Date.now());
  } catch {
    return false;
  }
}
