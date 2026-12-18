/**
 * A person's connected calendar (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): connecting
 * (leaving for Google and coming back, from the website and from the phone app), saving the connection, marking
 * it as no longer working, and "Unlink".
 *
 * Connecting is its own permission (rule 1): it has nothing to do with "Continue with Google", and the Google
 * account may be another one than the sign-in's. One connection for each person (rule 4).
 *
 * WHO A RETURN FROM GOOGLE IS FOR. On the website a signed note in a cookie says who started, as for "Connect
 * your YouTube": the person who comes back must be signed in as the one who started, with the value Google was
 * sent, and the cookie is removed at the first return. The phone app's browser sheet has no cookie and no sign-in
 * of ours, so there the try is written down (`calendar_connect_tries`) and says who it is for: the value Google
 * hands back is looked up by its fingerprint, counts once, and for ten minutes. The value is handed to nobody but
 * the signed-in app that started the try. What the try came to is the app's to ask for, signed in.
 *
 * Nothing here is ever read from a calendar. No key is logged, locked or not.
 */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CalendarConnection } from "@/db/schema";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { readNote, sameValue, writeNote } from "@/lib/profiles/login-note";
import { freshGoogleKey, GOOGLE_CALENDAR_MINUTES, googleCalendarLoginUrl, googleCalendarSettings, makeGoogleCalendar, removeGoogleEntry, swapGoogleCode, type GoogleCalendarSettings } from "./google";
import { lockKey, unlockKey } from "./key-lock";

const connections = schema.calendarConnections;
const entries = schema.calendarEntries;
const tries = schema.calendarConnectTries;
type Reader = Pick<typeof db, "select">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const printOf = (value: string) => createHash("sha256").update(value).digest("hex");

/** A person's connection, working or not; null for someone who never connected, or unlinked. */
export async function connectionOf(reader: Reader, userId: string): Promise<CalendarConnection | null> {
  const [row] = await reader.select().from(connections).where(eq(connections.userId, userId));
  return row ?? null;
}

/** How a person's connection stands: none, one that works, or one Google no longer takes ("stopped"). */
export type ConnectionState = "none" | "working" | "stopped";
export async function connectionStateOf(reader: Reader, userId: string): Promise<ConnectionState> {
  const connection = await connectionOf(reader, userId);
  return !connection ? "none" : connection.stoppedAt ? "stopped" : "working";
}

/**
 * The connection no longer works: Google refused the key, or our calendar is gone there. From this moment the
 * person's emails carry calendar files again, the Account page says so, and the round asks Google nothing more
 * for them. No email is sent about it.
 */
export async function markStopped(userId: string, now: Date): Promise<void> {
  await db.update(connections).set({ stoppedAt: now }).where(and(eq(connections.userId, userId), isNull(connections.stoppedAt)));
}

/** The entries of calls that have not started, as we wrote them. */
const comingEntriesOf = (userId: string, now: Date) => db.select({ entryId: entries.entryId }).from(entries).where(and(eq(entries.userId, userId), gt(entries.startsAt, now)));

/** Removes entries at Google, all at once, each request with its own time limit. What Google answers changes nothing here. */
async function removeAtGoogle(shortKey: string, settings: GoogleCalendarSettings, calendarId: string, entryIds: string[]): Promise<void> {
  await Promise.all(entryIds.map((entryId) => removeGoogleEntry(shortKey, settings, calendarId, entryId).catch(() => false)));
}

/**
 * "Unlink" (rule 8): the entries of coming calls are removed from the person's calendar, then our rows and our
 * copy of the key are deleted, whether or not Google answered. From then on we can write nothing more, and the
 * person's new calls travel in the email again. Entries of calls that are over stay in the calendar.
 *
 * The key is NOT handed back to Google: sign-in with Google and "Connect your YouTube" use the same Google keys,
 * and Google ends everything a person allowed an app when one key is handed back.
 */
