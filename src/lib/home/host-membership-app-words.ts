/**
 * What the phone apps' two screens of a host's own membership say by themselves
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d): the line under "Not found" on each, which
 * a screen shows when the server has sent nothing to draw, and the two buttons that move along the server's list
 * of times, one place at a time.
 *
 * Only these. Every other sentence about her membership is sent by the server, filled in, in the reader's
 * language (src/lib/app-door/host-membership.ts); "Not found" and "Back" stand in the areas "call" and "app".
 *
 * Sentences only.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const HOST_MEMBERSHIP_APP_WORDS = {
  /** Under "Not found" on her membership's screen: someone who is no host (mobile/src/app/host-membership/index.tsx). */
  nothingHere: "There is nothing here for this account.",
  /** Under "Not found" on the screen that shows a change, opened without one (mobile/src/app/host-membership/change.tsx). */
  noChange: "There is no change to show here.",
  /** The two buttons under the time included: the next shorter and the next longer time of the list. */
  lessTime: "Less time",
  moreTime: "More time",
} as const;
