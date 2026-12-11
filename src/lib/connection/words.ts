/**
 * The sentences around the connection check: starting it, while it runs, and running it again.
 * (What each answer says is beside the rule, in answer.ts.) One function gives the website's
 * sentences (src/components/connection-test.tsx) and the phone app's
 * (plans/45-phone-apps/09c-the-connection-check.md), so the two cannot drift apart.
 *
 * They differ in one thing. The website sends a made-up picture, so it can say that the camera is
 * not used. A phone's video kit can only send the camera's picture or the phone's screen, so the
 * app's check sends the camera's picture, and says so wherever the website says the opposite.
 *
 * Plain words and nothing else: the phone app reads this file as it is (it imports nothing).
 */

import { APP_NAME } from "../home/app-name";

const TESTING = "Testing your connection… This takes about 12 seconds. You do not have to wait for it.";

export function checkWords(where: "website" | "app"): { start: string; startSmall: string; testing: string; again: string } {
  const app = where === "app";
  return {
    start: "Test your connection",
    startSmall: app
      ? `About 12 seconds. The check sends your camera's picture to the video service. Nobody sees it, and ${APP_NAME} does not keep it. Your microphone is not used.`
      : "(about 12 seconds; it does not use your camera or microphone)",
    testing: app ? `${TESTING} Your camera's picture is being sent to the video service for this check. Nobody sees it, and ${APP_NAME} does not keep it.` : TESTING,
    again: "Test again",
  };
}

/** What only the phone app says. */
export const APP_CHECK_WORDS = {
  /** Before the check starts on a connection that is not Wi-Fi, or when the phone cannot tell (decision 5). */
  mobileData: "This phone does not seem to be on Wi-Fi. On mobile data the check uses up to a few megabytes.",
  /** The check has no picture to send: the camera is switched off, or the phone does not let the app use it. */
  noCamera: `The check needs your camera's picture. Switch the camera on, or allow ${APP_NAME} to use it in the phone's settings, and try again.`,
} as const;
