import type { OfferChangePage } from "./host-page";

/**
 * Whether offering her membership, or changing its price or time, touches nobody: no invitation is taken back, no
 * member is paused or stopped, and nobody's price goes down for good. Such a change is saved by the form's one
 * button at once (plans/193-membership-row-in-place.md; the founder, 30 December 2026: no second page); any other
 * is shown first, with its numbers, and saved by "Save this change". Switching off always asks, and so does a
 * change that changes nothing (it is said that there is nothing to save).
 *
 * Decided on the server, for the website's row and for the phone apps alike, from the very reading that saving
 * checks again under its locks: if anything changed between the two, the mark no longer fits and nothing is saved.
 */
export function touchesNobody(page: Extract<OfferChangePage, { kind: "ok" }>): boolean {
  return page.save.on && !page.nothingChanges && page.invitationsTakenBack === 0 && page.renewalsStopping === 0 && page.pausedAtOnce === 0 && page.lowered === 0;
}
