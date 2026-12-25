/**
 * What the phone apps' screen of a member's booking says by itself
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): while a booking that was sent has no
 * answer yet, and once it is made.
 *
 * Only that, and nothing here names a membership. Every other sentence of the screen is sent by the server, filled
 * in, in the reader's language (src/lib/app-door/membership.ts); "Not found" and the line under it, "Back",
 * "Try again", "Full details" and "(30 minutes)" stand in the areas "call", "host-page", "app" and "booking".
 *
 * Sentences only.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const MEMBER_BOOK_APP_WORDS = {
  /** The screen's name once the booking is made, over the button that opens it. */
  made: "My booking",
  open: "Open my booking",
  /** Under what the server or the phone said, when a booking was sent and no answer came back. */
  unsure: "Your booking may or may not have been made. Try again to find out: it is never made twice, and it is made exactly as shown here.",
} as const;
