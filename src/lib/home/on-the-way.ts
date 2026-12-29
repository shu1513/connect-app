/**
 * Someone who is signing up or signing in on the way to a host's page (plans/147-sign-up-to-book.md): the screens in
 * between say whose call it is, and the time that was chosen. The website reads it from the address the person is
 * heading for (`next`), which the sign-up form, "Check your email" and the email's link already carry; the phone
 * apps hand the same over from her page.
 *
 * Plain rules, nothing of the server in them, and no import: the phone apps read this file too. What is read here
 * is only ever shown; her page decides what can be booked.
 */

/** The host's page someone is heading for: her handle and, when the address names one, the chosen start and length. */
export type BookingWay = { handle: string; start: string | null; minutes: number | null };

/** The longest call there is, in minutes: a length beyond it is no length. */
const LONGEST = 360;

/** A chosen time is shown only whole: a real moment that is still to come, with a real length. Anything else is no time. */
export function chosenWhole(start: unknown, length: unknown, now: Date): { start: string; minutes: number } | null {
  const minutes = typeof length === "number" ? length : typeof length === "string" && length !== "" ? Number(length) : NaN;
  const moment = new Date(typeof start === "string" ? start : "");
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > LONGEST || Number.isNaN(moment.getTime()) || moment.getTime() <= now.getTime()) return null;
  // The last moment a clock can name has no end half an hour later: writing that end would break the page.
  if (Number.isNaN(new Date(moment.getTime() + minutes * 60_000).getTime())) return null;
  return { start: moment.toISOString(), minutes };
}

/**
 * Null unless `next` is a host's own page (`/@<handle>`) or her "call now" page (`/@<handle>/now`). "Call now"
 * has no time to show.
 */
export function readBookingWay(next: string, now: Date): BookingWay | null {
  let url: URL;
  try {
    url = new URL(next, "http://here.invalid");
  } catch {
    return null;
  }
  const found = /^\/(?:@|h\/)([A-Za-z0-9_.-]+)(\/now)?$/.exec(url.pathname);
  if (url.origin !== "http://here.invalid" || !found) return null;
  const whole = found[2] ? null : chosenWhole(url.searchParams.get("start"), url.searchParams.get("length"), now);
  return { handle: found[1], start: whole?.start ?? null, minutes: whole?.minutes ?? null };
}

export const WAY_WORDS = {
  /** The founder, 18 December 2026: "sign up to book a call with {host name}". */
  signUp: "Sign up to book a call with {host}",
  signIn: "Sign in to book a call with {host}",
  /** "Check your email" on the website. The link signs the person in by itself, so nothing here says "then sign in". */
  checkEmail: "We have sent you an email. Open the link in it within one hour to confirm your address.",
  /** The same for someone who chose a time on a host's page. */
  checkEmailBooking: "We have sent you an email. Open the link in it within one hour to continue booking with {host}.",
  /**
   * Under a chosen time, for someone who is not signed in: straight to sign-up, with the way in for someone who has
   * an account under it. The founder's words of 19 December 2026: "book", and "Sign in" alone.
   */
  toBook: "Sign up to book this call",
  signInLink: "Sign in",
} as const;
