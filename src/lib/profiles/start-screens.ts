/**
 * Which screen the page `/start` shows (plans/181-steps-on-their-own-pages.md): steps 2 and 3 of starting out, on
 * small screens of their own, away from the Hosting page. Plain logic only, so it can be tested on its own.
 *
 * The screen is worked out from what she has done already, so she can leave and is put where she left off:
 * no profile yet, "Set up my profile" and "My price" (one form in two parts); a profile and no hours, "My available
 * hours"; hours and no account that counts, "Connect one of my accounts"; all of that and step 3 open, "Verify who
 * I am and set up payouts". Someone who has finished, or whom these screens cannot help, belongs on the Hosting page.
 *
 * "My page is live" ends step 2 (the founder, 27 December 2026: "after they finish step 2, we should right there
 * give them the link of their one-pager"). It is never the screen she "has not done yet": she is led to it when
 * the last thing of step 2 is done, and it shows only while her page is public and step 3 is still open.
 *
 * Her hours come right after her price, and connecting an account last (the founder, 27 December 2026: "selecting
 * prices and selecting available hours should be right next to each other"). Before that the account came first.
 */
import { needsPayouts, type StartFacts } from "@/lib/home/hosting-frame-words";

/** The screens, in their order. "profile" and "price" are the two parts of the one profile form. */
export const START_SCREENS = ["profile", "price", "hours", "account", "live", "verify"] as const;
export type StartScreen = (typeof START_SCREENS)[number];

export type StartScreenFacts = StartFacts & {
  /** A change of country is under way (plans/83): it is finished on the Hosting page. */
  moving: boolean;
  /** At least one of Instagram, YouTube and TikTok can be connected by signing in. */
  canConnect: boolean;
  /** Her page is public: approved and not hidden. Only "My page is live" asks. */
  pageLive?: boolean;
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
  // (No "Connect one of my accounts" to go back to while no network can be connected; no "My page is live" while it is not.)
  if (at < 0 || at >= START_SCREENS.indexOf(next) || (asked === "account" && !facts.canConnect) || (asked === "live" && !facts.pageLive)) return next;
  return START_SCREENS[at];
}

/** Where "Back" on a screen leads, or null on the first one. (Between the form's two parts the form goes back itself.) */
export function backFrom(screen: StartScreen, facts: { canConnect: boolean }): StartScreen | null {
  if (screen === "hours") return "price";
  if (screen === "account") return "hours";
  // ("My page is live" is passed on the way forward only: "Back" from step 3 leads past it.)
  if (screen === "live" || screen === "verify") return facts.canConnect ? "account" : "hours";
  return null;
}

/** The address of a screen of `/start`. */
export const startAddress = (screen?: StartScreen): string => (screen ? `/start?at=${screen}` : "/start");

/**
 * The screen a sign-in at Instagram, YouTube or TikTok comes back to when it was started on `/start`. With one
 * proven account more than before: "My page is live", which shows the screen she has not done yet instead while her
 * page is not public or something of step 2 is still missing. Otherwise "Connect one of my accounts" again, also
 * when another account of hers already counts: the sign-in she just tried did not go through.
 */
export function screenAfterSignIn(provenBefore: number, provenAfter: number): StartScreen {
  return provenAfter > provenBefore ? "live" : "account";
}
