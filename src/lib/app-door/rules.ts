/**
 * The plain rules of the door for the phone app (plans/45-phone-apps/01-the-door.md): is this
 * request the app's, is this copy of the app too old, and may this person ask this address.
 * Plain logic with no database and no framework, so it can be tested on its own.
 */
import type { AppMemberships, RefusalCode } from "./types";

/** Every request of the app carries this header: the kind of phone and the app's version. */
export const APP_HEADER = "x-connect-app";

export type AppClient = { platform: "android" | "ios"; version: string };

type HeaderReader = { get(name: string): string | null };

/** Three numbers with dots, such as 1.0.0 or 12.4.31. Nothing else counts as a version. */
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;

/**
 * What the app says about itself, or null when the header is missing or not in the app's form
 * ("android 1.2.0"). It is only the app's word: it is used for "please update", never to decide
 * what somebody may do.
 */
export function readAppHeader(value: string | null): AppClient | null {
  if (!value) return null;
  const [platform, version, ...more] = value.trim().split(" ");
  if (more.length > 0 || (platform !== "android" && platform !== "ios") || !VERSION.test(version ?? "")) return null;
  return { platform, version };
}

/**
 * Whether a request came in the app's way.
 *
 * The protection is the header itself: a form or a link on another website cannot add a header,
 * and a script on another website may only add one if this server allows it first, which it
 * never does for these addresses. As a second lock, a request that carries a browser's own marks
 * is refused: every current browser adds them, a page cannot remove them, and an app sends none.
 * (A browser's marks can be missing, an old browser's for one, so they are never the only lock.)
 */
export function comesTheAppsWay(headers: HeaderReader): AppClient | null {
  if (headers.get("sec-fetch-site") !== null || headers.get("sec-fetch-mode") !== null || headers.get("sec-fetch-dest") !== null) return null;
  return readAppHeader(headers.get(APP_HEADER));
}

/**
 * The header in which the app hands over its sign-in: what the login tool's kit for phones keeps
 * in the phone's secure store, sent by the app's own code with each request.
 *
 * An address for the app reads the sign-in from here and from nowhere else. In particular it
 * never looks at a browser's cookie. A browser sends its cookie by itself, and a page on our own
 * site (or, in an old browser, a page anywhere that got a header through) could otherwise ask an
 * app address in a logged-in person's name. A page cannot read the login cookie (it is hidden from
 * scripts), so it has nothing to put in this header.
 */
/**
 * The mark in which the app says the languages of its phone, in the owner's order of preference, written as a
 * browser writes "Accept-Language": "de-CH,de,en" (plans/171-the-app-in-your-language.md). A mark of its own: the
 * app's first mark, APP_HEADER, keeps its form, so a copy of the app from before this plan is read as before. Such
 * a copy sends no language, gets English, and changes nothing about the language its owner's account keeps.
 */
export const LANGUAGE_HEADER = "x-connect-language";

export const SIGN_IN_HEADER = "x-connect-signin";

/**
 * The sign-in the app handed over, in the form the login tool reads (name=value pairs), or null
 * when there is none or it is not in that form. Whether it is a real, living login is the login
 * tool's to say; this only keeps out what could not be one.
 */
export function signInFrom(headers: HeaderReader): string | null {
  const value = headers.get(SIGN_IN_HEADER);
  if (!value || value.length > 4096) return null;
  // Printable characters only, and at least one name=value pair: nothing that could start a new header line.
  if (!/^[\x21-\x7e]+=[\x20-\x7e]*$/.test(value)) return null;
  return value;
}

/**
 * Whether a copy of the app is older than the oldest one still allowed. With no oldest version
 * set, or one that is not a version, nothing is too old: a slip of the founder's hand in that
 * field must never lock every phone out.
 */
export function isTooOld(version: string, oldestAllowed: string): boolean {
  if (!VERSION.test(oldestAllowed) || !VERSION.test(version)) return false;
  const have = version.split(".").map(Number);
  const need = oldestAllowed.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (have[i] !== need[i]) return have[i] < need[i];
  }
  return false;
}

/**
 * Whom an address is for, as its page on the website decides it:
 * - "anyone": logged in or not (the opening question; search; a host's public page);
 * - "confirmed": logged in with a confirmed email address, even before "18 and terms"
 *   (only the address that records "18 and terms" itself);
 * - "member": the full gate of the website's getUser(): everything private;
 * - "active": the full gate, and not paused: anything that starts or joins something.
 */
export type Who = "anyone" | "confirmed" | "member" | "active";

/** Where an account stands. A closed account has no login left, so it never gets this far as a person. */
export type Standing = { emailVerified: boolean; welcomed: boolean; closed: boolean; paused: boolean };

/** Why this person may not ask an address meant for `who`; null when they may. */
export function whyNot(who: Who, person: Standing | null): RefusalCode | null {
  if (who === "anyone") return null;
  // A closed account is answered exactly like nobody: the app never learns that an account was closed.
  if (!person || person.closed) return "not_signed_in";
  if (!person.emailVerified) return "confirm_email";
  if (who === "confirmed") return null;
  if (!person.welcomed) return "welcome_needed";
  if (who === "active" && person.paused) return "paused";
  return null;
}

