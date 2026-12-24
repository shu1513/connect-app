/**
 * The sentences of the pages someone sees before they are in: sign up, sign in, forgot and new
 * password, "check your email" (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b).
 *
 * English is written here and only here. Another language's sentences are in
 * `src/words/<language>/sign-in.json`, and a page asks for them with `words(language, "sign-in")`.
 *
 * A blank is written {name}; the words of a link stand between marks, `<create>…</create>`, which
 * a translator keeps and moves to where they belong.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export const SIGN_IN_WORDS = {
  // The pages' names.
  signUpTitle: "Create your account",
  signInTitle: "Sign in",
  /** The name of the browser's tab; the page's own heading asks. */
  forgotTab: "Forgot password",
  forgotTitle: "Forgot your password?",
  forgotLead: "Enter your email address and we will send you a link to choose a new one.",
  resetTitle: "Choose a new password",
  resetNote: "Saving it logs you out on every device, so only you can get back in.",
  linkGone: "This link has expired or was already used.",
  linkGoneAsk: "This link has expired or was already used. Ask for a new one.",
  askNewLink: "Ask for a new link",
  checkTitle: "Check your email",
  slowEmail: "It can take a minute to arrive. Look in your spam or junk folder too.",
  notArrived: "Did not get it?",
  backToSignIn: "Back to sign in",
  /** For a creator who came from "Become a host" (plans/108). */
  hostingNext: "First create your {app} account. Then you set up your host page.",

  // What the sign-in page says on top after something that happened elsewhere.
  passwordChanged: "Your password was changed. Sign in with the new one.",
  linkGoneSignIn: "That link has expired or was already used. Sign in to get a new one.",
  secondStepReady: "Your second step is set up. Sign in with your password and a code from your app.",
  /** After a person deleted their own account (plans/45-phone-apps/19). */
  accountDeleted: "Your account is deleted. We have sent you an email that says so.",

  // The fields.
  email: "Email",
  yourEmail: "Your email",
  yourName: "Your name",
  password: "Password",
  passwordForNew: "Password (at least 12 characters)",
  passwordNew: "New password (at least 12 characters)",
  show: "Show",
  hide: "Hide",
  showPassword: "Show password",
  hidePassword: "Hide password",
  code: "Code",
  secondStep: "One more step: enter the 6-digit code from your authenticator app, or one of your backup codes.",
  adult: "I am 18 or older.",

  // The buttons and links.
  signIn: "Sign in",
  signingIn: "Signing in…",
  createAccount: "Create account",
  creating: "Creating your account…",
  goOn: "Continue",
  checking: "Checking…",
  sendLink: "Send me a link",
  sendAgain: "Send the link again",
  sending: "Sending…",
  saveNew: "Save new password",
  saving: "Saving…",
  google: "Continue with Google",
  facebook: "Continue with Facebook",
  or: "or",
  forgotLink: "Forgot password?",
  newHere: "New here? <create>Create an account</create>",
  haveAccount: "Already have an account? <signIn>Sign in</signIn>",

  /**
   * The sentence right above the sign-up button. It names the button's own words, which is what makes pressing
   * it an acceptance (docs/legal/lawyer-review-2026-12-03.md, point 1): {button} is filled with `createAccount`
   * in the same language, so the two can never disagree. One sentence for each number of documents; the
   * documents' names stay as the documents themselves are named.
   */
  agreeOne: 'By pressing "{button}" you agree to the <first>{first}</first>.',
  agreeTwo: 'By pressing "{button}" you agree to the <first>{first}</first> and the <second>{second}</second>.',
  agreeThree: 'By pressing "{button}" you agree to the <first>{first}</first>, the <second>{second}</second> and the <third>{third}</third>.',
  privacy: "Our <privacy>Privacy Policy</privacy> explains what we do with your information.",

  // What a form answers. None of them says whether an address has an account.
  tooMany: "Too many attempts. Please wait a while and try again.",
  wentWrong: "Something went wrong. Please try again.",
  noMatch: "That email and password did not match.",
  codeWrong: "That code did not work. Check the app and try again.",
  passwordShort: "Use a password of at least 12 characters.",
  passwordLong: "That password is too long.",
  passwordLeaked: "This password has appeared in a data leak, so it is not safe. Please choose a different one.",
  emailWrong: "That email address does not look right.",
  nameWrong: "Your name must be 2 to 50 characters long.",
  sentAgain: "If that address has an account waiting to be confirmed, we have sent a new link.",
  resetSent: "If that address has an account, we have sent a link to choose a new password. It works for one hour.",

  // After a sign-in with Google or Facebook that did not work. {service} is "Google" or "Facebook".
  /** {switch} is the button's name on the Account page. */
  outsideSignInFirst: 'This email address already has an account. Please sign in the way you did before. Once you are in, you can switch on "{switch}" on your Account page.',
  /** {button} is filled with `facebook`. */
  outsideFacebookOnly: 'This email address already has an account that signs in with Facebook. Press "{button}", or use "Forgot password" to set a password for it.',
  outsideNeverConfirmed: 'This email address already has an account that was never confirmed. Use "Forgot password" to make it yours, then sign in.',
  outsideNoEmail: "Facebook gave us no email address for your account. Please sign up with your email address instead.",
  outsideNotConfirmed: "{service} says the email address of that account has not been confirmed. Confirm it with {service} first, or sign up with a password.",
  outsideFailed: "Signing in with {service} did not work. Please try again.",

  // Inside another app's built-in browser, where Google refuses a sign-in (plans/73-google-in-app-browsers.md).
  // "May not work", because the check reads a name and does not know what Google will answer.
  /** {app} is "Instagram" or "TikTok". */
  googleInside: "Google sign-in may not work inside {app}.",
  googleInsideUnknown: "Google sign-in may not work inside this app.",
  googleHowSignUp: 'Use your email above. Or open this page in Safari or Chrome: tap the ⋯ or share button on this screen and choose "Open in browser", or copy the link and paste it there.',
  /** It speaks to the person who joined with Google, and does not send her to "Forgot password?": that path would lose the page she was heading for. */
  googleHowSignIn: 'Sign in with your email above. If you joined with Google, open this page in Safari or Chrome: tap the ⋯ or share button on this screen and choose "Open in browser", or copy the link and paste it there.',
  copyLink: "Copy link",
  copied: "Copied",
  notCopied: "Could not copy. The link:",
  googleAnyway: "Try Google anyway",
} as const;

export type SignInWords = typeof SIGN_IN_WORDS;
