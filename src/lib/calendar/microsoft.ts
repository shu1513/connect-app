/**
 * "Connect Outlook" (plans/145-calls-in-your-own-calendar/04-connect-outlook.md): everything that knows
 * Microsoft. The settings and the switch, where a person is sent, and the few requests: swap the code Microsoft
 * sends back for the keys, get a fresh short key from the lasting one, and add, move and remove an event. Plain
 * web requests, with no package.
 *
 * We ask Microsoft for the one permission that lets an app add an event, `Calendars.ReadWrite` (there is no
 * narrower one that can write), and for keeping it while the person is away (`offline_access`). The permission
 * would let an app read too. We never do: no request here reads a calendar. Events go into the person's main
 * calendar, with no guests, so Microsoft invites nobody.
 *
 * MICROSOFT'S ADDRESSES AND ANSWERS WERE WRITTEN FROM MEMORY on 17 December 2026 and were not tried with a real
 * Microsoft account on the day this was built. They are in this file and nowhere else.
 *
 * Our secret travels in the body of a request and a key in a header, never in an address. No key is ever logged,
 * and nothing Microsoft wrote is logged either.
 */
import { createHash } from "node:crypto";
import { calendarKeySecret } from "./key-lock";
import { form, notDone, send, siteOrigin, standInOf, switchedOnFor, text, withKey } from "./outside";

/** The permissions asked for: to write events, and to keep that while the person is away. */
export const MICROSOFT_CALENDAR_SCOPE = "offline_access Calendars.ReadWrite";
/** Where Microsoft sends the person back to. Registered with Microsoft, so it never changes with the request. */
export const MICROSOFT_CALENDAR_RETURN_PATH = "/api/calendar/microsoft/return";
/** The cookie that remembers who started on the website. Sent only to the two addresses of this part. */
export const MICROSOFT_CALENDAR_COOKIE = "connect_calendar_microsoft";
export const MICROSOFT_CALENDAR_COOKIE_PATH = "/api/calendar/microsoft";

/** Microsoft's two addresses: its sign-in (the screen and the keys; "common" takes private and work accounts) and the service itself. */
const MICROSOFT = { login: "https://login.microsoftonline.com/common/oauth2/v2.0", graph: "https://graph.microsoft.com/v1.0" };

export type MicrosoftCalendarSettings = {
  clientId: string;
  clientSecret: string;
  /** The one return address, built from the site's own setting and never from a request. */
  returnUrl: string;
  /** Where Microsoft is reached. Microsoft's own addresses, except in a check (outside.ts). */
  at: { login: string; graph: string };
};

/**
 * What connecting and writing need, or null while something is missing: the app's number and secret at
 * Microsoft, the secret that locks the stored keys, the secret that signs the note of who started, and the site's
 * own address. This is NOT the switch (see `googleCalendarSettings`, which this follows).
 */
export function microsoftCalendarSettings(): MicrosoftCalendarSettings | null {
  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
  const site = siteOrigin();
  const standIn = standInOf(process.env.OUTLOOK_CALENDAR_STAND_IN);
  if (!clientId || !clientSecret || !process.env.BETTER_AUTH_SECRET || !calendarKeySecret() || !site || !standIn) return null;
  const at = standIn === "none" ? MICROSOFT : { login: `${standIn}/common/oauth2/v2.0`, graph: `${standIn}/v1.0` };
  // This exact address is the one to register with Microsoft.
  return { clientId, clientSecret, returnUrl: `${site}${MICROSOFT_CALENDAR_RETURN_PATH}`, at };
}

/** Is connecting Outlook open for this person? `OUTLOOK_CALENDAR=on` for everybody, or named in `OUTLOOK_CALENDAR_TESTERS`. */
export function outlookConnectOpenFor(email: string): boolean {
  return microsoftCalendarSettings() !== null && switchedOnFor(email, process.env.OUTLOOK_CALENDAR, process.env.OUTLOOK_CALENDAR_TESTERS);
}

