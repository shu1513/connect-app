/**
 * "Continue with Facebook" (plans/107-continue-with-facebook.md): the plain rules and the words, with no
 * database and no network, so they can be tested on their own and read by the pages.
 *
 * The founder's rules (9 December 2026):
 *   - A person who joins with Facebook confirms no email address with us. Facebook's address is taken as theirs.
 *   - The Facebook button never opens an account that already exists under the same address. Only the person
 *     who is signed in to that account can switch Facebook on for it, on the Account page.
 *   - Setting a password by "Forgot password?" switches Facebook off for that account, and the email says so.
 *
 * And what follows from them: while Facebook is an account's ONLY way in, nothing else is joined to it by its
 * address either (Google would be, both addresses counting as confirmed). Such an account may have been made by
 * someone who gave Facebook another person's address; its owner comes in with Facebook, or sets a password, which
 * puts the stranger out.
 */

/** The login tool's name for Facebook. */
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS, type SignInWords } from "@/lib/home/sign-in-words";
import { resetEmail, SIGN_IN_EMAILS } from "@/lib/sign-in-emails";

export const FACEBOOK = "facebook";

/**
 * Whether the address Facebook gave is taken as the person's own. Facebook hands over an address only once the
 * person has confirmed it there, but it does not say so in its answer, so the answer is read like this: an
 * address is there, and Facebook did not say "not confirmed".
 */
export function facebookAddressTrusted(profile: { email?: unknown; email_verified?: unknown }): boolean {
  return typeof profile.email === "string" && profile.email !== "" && profile.email_verified !== false && profile.email_verified !== "false";
}

/** The refusal's name on the sign-in page (below), when Facebook was pressed for an address that has an account. */
export const FACEBOOK_NEEDS_SIGN_IN = "facebook_sign_in_first";

/**
 * Whether joining a Facebook account to a Connect account must be refused. It is allowed for one person only:
 * the one who is signed in to that very account at this moment (she pressed "Also sign in with Facebook").
 * Anyone else, however right the address Facebook reports, is told to sign in the way they did before.
 *
 * `signedInUserId` is whose browser this is, or null; `accountUserId` is the account Facebook would be joined to.
 */
export function facebookJoinProblem(signedInUserId: string | null, accountUserId: unknown): { error: string; errorDescription: string } | undefined {
  if (signedInUserId !== null && typeof accountUserId === "string" && signedInUserId === accountUserId) return undefined;
  return { error: FACEBOOK_NEEDS_SIGN_IN, errorDescription: "This address already has an account. Sign in to it first." };
}

/** The refusal's name when another sign-in (Google) was pressed for an account that only Facebook opens. */
export const FACEBOOK_ONLY_ACCOUNT = "facebook_only_account";

/**
 * Whether an account has a way in besides Facebook that works today: a password always, Google only while Google
 * sign-in is set up (a Google row is kept when its keys are taken out, and then opens nothing).
 */
export function hasAnotherWayIn(ways: string[], googleOn: boolean): boolean {
  return ways.some((way) => way === "credential" || (way === "google" && googleOn));
}

/** Whether Facebook is an account's only way in. `ways` are the names of its sign-ins ("credential", "google", "facebook"). */
export function onlyFacebookOpens(ways: string[]): boolean {
  return ways.length > 0 && ways.every((way) => way === FACEBOOK);
}

/**
 * Whether joining a sign-in to an account that exists must be refused, and under which name. `provider` is the
 * sign-in that came back, `ways` are the account's sign-ins as they are now.
 *   - Facebook is joined only for the person signed in to the account (facebookJoinProblem).
 *   - Anything else is joined as before, except to an account that only Facebook opens: there too only for the
 *     person signed in to it.
 */
export function joinProblem(provider: unknown, ways: string[], signedInUserId: string | null, accountUserId: unknown): { error: string; errorDescription: string } | undefined {
  if (provider === FACEBOOK) return facebookJoinProblem(signedInUserId, accountUserId);
  if (!onlyFacebookOpens(ways)) return undefined;
  return facebookJoinProblem(signedInUserId, accountUserId) && { error: FACEBOOK_ONLY_ACCOUNT, errorDescription: "This account signs in with Facebook. Sign in to it first." };
}

/** What the browser may send when the switch on the Account page is pressed. Anything else is refused. */
const SWITCH_ON_FIELDS = new Set(["provider", "callbackURL", "errorCallbackURL", "disableRedirect"]);

