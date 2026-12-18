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
import { CALENDAR_SENTENCE } from "./ics";
import { calendarKeySecret } from "./key-lock";

/** The one permission asked for. Google's own words for it: "Make secondary Google calendars, and see, create, change, and delete events on them." */
export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
/** Where Google sends the person back to. Registered with Google, so it never changes with the request. */
export const GOOGLE_CALENDAR_RETURN_PATH = "/api/calendar/google/return";
/** The cookie that remembers who started on the website. Sent only to the two addresses of this part. */
export const GOOGLE_CALENDAR_COOKIE = "connect_calendar_google";
export const GOOGLE_CALENDAR_COOKIE_PATH = "/api/calendar/google";
/** How long a person has to finish at Google. */
export const GOOGLE_CALENDAR_MINUTES = 10;

/** Google's three addresses: its screen, where keys are handed out, and the calendar service. */
const GOOGLE = { screen: "https://accounts.google.com", keys: "https://oauth2.googleapis.com", calendar: "https://www.googleapis.com" };

export type GoogleCalendarSettings = {
  clientId: string;
  clientSecret: string;
  /** The one return address, built from the site's own setting and never from a request. */
  returnUrl: string;
  /** Signs the cookie that remembers who started. */
  signingSecret: string;
  /** Locks the lasting keys (key-lock.ts). */
  keySecret: string;
  /** Where Google is reached. Google's own addresses, except in a check (below). */
  at: { screen: string; keys: string; calendar: string };
};

/**
 * ONLY FOR A CHECK SCRIPT: a small server on this computer that stands in for Google, so that no check ever asks
 * Google. It is taken only when it is an address of this very computer AND the database is one made for checking
 * (its name ends in "_check"), which no real database's does. Set to anything else, the whole feature is off:
 * a key is never sent to an address somebody typed by mistake.
 */
function reached(): GoogleCalendarSettings["at"] | null {
  const standIn = process.env.GOOGLE_CALENDAR_STAND_IN?.trim();
  if (!standIn) return GOOGLE;
  try {
    const address = new URL(standIn);
    const ownComputer = address.protocol === "http:" && (address.hostname === "127.0.0.1" || address.hostname === "localhost");
    const forChecking = new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check");
    return ownComputer && forChecking ? { screen: address.origin, keys: address.origin, calendar: address.origin } : null;
  } catch {
    return null;
  }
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
  const signingSecret = process.env.BETTER_AUTH_SECRET;
  const keySecret = calendarKeySecret();
  const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").trim().replace(/\/$/, "");
  const at = reached();
  if (!clientId || !clientSecret || !signingSecret || !keySecret || !site || !at) return null;
  let address: URL;
  try {
    address = new URL(site);
  } catch {
    return null;
  }
  const ownComputer = address.protocol === "http:" && (address.hostname === "localhost" || address.hostname === "127.0.0.1");
  if ((address.protocol !== "https:" && !ownComputer) || address.username || address.password || address.pathname !== "/" || address.search || address.hash) return null;
  // Built from the tidied address. This exact address is the one to register with Google.
  return { clientId, clientSecret, returnUrl: `${address.origin}${GOOGLE_CALENDAR_RETURN_PATH}`, signingSecret, keySecret, at };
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
  if (!googleCalendarSettings()) return false;
  if (process.env.GOOGLE_CALENDAR?.trim().toLowerCase() === "on") return true;
  const testers = (process.env.GOOGLE_CALENDAR_TESTERS ?? "").split(",").map((one) => one.trim().toLowerCase());
  const own = email.trim().toLowerCase();
  return own !== "" && testers.includes(own);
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
export type GoogleEntry = { id: string; title: string; startsAt: Date; endsAt: Date; /** The web address of the call's page. */ page: string };

/** A moment in world time, so Google shows it in the person's own time zone. */
const moment = (at: Date) => ({ dateTime: at.toISOString() });

/** An entry as Google is sent it. It has no guest: Google invites nobody, and the other person's address is never in it. */
export const googleEntryBody = (entry: GoogleEntry) => ({
  id: entry.id,
  summary: entry.title,
  // The address stands under the sentence too, as in the emails' file.
  description: `${CALENDAR_SENTENCE}\n${entry.page}`,
  location: entry.page,
  start: moment(entry.startsAt),
  end: moment(entry.endsAt),
});

// ---------------------------------------------------------------------------
// The requests
// ---------------------------------------------------------------------------

/** How long one request may take, waiting for the answer and reading it: a slow Google never holds anything up for longer. */
const TIME_LIMIT_MS = 8_000;

type Answer = { status: number; body: Record<string, unknown> };

/** One request and its answer, or null when there was none. Never throws, follows no redirect, and is not tried again. */
async function send(url: string, request: { method: "POST" | "PATCH" | "DELETE"; headers: Record<string, string>; body?: string }): Promise<Answer | null> {
  try {
    const answer = await fetch(url, { ...request, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT_MS) });
    const text = await answer.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // An answer that is no JSON has nothing we read.
    }
    return { status: answer.status, body: body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {} };
  } catch {
    return null;
  }
}

const form = { "content-type": "application/x-www-form-urlencoded" };
const withKey = (shortKey: string) => ({ authorization: `Bearer ${shortKey}`, "content-type": "application/json" });
const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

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
 * What a request about one entry came to when the answer was not a yes. "failed": Google could not be asked (no
 * answer, a fault of its own, too many requests, a short key it did not take), so the rest of this person's work
 * waits for the next round. "refused": Google answered and will not do this one thing, so the round goes on to
 * the person's next entry instead of waiting behind this one.
 */
const notDone = (answer: Answer | null): "refused" | "failed" => (!answer || answer.status >= 500 || answer.status === 429 || answer.status === 401 ? "failed" : "refused");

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
