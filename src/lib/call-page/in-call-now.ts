/**
 * Whether this tab is in a call right now: connected to its room (plans/184-a-call-is-not-interrupted.md). The call's
 * screen says so; the frame around every page reads it before it draws the page anew by itself, because a page that
 * is drawn anew for someone who has terms to accept is the terms' page, and the call would be gone.
 *
 * Only for that: "please sign in" is also said to someone who really is signed out, or when somebody else has
 * signed in in this browser, and then the page is drawn anew in a call too. So the answer itself says when terms to
 * accept are the only thing in the way (`TERMS_ONLY`, set by /api/host/now), and `staysInCall` reads both.
 *
 * One tab, one value: a plain file with nothing else in it.
 */
/** The header of a "please sign in" answer that says: this very person is signed in, and only has terms to accept. */
export const TERMS_ONLY = "x-connect-terms";

let inCall = false;

export function markInCall(now: boolean): void {
  inCall = now;
}

export function inCallNow(): boolean {
  return inCall;
}

/** Whether the frame leaves the page as it is on this "please sign in": in a call, and only terms are in the way. */
export function staysInCall(answer: { headers: { get(name: string): string | null } }): boolean {
  return inCall && answer.headers.get(TERMS_ONLY) === "1";
}
