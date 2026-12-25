/**
 * What the phone apps say by themselves about a report and about the face check before a call (the area
 * "safety-app", plans/171-the-app-in-your-language/04-everything-else.md, piece 4g). Every other sentence of a
 * report, a block and the face check is the server's, sent filled in.
 *
 * In this folder, importing nothing, because the phone apps read it (mobile/metro.config.js). The website's call
 * screen says "Do the face check" from here too, so that the sentence stands once.
 *
 * Sentences only. `{quote}`: the message a report is about, as it was written.
 */
export const SAFETY_APP_WORDS = {
  /** The line under "Not found" on the report screen, opened with nothing a report can be made from. */
  nothingToReport: "There is nothing to report from here.",
  /** Over the form, when the report is about one message. */
  theMessage: "The message: “{quote}”",
  /** The link on the website's call screen, and the button in the app: the way to the face check's page. */
  faceCheck: "Do the face check",
  /** In the app, under that button: she did the check in the phone's browser and came back. */
  faceCheckDone: "I have done it: join the call",
} as const;
export type SafetyAppWords = typeof SAFETY_APP_WORDS;
