/**
 * Straight into a call now, from the ring (plans/151-call-now-starts-at-accept.md, part 2). A call now is like a
 * phone call: she presses "Accept" and is in it; his waiting page turns into it. Neither presses "Join call".
 *
 * Only from the ring, and once. The page that was ringing (her box with "Accept", his waiting line) leaves a mark
 * for this call in this tab at the moment it sends the person on; the call's page takes the mark away when it
 * reads it. Whoever opens the call's page any other way (a link, a reload, another tab or device, coming back
 * later) finds no mark and sees "Join call" as before: a camera never switches on because a page was opened.
 *
 * The mark lives in the memory of the page as it is loaded, and nowhere else: it is not in the address, so it
 * cannot be sent to someone, and a reload or a copy of the tab starts with none (a browser's `sessionStorage`
 * would come back with a reload, and a duplicated tab would get a copy of it). The way from the ring to the call's
 * page is a step inside the loaded page, which keeps it.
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

/** Both kinds of note, kept only as long as the page stays loaded: the moment each was left. */
const marks = new Map<string, number>();
const asked = new Map<string, number>();

/** Whether a note "asked here" (the moment of the press) still stands at `now`. */
export function askedHereStands(note: number | null | undefined, now: number): boolean {
  return typeof note === "number" && Number.isFinite(note) && now >= note && now - note <= ASKED_HERE_MINUTES * 60_000;
}

/** Left for the one request he made by pressing "Call now", in the tab he pressed it in. A later request, made anywhere, is another one. */
export function markAskedHere(bookingId: string): void {
  asked.set(bookingId, Date.now());
}

/** Read, and taken away, by that request's waiting line when it learns of her yes. True once at most for each request. */
export function takeAskedHere(bookingId: string): boolean {
  const note = asked.get(bookingId);
  asked.delete(bookingId);
  return askedHereStands(note, Date.now());
}

/** Whether a mark (the moment it was left) still stands at `now`. */
export function markStands(mark: number | null | undefined, now: number): boolean {
  return typeof mark === "number" && Number.isFinite(mark) && now >= mark && now - mark <= STRAIGHT_IN_MARK_SECONDS * 1000;
}

/** Whether the call started so short a while ago that going straight in is still "from the ring". Both moments by the server's clock. */
export function justStarted(startsAt: number, serverNow: number): boolean {
  const since = serverNow - startsAt;
  // (A call that has not started yet is not one that was just answered: a booked call's room opens before its start.)
  return Number.isFinite(since) && since >= -STRAIGHT_IN_CLOCK_SLACK_SECONDS * 1000 && since <= STRAIGHT_IN_AFTER_START_SECONDS * 1000;
}

/**
 * The same limit by this page's own clock, for the moments after the page was made: the mark is left the moment
 * the ring is answered, so its age is the call's age. Asked again after the browser's camera question, which a
 * person may leave standing for a long while.
 */
export function stillFromRing(markedAt: number, now: number): boolean {
  return now >= markedAt && now - markedAt <= STRAIGHT_IN_AFTER_START_SECONDS * 1000;
}

/** Left by the ringing page as it sends the person to the call. */
export function markStraightIn(callId: string): void {
  marks.set(callId, Date.now());
}

/** Read, and taken away, by the call's page: the moment the mark was left, if one stands. Once at most for each mark. */
export function takeStraightIn(callId: string): number | null {
  const mark = marks.get(callId);
  marks.delete(callId);
  return mark !== undefined && markStands(mark, Date.now()) ? mark : null;
}