/**
 * Whether a request to the login tool's "join another sign-in" address is the Account page's Facebook switch.
 * That address is switched off for everything else (auth-rules.ts): no joining of Google, no token handed in
 * by the browser, no extra permissions asked of Facebook.
 */
export function isFacebookSwitchOn(path: string, body: unknown, configured: boolean): boolean {
  if (!configured || path !== "/link-social" || typeof body !== "object" || body === null) return false;
  const fields = body as Record<string, unknown>;
  return fields.provider === FACEBOOK && Object.keys(fields).every((field) => SWITCH_ON_FIELDS.has(field) || fields[field] === undefined);
}

/** An account's sign-in row as the login tool is about to save it, without Facebook's keys: Connect keeps none. */
export function withoutFacebookKeys<Row extends Record<string, unknown>>(row: Row): Row {
  if (row.providerId !== FACEBOOK) return row;
  return { ...row, accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scope: null };
}

export const FACEBOOK_WORDS = {
  /** The button on the sign-in pages, said where an email names it. */
  button: SIGN_IN_WORDS.facebook,
  // The Account page.
  title: "Signing in with Facebook",
  on: "You can sign in with Facebook.",
  /** Facebook is on for the account, but Connect itself has no Facebook sign-in at the moment (its keys are out). */
  onButClosed: "Your Facebook account is joined to this account, but signing in with Facebook is switched off on {app} at the moment.",
  // Beside the sentence about an account with no password, when Facebook signs in to it.
  passwordNote: "Setting a password switches Facebook off for this account; you can switch it on again below.",
  off: "Also sign in with Facebook",
  // Short (21 December 2026), and it names the account number too, as the Privacy Policy does.
  offNote: "Use the same email address at Facebook. We get your name, email address and account number from Facebook.",
  switchOff: "Stop signing in with Facebook",
  switchedOn: "You can now sign in with Facebook.",
  switchedOff: "Signing in with Facebook is switched off for this account.",
  needsPassword: 'Facebook is your only way to sign in, so it stays on. To use a password instead, sign out and use "Forgot password" on the sign-in page.',
  // After the switch was pressed and Facebook was not joined.
  otherEmail: "That Facebook account uses a different email address from this account, so it was not connected.",
  otherAccount: "That Facebook account already signs in to another account.",
  noEmail: "Facebook gave us no email address for that account, so it was not connected.",
  notWorked: "Connecting Facebook did not work. Please try again.",
} as const;

export type FacebookWords = typeof FACEBOOK_WORDS;

/**
 * What the sign-in page says after an outside sign-in that did not work, in the page's language. `via` is the
 * button that was pressed. Fixed sentences only (src/lib/home/sign-in-words.ts).
 */
export function outsideSignInProblem(code: string, via: unknown, words: SignInWords = SIGN_IN_WORDS, language: string = "en", /** The switch's name on the Account page, in the same language. */ switchName: string = FACEBOOK_WORDS.off): string {
  const service = via === FACEBOOK ? "Facebook" : "Google";
  if (code === FACEBOOK_NEEDS_SIGN_IN) return say(words.outsideSignInFirst, { switch: switchName }, language);
  if (code === FACEBOOK_ONLY_ACCOUNT) return say(words.outsideFacebookOnly, { button: words.facebook }, language);
  if (code === "account_not_linked") return words.outsideNeverConfirmed;
  if (code === "email_not_found" && via === FACEBOOK) return words.outsideNoEmail;
  if (code === "email_not_verified") return say(words.outsideNotConfirmed, { service }, language);
  return say(words.outsideFailed, { service }, language);
}

/** What the Account page says after the switch was pressed and Facebook was not joined, in the page's language. Fixed sentences only. */
export function facebookSwitchProblem(code: string, words: Pick<FacebookWords, "otherEmail" | "otherAccount" | "noEmail" | "notWorked"> = FACEBOOK_WORDS): string {
  if (code === "email_does_not_match" || code === "email_doesn't_match") return words.otherEmail;
  if (code === "account_already_linked_to_different_user") return words.otherAccount;
  if (code === "email_not_found") return words.noEmail;
  return words.notWorked;
}

/** The text of the email after "Forgot password?", in English: the sentences are in src/lib/sign-in-emails.ts, where another language's are read from. */
export function resetEmailText(appName: string, url: string, facebook: boolean): string {
  return resetEmail(SIGN_IN_EMAILS, { app: appName, url, facebook, button: FACEBOOK_WORDS.button, switchName: FACEBOOK_WORDS.off }, "en").text;
}
