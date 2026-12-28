/**
 * Whether this tab is in a call right now: connected to its room (plans/184-a-call-is-not-interrupted.md). The call's
 * screen says so; the frame around every page reads it before it draws the page anew by itself, because a page that
 * is drawn anew for someone who has terms to accept is the terms' page, and the call would be gone.
 *
 * One tab, one value: a plain file with nothing else in it, for the browser only.
 */
let inCall = false;

export function markInCall(now: boolean): void {
  inCall = now;
}

export function inCallNow(): boolean {
  return inCall;
}
