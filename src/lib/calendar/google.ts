/**
 * "Connect Google Calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): everything that
 * knows Google. The settings and the switch, where a person is sent, and the few requests: swap the code Google
 * sends back for the keys, get a fresh short key from the lasting one, make our own calendar, and add, move and
 * remove an entry. Plain web requests, with no package.
 *
 * We ask Google for one permission, the narrowest that does the job: to make a calendar of our own in the
 * person's Google Calendar and to write there. Nothing is ever read from anybody's calendar, and no request here
 * reads one.
 *
 * GOOGLE'S ADDRESSES AND ANSWERS WERE WRITTEN FROM MEMORY on 17 December 2026, not read on Google's pages, and
 * were not tried with a real Google account on the day this was built. They are in this file and nowhere else:
 * if Google wants something another way, this is the one place to change.
 *
 * Our secret travels in the body of a request and a key in a header, never in an address. No key is ever logged,
 * and nothing Google wrote is logged either: only one of a fixed list of short reasons.
 */
import { createHash } from "node:crypto";
import { APP_NAME } from "@/lib/home/app-name";
import { calendarKeySecret } from "./key-lock";
import { form, notDone, send, siteOrigin, standInOf, switchedOnFor, text, withKey } from "./outside";

/** The one permission asked for. Google's own words for it: "Make secondary Google calendars, and see, create, change, and delete events on them." */
export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
/** Where Google sends the person back to. Registered with Google, so it never changes with the request. */
export const GOOGLE_CALENDAR_RETURN_PATH = "/api/calendar/google/return";
/** The cookie that remembers who started on the website. Sent only to the two addresses of this part. */
export const GOOGLE_CALENDAR_COOKIE = "connect_calendar_google";
export const GOOGLE_CALENDAR_COOKIE_PATH = "/api/calendar/google";

/** Google's three addresses: its screen, where keys are handed out, and the calendar service. */
const GOOGLE = { screen: "https://accounts.google.com", keys: "https://oauth2.googleapis.com", calendar: "https://www.googleapis.com" };

export type GoogleCalendarSettings = {
  clientId: string;
  clientSecret: string;
  /** The one return address, built from the site's own setting and never from a request. */
  returnUrl: string;
  /** Where Google is reached. Google's own addresses, except in a check (below). */
  at: { screen: string; keys: string; calendar: string };
};

/** Where Google is reached: its own addresses; a check script's stand-in; or null (the feature is off: outside.ts). */
function reached(): GoogleCalendarSettings["at"] | null {
  const standIn = standInOf(process.env.GOOGLE_CALENDAR_STAND_IN);
  if (standIn === "none") return GOOGLE;
  return standIn ? { screen: standIn, keys: standIn, calendar: standIn } : null;
}

/**
 * What connecting and writing need, or null while something is missing: the two keys of "Sign in with Google"
 * (the same ones are used), the secret that locks the stored keys, and the site's own address as a plain https
 * address (http only for "localhost", for a try on one's own computer).
 *
 * This is NOT the switch. The helper's round asks only this, so a person who is connected keeps being served
 * when connecting is closed to new people again: switching off never strands entries in anybody's calendar.
 * Whether connecting is offered to a person is `calendarConnectOpenFor`.
 */
export function googleCalendarSettings(): GoogleCalendarSettings | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const site = siteOrigin();
  const at = reached();
  // The secret that signs the note of who started, and the one that locks the stored keys, are read where they are used (services.ts).
  if (!clientId || !clientSecret || !process.env.BETTER_AUTH_SECRET || !calendarKeySecret() || !site || !at) return null;
  // Built from the tidied address. This exact address is the one to register with Google.
  return { clientId, clientSecret, returnUrl: `${site}${GOOGLE_CALENDAR_RETURN_PATH}`, at };
}

