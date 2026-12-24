/**
 * The plain rules of signing in and signing up in the app (plans/45-phone-apps/03-signing-in.md):
 * the website's own sentences for each thing that can go wrong, what a typed code is, and where
 * the links in the emails must lead. Plain logic with no phone in it, tested on its own.
 *
 * The sentences are the website's (src/lib/home/sign-in-words.ts), read from the same list, so the
 * app and the website never say different things about the same mistake, in any language. None of
 * them says whether an address has an account. A rule is handed the sentences in the language in
 * effect (`AuthWords`); with none handed over it answers in English.
 */

import { APP_NAME } from "../../../src/lib/home/app-name";
import { APP_WORDS, type AppWords } from "../../../src/lib/home/app-words";
import { say } from "../../../src/lib/home/say";
import { SIGN_IN_WORDS, type SignInWords } from "../../../src/lib/home/sign-in-words";

/** The sentences these rules answer with, in one language: the website's own for signing in, and the app's own beside them. */
export type AuthWords = { signIn: SignInWords; app: AppWords; language: string };
export const ENGLISH_AUTH: AuthWords = { signIn: SIGN_IN_WORDS, app: APP_WORDS, language: "en" };

/** "Cannot reach Connect", in the language of `words`. */
export const notReachedIn = (words: AuthWords): string => say(words.app.unreachable, { app: APP_NAME }, words.language);

// The same sentences in English, by name: for a place that has no language to hand over, and for the tests.
export const TOO_MANY = SIGN_IN_WORDS.tooMany;
export const GENERIC = SIGN_IN_WORDS.wentWrong;
export const NO_MATCH = SIGN_IN_WORDS.noMatch;
export const CODE_WRONG = SIGN_IN_WORDS.codeWrong;
export const NOT_REACHED = notReachedIn(ENGLISH_AUTH);

/** What the login tool hands back when something is wrong. `status` is missing when it could not be reached at all. */
export type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

/** True when the request never got an answer from Connect's login tool. */
export function notReached(error: AuthError): boolean {
  return Boolean(error) && (error?.status === undefined || error.status === 0);
}

/** Words for a problem with a new password or a new account. */
export function passwordProblem(error: AuthError, words: AuthWords = ENGLISH_AUTH): string {
  if (notReached(error)) return notReachedIn(words);
  if (error?.status === 429) return words.signIn.tooMany;
  switch (error?.code) {
    case "PASSWORD_TOO_SHORT":
      return words.signIn.passwordShort;
    case "PASSWORD_TOO_LONG":
      return words.signIn.passwordLong;
    case "PASSWORD_COMPROMISED":
      // Our own sentence, by the code, as the website says it: the login tool's own is English only.
      return words.signIn.passwordLeaked;
    case "INVALID_EMAIL":
      return words.signIn.emailWrong;
    default:
      return words.signIn.wentWrong;
  }
}

/** What signing in led to. */
export type SignInOutcome =
  /** Signed in. */
  | { kind: "in" }
  /** The password was right; a two-step code is asked next. */
  | { kind: "code" }
  /** The password was right, but the address is not confirmed yet. A new link has been sent. */
  | { kind: "confirm" }
  | { kind: "problem"; words: string };

export function signInOutcome(result: { data?: unknown; error?: AuthError }, words: AuthWords = ENGLISH_AUTH): SignInOutcome {
  const error = result.error;
  if (error) {
    if (notReached(error)) return { kind: "problem", words: notReachedIn(words) };
    if (error.status === 429) return { kind: "problem", words: words.signIn.tooMany };
    if (error.code === "EMAIL_NOT_VERIFIED") return { kind: "confirm" };
    // A wrong password, an address with no account and a closed account all get this one sentence.
    return { kind: "problem", words: words.signIn.noMatch };
  }
  if ((result.data as { twoFactorRedirect?: boolean } | null | undefined)?.twoFactorRedirect) return { kind: "code" };
  return { kind: "in" };
}

/** A typed second-step code: six digits are from the authenticator app; anything else is a backup code (which keeps its hyphen). */
export function typedCode(typed: string): { kind: "app" | "backup"; code: string } {
  const code = typed.replace(/\s/g, "");
  return { kind: /^\d{6}$/.test(code) ? "app" : "backup", code };
}