export async function unlinkCalendar(userId: string, now: Date): Promise<void> {
  const connection = await connectionOf(db, userId);
  if (!connection) return;
  const settings = googleCalendarSettings();
  const coming = await comingEntriesOf(userId, now);
  // Google is asked only while the key still works, and only when there is something to remove.
  if (settings && !connection.stoppedAt && coming.length > 0) {
    const lastingKey = unlockKey(connection.lockedKey, settings.keySecret);
    const fresh = lastingKey ? await freshGoogleKey(lastingKey, settings).catch(() => null) : null;
    if (fresh?.kind === "key") await removeAtGoogle(fresh.shortKey, settings, connection.calendarId, coming.map((one) => one.entryId));
  }
  await db.transaction(async (tx) => {
    await tx.delete(entries).where(eq(entries.userId, userId));
    await tx.delete(connections).where(eq(connections.userId, userId));
  });
}

// ---------------------------------------------------------------------------
// Connecting
// ---------------------------------------------------------------------------

/** From the website: where to send the person, and the note to keep in their browser until they come back. */
export function startConnect(input: { userId: string; now: Date; settings: GoogleCalendarSettings }): { url: string; note: string; maxAgeSeconds: number } {
  const state = randomBytes(24).toString("base64url");
  const expiresAt = new Date(input.now.getTime() + GOOGLE_CALENDAR_MINUTES * 60_000);
  return {
    url: googleCalendarLoginUrl({ settings: input.settings, state }),
    note: writeNote("google-calendar", { state, userId: input.userId, expiresAt }, input.settings.signingSecret),
    maxAgeSeconds: GOOGLE_CALENDAR_MINUTES * 60,
  };
}

/** What every value from the phone app starts with. A website's value is random letters with no full stop in it. */
const APP_MARK = "app.";
/** Whether what Google handed back is a phone app's value, told by its shape alone. Whether it is genuine is the try's to say. */
export const isAppState = (state: string | null): boolean => typeof state === "string" && state.startsWith(APP_MARK);

/** From the phone app: writes the try down, and gives Google's page for the app to open and the try's id to ask about later. */
export async function startConnectFromApp(input: { userId: string; now: Date; settings: GoogleCalendarSettings }): Promise<{ url: string; tryId: string }> {
  const state = `${APP_MARK}${randomBytes(24).toString("base64url")}`;
  const expiresAt = new Date(input.now.getTime() + GOOGLE_CALENDAR_MINUTES * 60_000);
  const [made] = await db.insert(tries).values({ userId: input.userId, stateHash: printOf(state), expiresAt }).returning({ id: tries.id });
  return { url: googleCalendarLoginUrl({ settings: input.settings, state }), tryId: made.id };
}

/** What Google put in the address a person comes back to: a one-time code and our value, or an error. */
type Back = { settings: GoogleCalendarSettings | null; code: string | null; state: string | null; refused: boolean; now: Date };

/**
 * Back from Google, on the website. Returns the sentence to show on the Account page: nothing when the calendar
 * was connected (the page's own line says so). The caller has already removed the cookie. Nothing Google sent is
 * looked at before our own note, the value and the person have been checked.
 */
export async function finishConnect(input: Back & { /** The cookie's value. */ note: string | undefined; /** The person signed in right now. */ userId: string }): Promise<string> {
  if (!input.settings) return ACCOUNT_WORDS.calendarNotConnected;
  const started = readNote("google-calendar", input.note, input.settings.signingSecret, input.now);
  // The same person who started, with the value we gave them: one person's calendar is never attached to another's account.
  if (!started || !input.state || !sameValue(started.state, input.state) || started.userId !== input.userId) return ACCOUNT_WORDS.calendarNotConnected;
  if (input.refused || !input.code) return ACCOUNT_WORDS.calendarSaidNo;
  return (await connect(input.userId, input.code, input.settings, input.now)) ? "" : ACCOUNT_WORDS.calendarNotConnected;
}

/**
 * Somebody's browser is back from Google with a phone app's value. Nothing is said to that browser, whoever it
 * is: the result is the app's to ask for, signed in (`connectTryState`). Who the try is for is read from the try.
 * Only the first return of a try that has not run out counts, and only then is Google asked anything.
 */
