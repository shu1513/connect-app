/**
 * A browser built into another app (plans/73-google-in-app-browsers.md). A link in an Instagram or TikTok bio
 * opens inside that app, and Google refuses a sign-in that comes from there. The sign-in and sign-up pages read
 * the browser's name (the "User-Agent" line of the request) and show a note in the Google button's stead, under the
 * email form since plans/147-sign-up-to-book.md: what works there comes first.
 *
 * Plain rules, nothing of the server in them. The answer only ever decides what stands in the Google button's
 * place: the email form is never touched, and the note keeps a "Try Google anyway", so a wrong answer locks
 * nobody out (choice D).
 */

/** A built-in browser: the app's name when it is on the list, null for one that only a general mark gave away. */
export type InAppBrowser = { app: string | null };

/**
 * The marks the apps write into the name, in the order they are asked (choice B). Threads comes before Instagram
 * and Messenger before Facebook, because the later one's mark can stand in the earlier one's name too. "Messenger"
 * must begin a word: WeChat writes "MicroMessenger", and is not on the list.
 */
const APPS: readonly (readonly [app: string, mark: RegExp])[] = [
  ["Threads", /Barcelona/],
  ["Instagram", /Instagram/],
  ["Messenger", /\bMessenger|Orca-Android|FB_IAB\/MESSENGER/],
  ["Facebook", /FBAN\/|FBAV\/|FB_IAB/],
  ["TikTok", /musical_ly|trill_|BytedanceWebview|TikTok/],
  ["Snapchat", /Snapchat/],
  ["LinkedIn", /LinkedInApp/],
  ["Pinterest", /Pinterest/],
  ["X", /Twitter for iPhone/],
];

/** What Android itself writes for a browser built into an app. */
const ANDROID_BUILT_IN = /; wv\)/;
/** An iPhone or iPad. Safari, Chrome and Firefox there all carry "Safari/"; a bare built-in browser does not. */
const APPLE_PHONE = /\b(?:iPhone|iPad|iPod)\b.*AppleWebKit/;

/**
 * Null for an ordinary browser, and for no name at all. The app's own mark is looked for first, before anything
 * about "Safari/": TikTok on an iPhone can carry "Safari/" and is still TikTok's built-in browser.
 */
export function inAppBrowser(browser: string | null | undefined): InAppBrowser | null {
  const name = browser ?? "";
  for (const [app, mark] of APPS) if (mark.test(name)) return { app };
  if (ANDROID_BUILT_IN.test(name)) return { app: null };
  if (APPLE_PHONE.test(name) && !name.includes("Safari/")) return { app: null };
  return null;
}

const WAYS_OUT = 'tap the ⋯ or share button on this screen and choose "Open in browser", or copy the link and paste it there.';

/** The words on the note's two buttons, and what stands before the address when the browser refuses to copy. */
export const GOOGLE_NOTE_WORDS = {
  copy: "Copy link",
  notCopied: "Could not copy. The link:",
  anyway: "Try Google anyway",
} as const;

/**
 * The note's two sentences (choices C, G and H). "May not work", because the check reads a name and does not
 * know what Google will answer. The sign-in page speaks to the person who joined with Google, and does not
 * send her to "Forgot password?": that path would lose the page she was heading for.
 */
export function googleNote(found: InAppBrowser, page: "login" | "signup"): { lead: string; how: string } {
  return {
    lead: `Google sign-in may not work inside ${found.app ?? "this app"}.`,
    how:
      page === "signup"
        ? `Use your email above. Or open this page in Safari or Chrome: ${WAYS_OUT}`
        : `Sign in with your email above. If you joined with Google, open this page in Safari or Chrome: ${WAYS_OUT}`,
  };
}
