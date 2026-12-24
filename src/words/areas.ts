/**
 * The areas: which object of English sentences belongs to which translation file
 * (plans/171-the-app-in-your-language.md). `account` here means `src/words/<language>/account.json`.
 *
 * An area is added here in the same change that makes its sentences translatable. The server asks
 * for an area's sentences by its name through `words`, so a name and its English object can never
 * be paired wrongly at one of the many places that use them; and `npm run words:waiting` walks
 * this list to say what a round of translating has to write.
 *
 * An object listed here holds sentences and nothing else that is text: every text in it is handed
 * out for translating. A word the code itself reads (a key such as "recording", a state's name)
 * is kept out of it, or it would come back as "Aufnahme" and the code would no longer know it.
 *
 * For the server only (it reads the disk through src/lib/words.ts): never import it from a file
 * that runs in a browser or in the phone app.
 */
import { ACCOUNT_WEB_WORDS } from "@/lib/account/account-web-words";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { DOOR_WORDS } from "@/lib/app-door/door-words";
import { APP_WORDS } from "@/lib/home/app-words";
import { FACEBOOK_WORDS } from "@/lib/facebook-sign-in";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import type { Language } from "@/lib/home/languages";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { WAY_WORDS } from "@/lib/home/on-the-way";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { WELCOME_WORDS } from "@/lib/home/welcome-words";
import { SIGN_IN_EMAILS } from "@/lib/sign-in-emails";
import { wordsIn } from "@/lib/words";

export const AREAS = {
  /** The account page, as the website and the phone apps both say it. */
  account: ACCOUNT_WORDS,
  /** What only the website's account page says: memberships, projects, tips. */
  "account-web": ACCOUNT_WEB_WORDS,
  /** What only the phone apps say, on their own screens (the website never reads this area; the apps carry its files with them). */
  app: APP_WORDS,
  /** What the door for the phone apps says when it refuses a request. */
  door: DOOR_WORDS,
  /** "Also sign in with Facebook", on the account page. */
  facebook: FACEBOOK_WORDS,
  /** The foot of every page. */
  frame: FRAME_WORDS,
  /** "45 minutes", "1 hour 30 minutes". */
  lengths: LENGTH_WORDS,
  /** Someone who chose a time on a host's page and is not signed in. */
  "on-the-way": WAY_WORDS,
  /** Sign up, sign in, forgot and new password, "check your email". */
  "sign-in": SIGN_IN_WORDS,
  /** The three emails of signing up and signing in. */
  "sign-in-emails": SIGN_IN_EMAILS,
  /** The last step of signing up, and "we have updated our terms". */
  welcome: WELCOME_WORDS,
} as const satisfies Record<string, unknown>;

export type Area = keyof typeof AREAS;

/** The sentences of an area in a language: English where a sentence has no translation that is up to date. */
export function words<Name extends Area>(language: Language, area: Name): (typeof AREAS)[Name] {
  return wordsIn(language, area, AREAS[area]);
}