/**
 * Is connecting a calendar open for this person? The one question everything asks: the Account page, the phone
 * app's answer, the address that starts connecting, and the line in a host's short email.
 *
 *   - `GOOGLE_CALENDAR=on`: open for everybody. Set only after Google's yes (decision 2 of the plan's overview).
 *   - `GOOGLE_CALENDAR_TESTERS`: account email addresses, separated by commas, of the few named people who may
 *     try it while the switch is off.
 *
 * With neither, or while a setting above is missing, nothing of this part shows anywhere.
 */
export function calendarConnectOpenFor(email: string): boolean {
  return googleCalendarSettings() !== null && switchedOnFor(email, process.env.GOOGLE_CALENDAR, process.env.GOOGLE_CALENDAR_TESTERS);
}

/**
 * The address at Google the person is sent to. `state` comes back to us unchanged.
 *
 * "offline": Google gives a lasting key only to an app that says it works while the person is away. "consent":
 * Google shows its screen again each time, which is what makes it hand out a lasting key each time. The
 * permissions the person gave us for other things (sign-in, YouTube) are not asked for along with it.
 */
export function googleCalendarLoginUrl(input: { settings: GoogleCalendarSettings; state: string }): string {
  const url = new URL(`${input.settings.at.screen}/o/oauth2/v2/auth`);
  url.searchParams.set("client_id", input.settings.clientId);
  url.searchParams.set("redirect_uri", input.settings.returnUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_CALENDAR_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", input.state);
  return url.toString();
}

/**
 * The number of one person's entry of one call at Google. Google lets the sender choose it (5 to 1024 characters,
 * only the letters a to v and digits), so it is made from the call and the person: a request that is repeated
 * after a lost answer cannot make a second entry, because Google refuses a number it already has.
 */
export const googleEntryId = (callId: string, userId: string): string => createHash("sha256").update(`calendar-entry:${callId}:${userId}`).digest("hex");

/** What an entry says (rule 6 of the plan's overview). Nothing about money, and nobody's address. */
export type GoogleEntry = { id: string; title: string; /** The one sentence of the entry, in the language the title is in (./entry-words.ts). */ sentence: string; startsAt: Date; endsAt: Date; /** The web address of the call's page. */ page: string };

/** A moment in world time, so Google shows it in the person's own time zone. */
const moment = (at: Date) => ({ dateTime: at.toISOString() });

/** An entry as Google is sent it. It has no guest: Google invites nobody, and the other person's address is never in it. */
export const googleEntryBody = (entry: GoogleEntry) => ({
  id: entry.id,
  summary: entry.title,
  // The address stands under the sentence too, as in the emails' file.
  description: `${entry.sentence}\n${entry.page}`,
  location: entry.page,
  start: moment(entry.startsAt),
  end: moment(entry.endsAt),
});

// ---------------------------------------------------------------------------
// The requests
// ---------------------------------------------------------------------------

/** Why a request to Google came to nothing, as one of a fixed list. These, and nothing Google wrote, are what is logged. */
export type GoogleProblem = "no answer" | "an answer that could not be read" | "the code was not accepted" | "permission missing" | "no lasting key";

/**
 * Swaps the one-time code for the two keys: the lasting one, which is kept (locked), and a short one that works
 * for about an hour and is kept nowhere.
 */
export async function swapGoogleCode(code: string, settings: GoogleCalendarSettings): Promise<{ kind: "keys"; lastingKey: string; shortKey: string } | { kind: "failed"; reason: GoogleProblem }> {
  const answer = await send(`${settings.at.keys}/token`, {
    method: "POST",
    headers: form,
    body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, code, grant_type: "authorization_code", redirect_uri: settings.returnUrl }).toString(),
  });
  if (!answer) return { kind: "failed", reason: "no answer" };
  if (answer.status !== 200 || answer.body.error !== undefined) return { kind: "failed", reason: "the code was not accepted" };
  const shortKey = text(answer.body.access_token);
  if (!shortKey) return { kind: "failed", reason: "an answer that could not be read" };
  // Google names the permissions that came with the key. A key without ours is of no use.
  if (typeof answer.body.scope === "string" && !answer.body.scope.split(/\s+/).includes(GOOGLE_CALENDAR_SCOPE)) return { kind: "failed", reason: "permission missing" };
  const lastingKey = text(answer.body.refresh_token);
  return lastingKey ? { kind: "keys", lastingKey, shortKey } : { kind: "failed", reason: "no lasting key" };
}

