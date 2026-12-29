/**
 * Rules for a host's handle: the short address of their page, /@<handle>. (Until 28 December 2026 it was /h/<handle>; an old
 * address leads on to the new one, next.config.ts.)
 * Plain logic only, so it can be tested on its own.
 */
import { APP_NAME_IN_ADDRESSES } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;

/**
 * Handles nobody can take: they could be mistaken for the site itself. Compared without underscores.
 * The app's own name is on the list as it is today ("creatorblvd"), beside the name it had before.
 */
const OWN_NAME = APP_NAME_IN_ADDRESSES.replaceAll("-", "");
const BLOCKED = new Set(
  [
    OWN_NAME, `${OWN_NAME}app`,
    "about", "abuse", "account", "accounts", "admin", "administrator", "api", "app", "billing", "booking", "bookings",
    "call", "calls", "careers", "connect", "connectapp", "contact", "customer", "customers", "founder", "google",
    "help", "helpdesk", "home", "host", "hosts", "info", "instagram", "jobs", "legal", "livekit", "login", "logout",
    "me", "mod", "moderator", "news", "null", "official", "owner", "pay", "payment", "payments", "payout", "payouts",
    "press", "privacy", "refund", "refunds", "root", "safety", "security", "settings", "signin", "signup", "staff",
    "status", "stripe", "support", "system", "team", "terms", "test", "tiktok", "trust", "twitter", "undefined",
    "user", "users", "verified", "verify", "welcome", "www", "youtube",
    // The names of the site's own pages, and "signout" (the founder, 28 December 2026). A host's page is at
    // /@<handle>, so such a handle could never take a page over; it could only look like a part of the site.
    "calendar", "contacts", "contributions", "conversations", "copyright", "creator", "creators", "debts", "disputes",
    "followers", "following", "hosting", "identity", "language", "membership", "memberships", "message", "messages",
    "paused", "photo", "pictures", "posts", "proposals", "report", "rules", "search", "signout", "start",
    "suggestions", "tips", "unsubscribe",
    "checkemail", "facecheck", "forgotpassword", "moderation", "resetpassword", "trustandsafety", "verification",
  ],
);

/** What the person typed, tidied: no spaces around it, no leading @, small letters. */
export function tidyHandle(typed: string): string {
  return typed.trim().replace(/^@/, "").toLowerCase();
}

/**
 * The handle without underscores. Two handles with the same key count as the
 * same handle, so "kim_k" cannot sit next to "kimk".
 */
export function handleKey(handle: string): string {
  return handle.replace(/_/g, "");
}

/**
 * Says what is wrong with a tidied handle that someone wants to TAKE, or null when it is fine: its shape, and the
 * names nobody can take. Does not check whether it is taken.
 *
 * What is wrong comes back as a refusal that knows its sentence (the area "host-profile-refusals", plans/171, piece
 * 3d); its message is the English it always was. Many places only ask whether there is one.
 */
export function handleProblem(handle: string): Refusal | null {
  const shape = handleShapeProblem(handle);
  if (shape) return shape;
  // Nor one that holds the app's own name anywhere ("creatorblvd_support", "official_creatorblvd"): it would pass for the site's own staff.
  if (BLOCKED.has(handleKey(handle)) || handleKey(handle).includes(OWN_NAME)) return new Refusal(HOST_PROFILE_REFUSALS.handleTaken);
  return null;
}

/**
 * Says what is wrong with the SHAPE of a tidied handle (its length and its letters), or null when it could be one.
 * This is what an address is checked with before a host is looked up. A name on the blocked list still passes: the
 * list only stops a name being taken, so a host who took one before it was blocked keeps her page.
 */
export function handleShapeProblem(handle: string): Refusal | null {
  if (handle.length < HANDLE_MIN || handle.length > HANDLE_MAX) {
    return new Refusal(HOST_PROFILE_REFUSALS.handleLength, { min: HANDLE_MIN, max: HANDLE_MAX });
  }
  // Plain English letters and numbers, with single underscores between them. No other alphabets,
  // no look-alike or invisible characters.
  if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(handle)) {
    return new Refusal(HOST_PROFILE_REFUSALS.handleLetters);
  }
  if (handleKey(handle).length < HANDLE_MIN) return new Refusal(HOST_PROFILE_REFUSALS.handleTooFew, { min: HANDLE_MIN });
  return null;
}

/**
 * The address the field "My page's address" starts with (plans/181-steps-on-their-own-pages.md): made from her
 * display name, so that she only has to press "Continue". Small plain letters and numbers, words joined with "_"
 * ("Maya Lopez" gives "maya_lopez"); an accent is dropped ("José" gives "jose"). `count`: 1 for the name alone, 2
 * and up with that number at its end, for when the one before is taken.
 *
 * Null when no allowed handle comes of it: a name with fewer than three plain letters (one in another alphabet,
 * say), or one that nobody may take. She types her own then, as she can in any case.
 */
export function suggestedHandle(displayName: string, count = 1): string | null {
  const number = count > 1 ? String(count) : "";
  const plain = displayName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const handle = `${plain.slice(0, HANDLE_MAX - number.length).replace(/_+$/, "")}${number}`;
  return handleProblem(handle) ? null : handle;
}