/**
 * The address at Microsoft the person is sent to. `state` comes back to us unchanged. "select_account": Microsoft
 * asks which account, also when the browser is signed in to one already: the calendar may be another account's
 * than the one the browser happens to know.
 */
export function microsoftCalendarLoginUrl(input: { settings: MicrosoftCalendarSettings; state: string }): string {
  const url = new URL(`${input.settings.at.login}/authorize`);
  url.searchParams.set("client_id", input.settings.clientId);
  url.searchParams.set("redirect_uri", input.settings.returnUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("scope", MICROSOFT_CALENDAR_SCOPE);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("state", input.state);
  return url.toString();
}

/**
 * The number that stops a repeated request from making a second event (Microsoft's `transactionId`: "for the
 * server to avoid redundant POST operations in case of client retries"). Made from the call, the person and the
 * moment they connected: connecting anew starts afresh, so an event that was removed at "Unlink" can be written
 * again.
 */
export const microsoftTransactionId = (callId: string, userId: string, connectedAt: Date): string => createHash("sha256").update(`calendar-event:${callId}:${userId}:${connectedAt.getTime()}`).digest("hex");

/** What an event says (rule 6 of the plan's overview). Nothing about money, and nobody's address. */
export type MicrosoftEvent = { transactionId: string; title: string; /** The one sentence of the event, in the language the title is in (./entry-words.ts). */ sentence: string; startsAt: Date; endsAt: Date; /** The web address of the call's page. */ page: string };

/** A moment in world time, the way Microsoft takes it: the time without a zone, and the zone named beside it. */
const moment = (at: Date) => ({ dateTime: at.toISOString().slice(0, 19), timeZone: "UTC" });

/** An event as Microsoft is sent it. It has no guest: Microsoft invites nobody, and the other person's address is never in it. */
export const microsoftEventBody = (event: MicrosoftEvent) => ({
  subject: event.title,
  // The address stands under the sentence too, as in the emails' file.
  body: { contentType: "text", content: `${event.sentence}\n${event.page}` },
  location: { displayName: event.page },
  start: moment(event.startsAt),
  end: moment(event.endsAt),
  transactionId: event.transactionId,
});

// ---------------------------------------------------------------------------
// The requests
// ---------------------------------------------------------------------------

/** Why a request to Microsoft came to nothing, as one of a fixed list. These, and nothing Microsoft wrote, are what is logged. */
export type MicrosoftProblem = "no answer" | "an answer that could not be read" | "the code was not accepted" | "permission missing" | "no lasting key";

/** Swaps the one-time code for the two keys: the lasting one, which is kept (locked), and a short one that is kept nowhere. */
export async function swapMicrosoftCode(code: string, settings: MicrosoftCalendarSettings): Promise<{ kind: "keys"; lastingKey: string; shortKey: string } | { kind: "failed"; reason: MicrosoftProblem }> {
  const answer = await send(`${settings.at.login}/token`, {
    method: "POST",
    headers: form,
    body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, code, grant_type: "authorization_code", redirect_uri: settings.returnUrl, scope: MICROSOFT_CALENDAR_SCOPE }).toString(),
  });
  if (!answer) return { kind: "failed", reason: "no answer" };
  if (answer.status !== 200 || answer.body.error !== undefined) return { kind: "failed", reason: "the code was not accepted" };
  const shortKey = text(answer.body.access_token);
  if (!shortKey) return { kind: "failed", reason: "an answer that could not be read" };
  // Microsoft names the permissions that came with the key (sometimes as whole addresses). A key without ours is of no use.
  if (typeof answer.body.scope === "string" && !/(^|[\s/])calendars\.readwrite(\s|$)/i.test(answer.body.scope)) return { kind: "failed", reason: "permission missing" };
  const lastingKey = text(answer.body.refresh_token);
  return lastingKey ? { kind: "keys", lastingKey, shortKey } : { kind: "failed", reason: "no lasting key" };
}

