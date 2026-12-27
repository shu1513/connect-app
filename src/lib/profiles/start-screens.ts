/**
 * Which screen the page `/start` shows (plans/181-steps-on-their-own-pages.md): steps 2 and 3 of starting out, on
 * small screens of their own, away from the Hosting page. Plain logic only, so it can be tested on its own.
 *
 * The screen is worked out from what she has done already, so she can leave and is put where she left off:
 * no profile yet, "Set up my profile" and "My price" (one form in two parts); a profile and no hours, "My available
 * hours"; hours and no account that counts, "Connect one account"; all of that and step 3 open, "Verify who I am
 * and set up payouts". Someone who has finished, or whom these screens cannot help, belongs on the Hosting page.
 *
 * Her hours come right after her price, and connecting an account last (the founder, 27 December 2026: "selecting
 * prices and selecting available hours should be right next to each other"). Before that the account came first.
 */
import { needsPayouts, type StartFacts } from "@/lib/home/hosting-frame-words";

/** The screens, in their order. "profile" and "price" are the two parts of the one profile form. */
export const START_SCREENS = ["profile", "price", "hours", "account", "verify"] as const;
export type StartScreen = (typeof START_SCREENS)[number];

export type StartScreenFacts = StartFacts & {
  /** A change of country is under way (plans/83): it is finished on the Hosting page. */
  moving: boolean;
  /** At least one of Instagram, YouTube and TikTok can be connected by signing in. */
  canConnect: boolean;
};

/** The screen she has not done yet, or "hosting" when these screens have nothing for her. */
export function nextStartScreen(facts: StartScreenFacts): StartScreen | "hosting" {
  // A declined or suspended page is changed by staff only, an age under 18 by a new check, a move on the Hosting
  // page: the Hosting page says which it is.
  if (facts.status === "declined" || facts.status === "suspended" || facts.underage || facts.moving) return "hosting";
  if (facts.status === null) return "profile";
  if (!facts.hasHours) return "hours";
  if (!facts.proven) return facts.canConnect ? "account" : "hosting";
  if (!facts.identityPassed || (needsPayouts(facts) && !facts.payoutsReady)) return "verify";
  return "hosting";
}

/**
 * The screen to show. `asked`: the screen a "Back" link named (`?at=`). It is shown only when she has reached it:
 * a screen before the one she is on. Before her profile is made there is nothing to go back to but the form's own
 * first part, which the form does itself.
 */
export function startScreen(facts: StartScreenFacts, asked?: string): StartScreen | "hosting" {
  const next = nextStartScreen(facts);
  if (next === "hosting" || facts.status === null) return next;
  const at = START_SCREENS.indexOf(asked as StartScreen);
  // (No "Connect one account" to go back to while no network can be connected.)
  if (at < 0 || at >= START_SCREENS.indexOf(next) || (asked === "account" && !facts.canConnect)) return next;
  return START_SCREENS[at];
}

/** Where "Back" on a screen leads, or null on the first one. (Between the form's two parts the form goes back itself.) */
export function backFrom(screen: StartScreen, facts: { canConnect: boolean }): StartScreen | null {
  if (screen === "hours") return "price";
  if (screen === "account") return "hours";
  if (screen === "verify") return facts.canConnect ? "account" : "hours";
  return null;
}

/** The address of a screen of `/start`. */
export const startAddress = (screen?: StartScreen): string => (screen ? `/start?at=${screen}` : "/start");

/**
 * The screen a sign-in at Instagram, YouTube or TikTok comes back to when it was started on `/start`. With one
 * proven account more than before: none named, which is the screen she has not done yet. Otherwise "Connect one
 * account" again, also when another account of hers already counts: the sign-in she just tried did not go through.
 */
export function screenAfterSignIn(provenBefore: number, provenAfter: number): StartScreen | undefined {
  return provenAfter > provenBefore ? undefined : "account";
}
