/**
 * What the small shared pieces of the phone apps say by themselves
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a): the field that chooses a time or a day,
 * the little box that asks or tells something, a person's photo, the short list of times.
 *
 * Only what no area held before. The same pieces read the rest from where it stands already: "Break after each
 * call: 5 minutes" (`app.chosen`, the area "hours"), "Done" (the area "hours-grid"), "Close" (the area
 * "home-calendar"), "Time zone: Pacific Time (Los Angeles)" (the area "open-times"), "Cannot reach …", "We could
 * not tell whether that was saved. …" and "Back" (the area "app"), "Not found" (the area "call").
 *
 * Sentences only.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const APP_PIECES_WORDS = {
  // The field that chooses a time or a day (mobile/src/ui/when.tsx). `{label}`: what is chosen ("From", "Start").
  /** The field's line while nothing is chosen: "From: not chosen yet". */
  notChosen: "{label}: not chosen yet",
  /** Its button while something is chosen: "Change: From". */
  change: "Change: {label}",
  /** Its button while nothing is chosen: "Choose: From". */
  choose: "Choose: {label}",

  /** The one button of the little box that only tells something (mobile/src/ui/ask-box.tsx). */
  ok: "OK",

  /** What a screen reader says for a person's photo (mobile/src/ui/photo.tsx). */
  photoOf: "Photo of {name}",

  /** Under the short list of times, while more days hold times (mobile/src/hosts/slots.tsx). */
  moreDays: "Show more days",
} as const;
