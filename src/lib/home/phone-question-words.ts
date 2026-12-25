/**
 * The two questions the PHONE itself asks for the app, in its own box: "Allow the camera?" and "Allow the
 * microphone?" (plans/171-the-app-in-your-language/07-the-walk-then-opening.md, piece 7b). The app only hands the
 * phone the sentence that says what it is for.
 *
 * The phone reads them from the app's settings (mobile/app.json), which cannot read this file, so the English
 * stands there too; a test keeps the two one (mobile/src/lib/app-languages.test.ts). A build that names languages
 * (mobile/app.config.js) hands the phone each language's translation from `src/words/<language>/phone-questions.json`.
 * An iPhone shows them; Android asks in its own words.
 *
 * In this folder, importing nothing, because the phone app's tests read it.
 */
export const PHONE_QUESTION_WORDS = {
  camera: "{app} uses the camera during a one-on-one video call, so the person you are talking to can see you, and for a connection check that you start yourself, and to take your profile photo if you choose to.",
  microphone: "{app} uses the microphone during a one-on-one video call, so the person you are talking to can hear you.",
} as const;
