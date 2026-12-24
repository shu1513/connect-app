/**
 * The sentence that goes with each refusal of the door for the phone apps (./gate.ts), in the website's words:
 * one for each code. An address that has a sentence of its own for a refusal says that one instead.
 *
 * A plain file that imports nothing: the apps read this folder too (mobile/metro.config.js).
 */
export const DOOR_WORDS = {
  not_the_app: "This address is for the {app} app.",
  update_needed: "This version of the {app} app is too old. Please update the app to carry on.",
  not_signed_in: "Please sign in.",
  confirm_email: "Please confirm your email address first. Open the link in the email we sent you.",
  welcome_needed: "Please accept the current terms to carry on.",
  paused: "Your account is paused.",
  switched_off: "This is not available in the app right now.",
  not_found: "Not found.",
  not_valid: "That could not be used. Please try again.",
} as const;
