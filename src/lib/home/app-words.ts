/**
 * What only the phone apps say (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1c): the
 * sentences of their own screens that the website does not have. A sentence the website has too is read from
 * the website's own list (./sign-in-words.ts, ./welcome-words.ts, ./frame-words.ts), so the two say it alike
 * in every language.
 *
 * Moved so far: opening the app, the signed-out screens, the "18 and terms" step, the Account screen, the
 * small pieces every screen is made of ("Try again", "Back"), and the names of the places at the bottom. The
 * other screens move with their parts of the plan, as the website's pages do.
 *
 * In this folder, importing nothing, because the phone app reads it (mobile/metro.config.js).
 */
export const APP_WORDS = {
  // Opening the app, and what every screen is made of.
  opening: "Opening {app}…",
  unreachable: "Cannot reach {app}. Check your connection and try again.",
  oneMoment: "One moment…",
  tryAgain: "Try again",
  back: "Back",
  notInAppStore: "The new version is not in the App Store yet.",
  notInGooglePlay: "The new version is not in Google Play yet.",
  openAppStore: "Open the App Store",
  openGooglePlay: "Open Google Play",
  signedOutHere: "You were signed out on this phone. Please sign in again.",
  nothingSent: "You are no longer signed in on this phone. Nothing was sent. Please sign in again.",
  phoneWrong: "Something went wrong on this phone. Please try again.",
  phoneRestart: "Something went wrong on this phone. Please close the app, open it again, and try once more.",
  notKnown: "We could not tell whether that was saved. Look at what the screen shows now.",
  signOutFailed: "Signing out did not work on this phone. Please try again.",

  // A paused account, on the home screen and the Account screen. Never the reason itself.
  paused: [
    "Your account is paused. You can still look at your calls, cancel a request or a call, and report or block someone. You cannot book, host or join calls.",
    "The reason is in the email we sent you when your account was paused, and on the {app} website.",
    "If you think this is a mistake, write to {supportEmail}.",
  ],

  // The first screen.
  lead: "Go from following to talking.",
  what: "Private one-on-one video calls with the people you follow.",
  lookFirst: "Look for a host first",
  becomeHost: "Become a host",

  // Signing in, and its second step.
  joinedOutside: 'Joined on the website with Google or Facebook? Use "{forgot}" once to set a password for the app.',
  codeTitle: "One more step",
  codeLead: "Enter the 6-digit code from your authenticator app, or one of your backup codes.",
  codeRanOut: "That took too long. Please sign in again.",
  codeTooMany: "Too many codes did not work. Please sign in again.",

  // Creating an account, and "check your email".
  emailMissing: "Please enter your email address.",
  passwordAtLeast: "Use a password of at least {n} characters.",
  termsNext: "Next, we will ask you to confirm that you are 18 or older and that you accept the terms.",
  unconfirmed: "Your password was right, but this address is not confirmed yet. We have sent you a new link.",
  sentTo: "We sent a link to {email}. Open it on this phone to confirm your address.",
  sentLink: "We sent you a link. Open it on this phone to confirm your address.",
  thenSignIn: "Then come back here and sign in with your password.",
  confirmedSignIn: "I have confirmed it: sign in",
  otherAddress: "Use a different address",
  thenNewPassword: "Choose your new password on the page the link opens. Then come back here and sign in with it.",

  // The "18 and terms" step.
  stillHere: 'That is done. Press "{button}" to carry on.',

  // The Account screen.
  account: "Account",
  changeZone: "Change my time zone",
  closeList: "Close the list",
  notNow: "Not now",
  following: "Hosts I follow",
  contacts: "People I have talked to",
  memberships: "My memberships",
  cards: "My cards",
  hosting: "Hosting",
  hostMembership: "Hosting: my membership",
  version: "App version {version}.",

  // The places at the bottom of the app (plans/171, part 2, piece 2b). "Home" and "Messages" are the top bar's
  // own words on the website (./frame-words.ts), "Account" is the screen's name above, and "My calls" is the list's
  // own name (the area "call", `myCalls`; plans/177-automatic-refund-row-and-my-calls.md, part 2: it read "Calls").
  /** The place's name, not the button that starts a search. */
  placeSearch: "Search",
  /** Said on the home screen when the "Messages" place is taken away while the app is open. */
  messagesOff: "Messages are not available in the app right now.",
} as const;

export type AppWords = typeof APP_WORDS;
