import { chosenWhole } from "../../../src/lib/home/on-the-way";

/**
 * Where someone who was only looking wanted to go on (plans/45-phone-apps/06-asking-for-a-call.md).
 * A visitor who picks a time on a host's page is sent to sign up or sign in; once they are in, the app opens
 * that host's page again with that time chosen (plans/147-sign-up-to-book.md), so they need not look for her,
 * or for the time, a second time.
 *
 * Only ever a host's page, which anyone may open, and a time on it; never a booking or anything of a person's own.
 * Kept in the app's memory only, for a short while, and used once.
 */
const KEEP_MS = 30 * 60_000;

/** The time that was chosen on her page, if one was: its start and its length. */
export type ChosenTime = { start: string; minutes: number };

let wanted: { handle: string; name: string; chosen: ChosenTime | null; at: number } | null = null;

/** `name`: her name as her page showed it, for the headings of the screens in between. It comes from the server's page, never from a link. */
export function rememberHostPage(handle: string, name: string, chosen: { start: string; minutes: number | null } | null = null, now = Date.now()): void {
  wanted = /^[A-Za-z0-9_-]+$/.test(handle) ? { handle, name, chosen: chosen ? chosenWhole(chosen.start, chosen.minutes, new Date(now)) : null, at: now } : null;
}

/** Someone starts signing in or signing up from the app's first screen, not from a host's page: nothing is wanted any more. */
export function forgetHostPage(): void {
  wanted = null;
}

const still = (now: number) => (wanted && now - wanted.at >= 0 && now - wanted.at < KEEP_MS ? wanted : null);
const whole = (chosen: ChosenTime | null, now: number) => chosen && chosenWhole(chosen.start, chosen.minutes, new Date(now));

/** Whose call the person is signing up or signing in for, to say so on those screens. Looking does not use it up. */
export function wantedHostPage(now = Date.now()): { name: string; chosen: ChosenTime | null } | null {
  const found = still(now);
  return found ? { name: found.name, chosen: whole(found.chosen, now) } : null;
}

/** The host's page to open, once, with the time that was chosen there if it is still to come; null when there is none, or it was noted too long ago. */
export function takeHostPage(now = Date.now()): { handle: string; chosen: ChosenTime | null } | null {
  const found = still(now);
  wanted = null;
  return found ? { handle: found.handle, chosen: whole(found.chosen, now) } : null;
}