export async function finishConnectFromApp(input: Back): Promise<void> {
  if (!input.settings || !input.state) return;
  const [mine] = await db
    .update(tries)
    .set({ returnedAt: input.now })
    .where(and(eq(tries.stateHash, printOf(input.state)), isNull(tries.returnedAt), gt(tries.expiresAt, input.now)))
    .returning({ id: tries.id, userId: tries.userId });
  if (!mine) return;
  const result = input.refused || !input.code ? "refused" : (await connect(mine.userId, input.code, input.settings, input.now).catch(() => false)) ? "connected" : "failed";
  await db.update(tries).set({ result }).where(eq(tries.id, mine.id));
}

/** How long a return may take to be finished (Google is asked three things, each with a time limit) before the app is told it failed. */
const RETURN_TAKES_MS = 60_000;

/**
 * What the app says after the person is back from Google's page: the sentence of their own try, or nothing when
 * the calendar was connected (the screen's own line says so). A try nobody came back for is ended here: the
 * person closed Google's page, and a return that came later would connect nothing. `again`: somebody did come
 * back and Google is still being asked, so the app asks once more in a moment. Another person's try, or none,
 * says nothing.
 */
export async function connectTryState(input: { userId: string; tryId: string; now: Date }): Promise<{ said: string; again: boolean }> {
  if (!UUID.test(input.tryId)) return { said: "", again: false };
  const mine = and(eq(tries.id, input.tryId), eq(tries.userId, input.userId));
  const [ended] = await db.update(tries).set({ returnedAt: input.now, result: "refused" }).where(and(mine, isNull(tries.returnedAt))).returning({ id: tries.id });
  if (ended) return { said: ACCOUNT_WORDS.calendarSaidNo, again: false };
  const [attempt] = await db.select({ result: tries.result, returnedAt: tries.returnedAt }).from(tries).where(mine);
  if (!attempt) return { said: "", again: false };
  if (attempt.result === null) {
    const under = attempt.returnedAt !== null && input.now.getTime() - attempt.returnedAt.getTime() < RETURN_TAKES_MS;
    return under ? { said: "", again: true } : { said: ACCOUNT_WORDS.calendarNotConnected, again: false };
  }
  return { said: attempt.result === "connected" ? "" : attempt.result === "refused" ? ACCOUNT_WORDS.calendarSaidNo : ACCOUNT_WORDS.calendarNotConnected, again: false };
}

/**
 * The shared end of both returns, for a person who is known by now: the code is swapped for the keys, our own
 * calendar is made in their Google Calendar, and the connection is saved with the lasting key locked. True when
 * connected; otherwise nothing was changed.
 *
 * Each connecting makes a fresh calendar. A person who connects again (after Google stopped taking the key, say)
 * has an earlier connection: its coming entries are removed at Google with the new short key, as "Unlink" would,
 * so that a call never shows twice, and the round then writes the coming calls into the new calendar. If the
 * earlier calendar is gone, or belongs to another Google account, Google says "not found" and nothing is lost.
 */
async function connect(userId: string, code: string, settings: GoogleCalendarSettings, now: Date): Promise<boolean> {
  const [person] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (!person || person.pausedAt || person.closedAt) return false;
  const swapped = await swapGoogleCode(code, settings);
  if (swapped.kind !== "keys") {
    console.error(`[calendar] connecting was not finished: ${swapped.reason}`);
    return false;
  }
  const calendarId = await makeGoogleCalendar(swapped.shortKey, settings);
  if (!calendarId) {
    console.error("[calendar] connecting was not finished: our calendar could not be made at Google");
    return false;
  }
  const earlier = await connectionOf(db, userId);
  if (earlier) await removeAtGoogle(swapped.shortKey, settings, earlier.calendarId, (await comingEntriesOf(userId, now)).map((one) => one.entryId));
  const fresh = { service: "google", calendarId, lockedKey: lockKey(swapped.lastingKey, settings.keySecret), connectedAt: now, stoppedAt: null };
  await db.transaction(async (tx) => {
    await tx.delete(entries).where(eq(entries.userId, userId));
    await tx.insert(connections).values({ userId, ...fresh }).onConflictDoUpdate({ target: connections.userId, set: fresh });
  });
  return true;
}
