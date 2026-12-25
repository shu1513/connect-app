/**
 * What the phone apps' screens of a member's own membership say by themselves
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b2): the line under "Not found", which the
 * screen shows when the server has sent nothing to draw.
 *
 * Only that. Every other sentence about a membership is sent by the server, filled in, in the reader's language
 * (src/lib/app-door/membership.ts); "Not found" and "Back" stand in the areas "call" and "app", and "Open", the
 * button of a row in the list, in the area "home".
 *
 * Sentences only.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const MEMBERSHIP_APP_WORDS = {
  /** Under "Not found" (mobile/src/app/memberships/[id].tsx). */
  notHere: "There is no membership here, or it is not yours.",
} as const;