/**
 * A fresh short key from the lasting one. "refused": Google no longer takes the lasting key (the person took the
 * permission away, or Google ended it). Google says so with status 400 and "invalid_grant", and that answer alone
 * means it. Anything else is "failed": try again next round.
 */
export async function freshGoogleKey(lastingKey: string, settings: GoogleCalendarSettings): Promise<{ kind: "key"; shortKey: string } | { kind: "refused" } | { kind: "failed" }> {
  const answer = await send(`${settings.at.keys}/token`, {
    method: "POST",
    headers: form,
    body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, refresh_token: lastingKey, grant_type: "refresh_token" }).toString(),
  });
  if (!answer) return { kind: "failed" };
  if (answer.status === 400 && answer.body.error === "invalid_grant") return { kind: "refused" };
  const shortKey = answer.status === 200 ? text(answer.body.access_token) : null;
  return shortKey ? { kind: "key", shortKey } : { kind: "failed" };
}

/** Makes our own calendar in the person's Google Calendar, named as the app is. Its number, or null. */
export async function makeGoogleCalendar(shortKey: string, settings: GoogleCalendarSettings): Promise<string | null> {
  const answer = await send(`${settings.at.calendar}/calendar/v3/calendars`, { method: "POST", headers: withKey(shortKey), body: JSON.stringify({ summary: APP_NAME }) });
  return answer?.status === 200 ? text(answer.body.id) : null;
}

const entriesOf = (settings: GoogleCalendarSettings, calendarId: string) => `${settings.at.calendar}/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;

/**
 * Adds an entry. "exists" (409): Google has that number already, because the same request went through before
 * and its answer was lost; the entry may still hold an older time, so the caller sets its time. "no_calendar"
 * (404): our calendar is gone at Google.
 */
export async function writeGoogleEntry(shortKey: string, settings: GoogleCalendarSettings, calendarId: string, entry: GoogleEntry): Promise<"written" | "exists" | "no_calendar" | "refused" | "failed"> {
  const answer = await send(entriesOf(settings, calendarId), { method: "POST", headers: withKey(shortKey), body: JSON.stringify(googleEntryBody(entry)) });
  if (answer?.status === 200) return "written";
  if (answer?.status === 409) return "exists";
  return answer?.status === 404 ? "no_calendar" : notDone(answer);
}

/** Moves an entry to another time. "gone" (404 or 410): the person deleted the entry themselves; it is not put back. */
export async function moveGoogleEntry(shortKey: string, settings: GoogleCalendarSettings, calendarId: string, entry: Pick<GoogleEntry, "id" | "startsAt" | "endsAt">): Promise<"moved" | "gone" | "refused" | "failed"> {
  const answer = await send(`${entriesOf(settings, calendarId)}/${entry.id}`, { method: "PATCH", headers: withKey(shortKey), body: JSON.stringify({ start: moment(entry.startsAt), end: moment(entry.endsAt) }) });
  if (answer?.status === 200) return "moved";
  return answer?.status === 404 || answer?.status === 410 ? "gone" : notDone(answer);
}

/** Removes an entry. "removed" when it is gone: removed now, or gone already (404 or 410), which is as good. */
export async function removeGoogleEntry(shortKey: string, settings: GoogleCalendarSettings, calendarId: string, entryId: string): Promise<"removed" | "refused" | "failed"> {
  const answer = await send(`${entriesOf(settings, calendarId)}/${entryId}`, { method: "DELETE", headers: { authorization: `Bearer ${shortKey}` } });
  return answer !== null && (answer.status === 200 || answer.status === 204 || answer.status === 404 || answer.status === 410) ? "removed" : notDone(answer);
}