/**
 * The header in which the server tells the app how many seconds it may keep a picture in its own
 * memory. Only ever sent with a photo anyone may see. (The answer itself always says "do not
 * store", so that nothing on the way, and nothing of the phone's own, keeps it.)
 */
export const KEEP_HEADER = "x-connect-keep";
/** How long the app may keep a photo anyone may see: five minutes. */
export const OPEN_PHOTO_SECONDS = 300;

/**
 * What an app can ask to do with a membership (plans/45-phone-apps/13-memberships.md, decision 1):
 * - "see": a person's own memberships, and one of them with its months and receipts;
 * - "cancel": cancelling it, in each way that applies ("at the end of the month", "now", "within 14 days");
 * - "book_paid": booking a call from a month whose money has been taken;
 * - "decline_offer": "No thanks" to a host's offer of other terms (nothing is paid, the membership stops at the month's end);
 * - "book_held": a booking that would take the money of a month that is only held so far;
 * - "invitation": being shown a host's invitation;
 * - "join", "resume": agreeing to pay monthly, for the first time or again after a pause;
 * - "pay": handing a month's payment to the card sheet (the first month's card step, paying a month that
 *   did not go through), and asking afterwards what became of it;
 * - "keep": switching the renewal back on;
 * - "accept_offer": accepting a host's offer of other terms that are paid for, cheaper ones included.
 *
 * And for a host, with her own membership and her members (plans/45-phone-apps/13b-a-hosts-memberships.md,
 * decision 2 as changed):
 * - "host_see": seeing how her offer stands, and her members;
 * - "host_stop": pausing a member ("Pause after this month", "Pause now") and "End membership":
 *   each can only ever stop a payment;
 * - "host_sell": everything that sets or brings back what members pay: seeing what a change to her
 *   offer does and saving it, "Undo" of her own pause, and taking back an offer of less time.
 */
export type MembershipStep = "see" | "cancel" | "book_paid" | "decline_offer" | "book_held" | "invitation" | "join" | "resume" | "pay" | "keep" | "accept_offer" | "host_see" | "host_stop" | "host_sell";

/** What never leads to a payment, and what an app may do in the middle position on top of seeing and cancelling. */
const ALWAYS: readonly MembershipStep[] = ["see", "cancel", "host_see", "host_stop"];
const WITHOUT_BUYING: readonly MembershipStep[] = ["book_paid", "decline_offer"];

/**
 * THE one rule for "may a phone app do this membership step, as the apps' switch stands?"
 * (plans/45-phone-apps/13-memberships.md, decisions 1 and 2). Every membership address of the app
 * asks it before it does anything, and what the app is shown is filtered by it too; but hiding is
 * never the protection: the refusal here is.
 *
 * - "on": everything.
 * - "use_only" (on, but nothing is bought in the app): seeing, cancelling, booking from time that
 *   is already paid, and "No thanks" to an offer. Nothing that takes, starts or brings back a
 *   monthly payment: not joining, paying, resuming, switching the renewal back on, accepting new
 *   terms, nor a booking that would take a held month's money. No invitation is shown.
 * - "off": seeing one's own membership and cancelling it, and nothing else. A person whose
 *   membership renews must never be left without the way to stop it because a switch was turned.
 *
 * A host is on the other side of the same promise: in every position she sees her members and can
 * stop taking payments from each of them (pause, end). What sets or brings back what members pay
 * ("host_sell") is for "on" alone.
 *
 * `position` is the apps' switch with the website's own memberships switch already ruled in
 * (start.ts, switchesForApps). A position this code does not know counts as "off".
 */
export function mayInApp(position: AppMemberships, step: MembershipStep): boolean {
  if (ALWAYS.includes(step)) return true;
  if (position === "on") return true;
  if (position === "use_only") return WITHOUT_BUYING.includes(step);
  return false;
}

/** How strict a position is: a higher number allows less. For "is this turn of the switch a turn to a stricter position?" */
const STRICTNESS: Record<AppMemberships, number> = { on: 0, use_only: 1, off: 2 };
export function isStricter(from: AppMemberships, to: AppMemberships): boolean {
  return (STRICTNESS[to] ?? 2) > (STRICTNESS[from] ?? 2);
}

/**
 * The first version of the app that knows a host's short text posts (plans/144-text-posts-by-hosts.md, part 4).
 * An older copy accepts only video cards, and throws its whole home answer away when one card is something else:
 * so text posts are only sent to a copy that names this version or a later one. It decides what is SENT, never
 * what a person may do: posting, deleting and reporting are decided by who is signed in.
 */
export const TEXT_POSTS_FROM = "1.1.0";
export const knowsTextPosts = (client: AppClient): boolean => VERSION.test(client.version) && !isTooOld(client.version, TEXT_POSTS_FROM);

/**
 * The first version of the app that knows a host's own money (plans/182-a-hosts-own-currency.md, part 14). An older
 * copy writes every amount of a host's own screens with a plain "$" and adds the cents of two moneys into one sum.
 * So the gate (gate.ts) asks such a copy to update, and only where it is the copy of a host with another money
 * than US dollars. A copy whose version cannot be read counts as an older one.
 */
export const MONEYS_FROM = "1.2.0";
export const knowsMoneys = (client: AppClient): boolean => VERSION.test(client.version) && !isTooOld(client.version, MONEYS_FROM);