/**
 * A fresh short key from the lasting one. Microsoft hands out a NEW lasting key with it every time: the caller
 * keeps that one in place of the old. "refused": Microsoft no longer takes the lasting key (the person took the
 * permission away, or it ran out after 90 days unused): status 400 and "invalid_grant", and that answer alone
 * means it. Anything else is "failed": try again next round.
 */
export async function freshMicrosoftKey(lastingKey: string, settings: MicrosoftCalendarSettings): Promise<{ kind: "key"; shortKey: string; lastingKey: string | null } | { kind: "refused" } | { kind: "failed" }> {
  const answer = await send(`${settings.at.login}/token`, {
    method: "POST",
    headers: form,
    body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, refresh_token: lastingKey, grant_type: "refresh_token", scope: MICROSOFT_CALENDAR_SCOPE }).toString(),
  });
  if (!answer) return { kind: "failed" };
  if (answer.status === 400 && answer.body.error === "invalid_grant") return { kind: "refused" };
  const shortKey = answer.status === 200 ? text(answer.body.access_token) : null;
  return shortKey ? { kind: "key", shortKey, lastingKey: text(answer.body.refresh_token) } : { kind: "failed" };
}

const events = (settings: MicrosoftCalendarSettings) => `${settings.at.graph}/me/events`;
/**
 * Asks Microsoft for an event's lasting number, and to take that kind in: the usual number changes when a person
 * moves the event to another of their calendars, and we would then lose the event (Microsoft's page "Get
 * immutable identifiers for Outlook resources").
 */
const lastingNumber = { prefer: 'IdType="ImmutableId"' };

/**
 * Adds an event to the person's main calendar. Microsoft chooses the event's number and answers with it. A
 * request that is repeated with the same `transactionId` is meant to make no second event; what Microsoft answers
 * then is not written on its pages. So: an answer with a number counts as written, with that number; a "this
 * exists already" (409) counts as written with NO number, and such an event can later be neither moved nor
 * removed by us.
 */
export async function writeMicrosoftEvent(shortKey: string, settings: MicrosoftCalendarSettings, event: MicrosoftEvent): Promise<{ said: "written"; eventId: string } | { said: "refused" | "failed" }> {
  const answer = await send(events(settings), { method: "POST", headers: { ...withKey(shortKey), ...lastingNumber }, body: JSON.stringify(microsoftEventBody(event)) });
  if (answer && (answer.status === 201 || answer.status === 200)) {
    const eventId = text(answer.body.id);
    return eventId ? { said: "written", eventId } : { said: "failed" };
  }
  // Only a "this exists already" that speaks of our number or of a duplicate: Microsoft says 409 for other things too.
  if (answer?.status === 409 && /duplicate|transaction/i.test(JSON.stringify(answer.body.error ?? ""))) return { said: "written", eventId: "" };
  return { said: notDone(answer) };
}

/** Moves an event to another time. "gone" (404): the person deleted the event themselves; it is not put back. */
export async function moveMicrosoftEvent(shortKey: string, settings: MicrosoftCalendarSettings, event: { id: string; startsAt: Date; endsAt: Date }): Promise<"moved" | "gone" | "refused" | "failed"> {
  const answer = await send(`${events(settings)}/${encodeURIComponent(event.id)}`, { method: "PATCH", headers: { ...withKey(shortKey), ...lastingNumber }, body: JSON.stringify({ start: moment(event.startsAt), end: moment(event.endsAt) }) });
  if (answer?.status === 200) return "moved";
  return answer?.status === 404 || answer?.status === 410 ? "gone" : notDone(answer);
}

/** Removes an event. "removed" when it is gone: removed now, or gone already (404), which is as good. */
export async function removeMicrosoftEvent(shortKey: string, settings: MicrosoftCalendarSettings, eventId: string): Promise<"removed" | "refused" | "failed"> {
  const answer = await send(`${events(settings)}/${encodeURIComponent(eventId)}`, { method: "DELETE", headers: { authorization: `Bearer ${shortKey}`, ...lastingNumber } });
  return answer !== null && (answer.status === 200 || answer.status === 204 || answer.status === 404 || answer.status === 410) ? "removed" : notDone(answer);
}