export const CODE_RAN_OUT = APP_WORDS.codeRanOut;
export const CODE_TOO_MANY = APP_WORDS.codeTooMany;

/**
 * A second-step code that was not taken: the words to show, and whether the person has to sign in afresh.
 * `why`: which of the two reasons for signing in afresh it was (the sign-in screen says it, in the language in effect).
 */
export type CodeProblem = { words: string; startOver: false } | { words: string; startOver: true; why: "late" | "many" };

export function codeProblem(error: AuthError, words: AuthWords = ENGLISH_AUTH): CodeProblem {
  if (notReached(error)) return { words: notReachedIn(words), startOver: false };
  if (error?.status === 429) return { words: words.signIn.tooMany, startOver: false };
  // The server no longer waits for a code from this sign-in: no code, however right, can be taken.
  if (error?.code === "INVALID_TWO_FACTOR_COOKIE") return { words: words.app.codeRanOut, startOver: true, why: "late" };
  if (error?.code === "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE") return { words: words.app.codeTooMany, startOver: true, why: "many" };
  return { words: words.signIn.codeWrong, startOver: false };
}

/**
 * Where the links in the emails lead: always to the website, by its full address. A short one
 * ("/welcome") would be turned into a link to the app by the login tool's kit, and the server
 * refuses any other destination anyway (part 01).
 */
export function emailLinks(server: string): { afterConfirming: string; newPassword: string } {
  return { afterConfirming: `${server}/welcome`, newPassword: `${server}/reset-password` };
}

/** What is checked on the phone before a new account is sent. The server still decides. */
export function signUpProblem(given: { name: string; email: string; password: string }, words: AuthWords = ENGLISH_AUTH): string | null {
  const name = given.name.trim();
  if (name.length < 2 || name.length > 50) return words.signIn.nameWrong;
  if (!given.email.trim()) return words.app.emailMissing;
  if (given.password.length < 12) return words.signIn.passwordShort;
  if (given.password.length > 128) return words.signIn.passwordLong;
  return null;
}

/**
 * What a try to change the password led to: changed; the current password was not right; refused
 * for another reason, with the words for it; or not known (no answer came back, or one that is
 * not the login tool's own "done": the change may have been made or not).
 */
export type ChangeOutcome = { kind: "changed" } | { kind: "wrong" } | { kind: "problem"; words: string } | { kind: "unknown" };

/**
 * Reads the login tool's answer to a new password (plans/45-phone-apps/18-the-account-page.md), as
 * the website's form reads it: a wrong current password is its own case (the screen has the
 * server's sentence for it); a new password that is too short, too long or known from a leak, and
 * too many tries, get the sentences signing up already has.
 *
 * "Changed" is only said for the login tool's own "done", which carries the fresh sign-in and the
 * person. With no answer at all the change may still have been made (its answer was lost on the
 * way), so that is "not known", never "try again"; and so is an answer with no error and nothing
 * in it.
 */
export function changeOutcome(result: { data?: unknown; error?: AuthError }, words: AuthWords = ENGLISH_AUTH): ChangeOutcome {
  const error = result.error;
  if (error) {
    if (notReached(error)) return { kind: "unknown" };
    if (error.status !== 429 && error.code === "INVALID_PASSWORD") return { kind: "wrong" };
    return { kind: "problem", words: passwordProblem(error, words) };
  }
  const done = result.data as { token?: unknown; user?: unknown } | null | undefined;
  return typeof done?.token === "string" && done.token !== "" && typeof done.user === "object" && done.user !== null ? { kind: "changed" } : { kind: "unknown" };
}

/**
 * What is checked on the phone before a new password is sent, with the limits the server handed
 * over: the website's form has the same two limits on its field. The server still decides.
 */
export function newPasswordProblem(password: string, limits: { min: number; max: number }, words: AuthWords = ENGLISH_AUTH): string | null {
  if (password.length < limits.min) return say(words.app.passwordAtLeast, { n: limits.min }, words.language);
  if (password.length > limits.max) return words.signIn.passwordLong;
  return null;
}
