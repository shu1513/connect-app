/**
 * The three emails of signing up and signing in, as sentences
 * (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b): "confirm your address",
 * "reset your password" and "you already have an account". Another language's are in
 * `src/words/<language>/sign-in-emails.json`.
 *
 * An email is one whole text with its blanks: a translator moves a sentence to where it belongs.
 * {app} is the site's name, {url} the link.
 *
 * A plain file with nothing of the server in it.
 */
import { say } from "./home/say";

export const SIGN_IN_EMAILS = {
  confirmSubject: "Confirm your email address for {app}",
  confirmText: "Welcome to {app}.\n\nTo confirm this email address, open this link within one hour:\n{url}\n\nIf you did not sign up, ignore this email.",

  resetSubject: "Reset your {app} password",
  resetText: "Someone asked to reset the password for this {app} account.\n\nTo choose a new password, open this link within one hour:\n{url}\n\nIf this was not you, ignore this email. Your password stays the same.",
  /**
   * For an account that signs in with Facebook: it needs no password, and is told what setting one does.
   * {button} is the Facebook button on the sign-in page, {switch} the switch's name on the Account page.
   */
  resetTextFacebook:
    'Someone asked to reset the password for this {app} account.\n\nThis account signs in with Facebook, so you need no password: on the sign-in page, press "{button}".\n\nIf you want a password anyway, open this link within one hour:\n{url}\n\nSetting a password switches signing in with Facebook off for this account. You can switch it on again on your Account page: "{switch}".\n\nIf this was not you, ignore this email. Nothing changes.',

  existsSubject: "You already have a {app} account",
  existsText:
    'Someone tried to create a {app} account with this email address, but it already has one.\n\nIf this was you, sign in instead. If you forgot your password, or never finished signing up, use "Forgot password" on the sign-in page.\n\nIf this was not you, you can ignore this email.',
} as const;

export type SignInEmails = typeof SIGN_IN_EMAILS;

/** The email after "Forgot password?". `button` and `switchName` are said in the same language as the email where they are known in it. */
export function resetEmail(words: SignInEmails, given: { app: string; url: string; facebook: boolean; button: string; switchName: string }, language: string): { subject: string; text: string } {
  const { app, url } = given;
  return {
    subject: say(words.resetSubject, { app }, language),
    text: given.facebook ? say(words.resetTextFacebook, { app, url, button: given.button, switch: given.switchName }, language) : say(words.resetText, { app, url }, language),
  };
}
