/**
 * A person's connected calendar (plans/145-calls-in-your-own-calendar, parts 3 and 4): connecting (leaving for
 * Google or Microsoft and coming back, from the website and from the phone app), saving the connection, marking
 * it as no longer working, and "Unlink". What each service asks is behind one shape (services.ts).
 *
 * Connecting is its own permission (rule 1): it has nothing to do with "Continue with Google", and the outside
 * account may be another one than the sign-in's. One connection for each person (rule 4): connecting one service
 * replaces the other.
 *
 * WHO A RETURN IS FOR. On the website a signed note in a cookie says who started, as for "Connect your YouTube":
 * the person who comes back must be signed in as the one who started, with the value the service was sent, and
 * the cookie is removed at the first return. The phone app's browser sheet has no cookie and no sign-in of ours,
 * so there the try is written down (`calendar_connect_tries`) and says who it is for: the value the service hands
 * back is looked up by its fingerprint, counts once, and for ten minutes. The value is handed to nobody but the
 * signed-in app that started the try. What the try came to is the app's to ask for, signed in.
 *
 * Nothing here is ever read from a calendar. No key is logged, locked or not.
 */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CalendarConnection } from "@/db/schema";
import { readNote, sameValue, writeNote } from "@/lib/profiles/login-note";
import { lockKey, unlockKey } from "./key-lock";
import { ACCOUNT_WORDS, type AccountWords } from "@/lib/account/account-words";
import { say } from "@/lib/home/say";
import { appleCalendarOpenFor, appleStillFetches } from "./apple";
import { CALENDAR_SERVICES, calendarSecrets, serviceOf, type CalendarService, type ServiceName } from "./services";

const connections = schema.calendarConnections;
const entries = schema.calendarEntries;
const tries = schema.calendarConnectTries;
type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "update">;

/** How long a person has to finish at the outside service. */
export const CONNECT_MINUTES = 10;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The fingerprint a try is looked up by. The service is part of it: a try for one service is none for the other. */
const printOf = (service: ServiceName, value: string) => createHash("sha256").update(`${service}:${value}`).digest("hex");

/** A person's connection, working or not; null for someone who never connected, or unlinked. */
export async function connectionOf(reader: Reader, userId: string): Promise<CalendarConnection | null> {
  const [row] = await reader.select().from(connections).where(eq(connections.userId, userId));
  return row ?? null;
}

/** How a person's connection stands: none, one that works, or one the service no longer takes ("stopped"). */
export type ConnectionState = "none" | "working" | "stopped";
/**
 * A subscription in Apple's Calendar (service "apple", part 5 of the plan) has no key a service could refuse:
 * it works while Apple's Calendar keeps fetching the list (apple.ts), and counts as stopped once it has not.
 */
export const stateOf = (connection: CalendarConnection | null, now: Date = new Date()): ConnectionState =>
  !connection ? "none" : connection.stoppedAt || (connection.service === "apple" && !appleStillFetches(connection.keyUsedAt, now)) ? "stopped" : "working";
export async function connectionStateOf(reader: Reader, userId: string): Promise<ConnectionState> {
  return stateOf(await connectionOf(reader, userId));
}
/** The same, with which service it is: its name ("google", "microsoft", "apple"), null with no connection. */
export async function connectionShownOf(reader: Reader, userId: string): Promise<{ state: ConnectionState; service: string | null }> {
  const connection = await connectionOf(reader, userId);
  return { state: stateOf(connection), service: connection?.service ?? null };
}

/** The words of a connection's service on the Account page: of Google or Outlook, or of Apple's Calendar. */
const shownWordsOf = (service: string | null): { connected: string; unlinkAsk: string; stopped: string } | null =>
  service === "apple" ? { connected: ACCOUNT_WORDS.appleSubscribed, unlinkAsk: ACCOUNT_WORDS.appleUnlinkAsk, stopped: ACCOUNT_WORDS.appleStopped } : (serviceOf(service ?? "")?.words ?? null);

/**
 * "Your calendar" as the Account page and the phone app show it, or null for a person who has no connection and
 * for whom connecting is not open: then there is no such part at all.
 *
 *   - Nothing connected: a button for each service that is open for this person.
 *   - A connection that works: its line and "Unlink". No button: a person has one calendar connected.
 *   - A connection the service no longer takes: its line, and the buttons again, that service's reading "Connect again".
 *   - Apple's Calendar (part 5) has a third button, "Subscribe in Apple Calendar", and its own lines. A
 *     subscription Apple stopped fetching keeps its "Unlink": its web address still answers until it is ended.
 *
 * A button only while connecting is open for the person (the switch, or a named test person), and never for a
 * paused account. A connection that is there is always shown, whatever the switch says.
 */
export type YourCalendar = { state: ConnectionState; line: string | null; unlinkAsk: string | null; buttons: Array<{ service: ServiceName | "apple"; label: string; notOpened: string }> };
export async function yourCalendarOf(reader: Reader, person: { id: string; email: string; paused: boolean; /** The website: whether the browser is on an Apple device. The apps decide for themselves. */ appleDevice?: boolean }): Promise<YourCalendar | null> {
  const { state, service } = await connectionShownOf(reader, person.id);
  const words = shownWordsOf(service);
  const buttons: YourCalendar["buttons"] =
    state === "working" || person.paused
      ? []
      : [
          ...CALENDAR_SERVICES.filter((one) => one.openFor(person.email)).map((one) => ({ service: one.name, label: state === "stopped" && one.name === service ? ACCOUNT_WORDS.calendarAgain : one.words.connect, notOpened: one.words.notOpened })),
          // Apple's Calendar last: Google and Outlook write at once, a subscription is fetched when Apple chooses.
          ...(appleCalendarOpenFor(person.email) && person.appleDevice !== false ? [{ service: "apple" as const, label: ACCOUNT_WORDS.appleSubscribe, notOpened: ACCOUNT_WORDS.appleNotOpened }] : []),
        ];
  if (state === "none" && buttons.length === 0) return null;
  return { state, line: state === "working" ? (words?.connected ?? null) : state === "stopped" ? (words?.stopped ?? null) : null, unlinkAsk: state === "working" || (state === "stopped" && service === "apple") ? (words?.unlinkAsk ?? ACCOUNT_WORDS.calendarUnlinkAsk) : null, buttons };
}

/** This very connection: a person who unlinked, or connected anew, since it was read is not meant. */
const sameAs = (connection: CalendarConnection) =>
  and(eq(connections.userId, connection.userId), eq(connections.service, connection.service), eq(connections.calendarId, connection.calendarId), eq(connections.connectedAt, connection.connectedAt));

/**
 * The connection no longer works: the service refused the key, or our calendar is gone there. From this moment
 * the person's emails carry calendar files again, the Account page says so, and the round asks the service
 * nothing more for them. No email is sent about it. Only this very connection is marked: a person who connected
 * anew while the service was being asked keeps their new connection.
 */
export async function markStopped(connection: CalendarConnection, now: Date): Promise<void> {
  await db.update(connections).set({ stoppedAt: now }).where(and(sameAs(connection), isNull(connections.stoppedAt)));
}

/**
 * A fresh short key for a connection, from its lasting one. The key was used: that is written down, and a new
 * lasting key that came with the short one (Microsoft) is kept in place of the old, locked, for this very
 * connection only. `stands`: the connection is still there as it was read. "locked": the stored key does not
 * open with our secret.
 */
export async function shortKeyFor(connection: CalendarConnection, service: CalendarService, keySecret: string, now: Date): Promise<{ kind: "key"; shortKey: string; stands: boolean } | { kind: "refused" | "failed" | "locked" }> {
  const lastingKey = unlockKey(connection.lockedKey, keySecret);
  if (!lastingKey) return { kind: "locked" };
  const fresh = await service.freshKey(lastingKey);
  if (fresh.kind !== "key") return fresh;
  const kept = await db.update(connections).set({ keyUsedAt: now, ...(fresh.lastingKey ? { lockedKey: lockKey(fresh.lastingKey, keySecret) } : {}) }).where(sameAs(connection)).returning({ userId: connections.userId });
  return { kind: "key", shortKey: fresh.shortKey, stands: kept.length > 0 };
}

/**
 * Ends every try of a person that is still open, in the step that connects or unlinks their calendar. A web
 * address for Apple's Calendar that was handed out and not confirmed would otherwise still count weeks later.
 * Its time is set far in the past, not to "now": a fetch that began a moment before this step must not pass.
 */
export async function endOpenTries(tx: Writer, userId: string): Promise<void> {
  await tx.update(tries).set({ expiresAt: new Date(0) }).where(and(eq(tries.userId, userId), isNull(tries.result)));
}

/** The entries of calls that have not started, as we wrote them, whose number at the service we know. */
async function comingEntriesOf(reader: Reader, userId: string, now: Date): Promise<string[]> {
  const rows = await reader.select({ entryId: entries.entryId }).from(entries).where(and(eq(entries.userId, userId), gt(entries.startsAt, now)));
  return rows.map((one) => one.entryId).filter((entryId) => entryId !== "");
}

/** Removes entries at the service, all at once, each request with its own time limit. What the service answers changes nothing here. */
async function removeAtService(service: CalendarService, shortKey: string, calendarId: string, entryIds: string[]): Promise<void> {
  await Promise.all(entryIds.map((entryId) => service.remove(shortKey, calendarId, entryId).catch(() => null)));
}

/**
 * The short key to take a connection's entries out with: its own, while it works. `otherwise`: a key to use when
 * its own is no longer taken (the new key of the same service, at connecting again). Null when there is none;
 * "failed" when the service could not be asked right now.
 */
async function keyToRemoveWith(connection: CalendarConnection, now: Date, otherwise: string | null): Promise<{ service: CalendarService; shortKey: string } | null | "failed"> {
  const service = serviceOf(connection.service);
  const secrets = calendarSecrets();
  if (!service || !secrets || !service.ready()) return null;
  if (!connection.stoppedAt) {
    const own = await shortKeyFor(connection, service, secrets.keySecret, now).catch(() => ({ kind: "failed" as const }));
    if (own.kind === "key") return { service, shortKey: own.shortKey };
    if (own.kind === "failed") return "failed";
  }
  return otherwise ? { service, shortKey: otherwise } : null;
}

/**
 * "Unlink" (rule 8): our rows and our copy of the key are deleted, and the entries of coming calls are removed
 * from the person's calendar, whether or not the service answers. From then on we can write nothing more, and
 * the person's new calls travel in the email again. Entries of calls that are over stay in the calendar.
 * Gives the service that was unlinked, null when there was none. (A subscription in Apple's Calendar has nothing
 * to remove at a service: its web address simply ends.)
 *
 * Our rows go first, in one step with the connection, which is locked for it: an entry the round is adding at
 * this very moment either has its row by then, and its number is taken along here, or finds its row gone
 * afterwards and is taken out by the round itself (round.ts).
 *
 * The key is NOT handed back to the service: sign-in with Google and "Connect your YouTube" use the same Google
 * keys, and Google ends everything a person allowed an app when one key is handed back.
 */
export async function unlinkCalendar(userId: string, now: Date): Promise<string | null> {
  const gone = await db.transaction(async (tx) => {
    const [connection] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
    // Also with nothing connected: an address that was only previewed ends here too.
    await endOpenTries(tx, userId);
    if (!connection) return null;
    const coming = await comingEntriesOf(tx, userId, now);
    await tx.delete(entries).where(eq(entries.userId, userId));
    await tx.delete(connections).where(eq(connections.userId, userId));
    return { connection, coming };
  });
  if (!gone) return null;
  const key = gone.coming.length > 0 ? await keyToRemoveWith(gone.connection, now, null) : null;
  if (key && key !== "failed") await removeAtService(key.service, key.shortKey, gone.connection.calendarId, gone.coming);
  return gone.connection.service;
}

/**
 * What is said once after "Unlink": nothing for Google and Outlook (the line is gone, the buttons are back). For
 * Apple's Calendar one sentence: we ended our side, and only the person can remove the subscription at Apple.
 */
export const saidAfterUnlink = (service: string | null, appName: string, said: Pick<AccountWords, "appleUnlinked"> = ACCOUNT_WORDS, language: string = "en"): string => (service === "apple" ? say(said.appleUnlinked, { app: appName }, language) : "");

// ---------------------------------------------------------------------------
// Connecting
// ---------------------------------------------------------------------------

/** From the website: where to send the person, and the note to keep in their browser until they come back. Null without the settings. */
export function startConnect(input: { userId: string; now: Date; service: CalendarService }): { url: string; note: string; maxAgeSeconds: number } | null {
  const secrets = calendarSecrets();
  const state = randomBytes(24).toString("base64url");
  const url = input.service.loginUrl(state);
  if (!secrets || !url) return null;
  const expiresAt = new Date(input.now.getTime() + CONNECT_MINUTES * 60_000);
  return { url, note: writeNote(input.service.note, { state, userId: input.userId, expiresAt }, secrets.signingSecret), maxAgeSeconds: CONNECT_MINUTES * 60 };
}

/** What every value from the phone app starts with. A website's value is random letters with no full stop in it. */
const APP_MARK = "app.";
/** Whether what the service handed back is a phone app's value, told by its shape alone. Whether it is genuine is the try's to say. */
export const isAppState = (state: string | null): boolean => typeof state === "string" && state.startsWith(APP_MARK);

/** From the phone app: writes the try down, and gives the service's page for the app to open and the try's id to ask about later. Null without the settings. */
export async function startConnectFromApp(input: { userId: string; now: Date; service: CalendarService }): Promise<{ url: string; tryId: string } | null> {
  const state = `${APP_MARK}${randomBytes(24).toString("base64url")}`;
  const url = input.service.loginUrl(state);
  if (!calendarSecrets() || !url) return null;
  const expiresAt = new Date(input.now.getTime() + CONNECT_MINUTES * 60_000);
  const [made] = await db.insert(tries).values({ userId: input.userId, stateHash: printOf(input.service.name, state), expiresAt }).returning({ id: tries.id });
  return { url, tryId: made.id };
}

/** What the service put in the address a person comes back to: a one-time code and our value, or an error. */
type Back = { service: CalendarService; code: string | null; state: string | null; refused: boolean; now: Date };

/**
 * Back from the service, on the website. Returns the sentence to show on the Account page: nothing when the
 * calendar was connected (the page's own line says so). The caller has already removed the cookie. Nothing the
 * service sent is looked at before our own note, the value and the person have been checked.
 */
export async function finishConnect(input: Back & { /** The cookie's value. */ note: string | undefined; /** The person signed in right now. */ userId: string }): Promise<string> {
  const { service } = input;
  const secrets = calendarSecrets();
  if (!secrets || !service.ready()) return service.words.notConnected;
  const started = readNote(service.note, input.note, secrets.signingSecret, input.now);
  // The same person who started, with the value we gave them: one person's calendar is never attached to another's account.
  if (!started || !input.state || !sameValue(started.state, input.state) || started.userId !== input.userId) return service.words.notConnected;
  if (input.refused || !input.code) return service.words.saidNo;
  return (await connect(input.userId, input.code, service, input.now)) ? "" : service.words.notConnected;
}

/**
 * Somebody's browser is back from the service with a phone app's value. Nothing is said to that browser, whoever
 * it is: the result is the app's to ask for, signed in (`connectTryState`). Who the try is for is read from the
 * try. Only the first return of a try that has not run out counts, and only then is the service asked anything.
 */
export async function finishConnectFromApp(input: Back): Promise<void> {
  if (!calendarSecrets() || !input.service.ready() || !input.state) return;
  const [mine] = await db
    .update(tries)
    .set({ returnedAt: input.now })
    .where(and(eq(tries.stateHash, printOf(input.service.name, input.state)), isNull(tries.returnedAt), gt(tries.expiresAt, input.now)))
    .returning({ id: tries.id, userId: tries.userId });
  if (!mine) return;
  const result = input.refused || !input.code ? "refused" : (await connect(mine.userId, input.code, input.service, input.now).catch(() => false)) ? "connected" : "failed";
  await db.update(tries).set({ result }).where(eq(tries.id, mine.id));
}

/** How long a return may take to be finished (the service is asked a few things, each with a time limit) before the app is told it failed. */
const RETURN_TAKES_MS = 60_000;

/**
 * What the app says after the person is back from the service's page: the sentence of their own try, or nothing
 * when the calendar was connected (the screen's own line says so). A try nobody came back for is ended here: the
 * person closed the page, and a return that came later would connect nothing. `again`: somebody did come back
 * and the service is still being asked, so the app asks once more in a moment. Another person's try, or none,
 * says nothing. `service`: whose button the app pressed, for the words.
 */
export async function connectTryState(input: { userId: string; tryId: string; now: Date; service: CalendarService }): Promise<{ said: string; again: boolean }> {
  const { words } = input.service;
  if (!UUID.test(input.tryId)) return { said: "", again: false };
  const mine = and(eq(tries.id, input.tryId), eq(tries.userId, input.userId));
  const [ended] = await db.update(tries).set({ returnedAt: input.now, result: "refused" }).where(and(mine, isNull(tries.returnedAt))).returning({ id: tries.id });
  if (ended) return { said: words.saidNo, again: false };
  const [attempt] = await db.select({ result: tries.result, returnedAt: tries.returnedAt }).from(tries).where(mine);
  if (!attempt) return { said: "", again: false };
  if (attempt.result === null) {
    const under = attempt.returnedAt !== null && input.now.getTime() - attempt.returnedAt.getTime() < RETURN_TAKES_MS;
    return under ? { said: "", again: true } : { said: words.notConnected, again: false };
  }
  return { said: attempt.result === "connected" ? "" : attempt.result === "refused" ? words.saidNo : words.notConnected, again: false };
}

/**
 * The shared end of both returns, for a person who is known by now: the code is swapped for the keys, the
 * calendar we write into is made (Google) or named (Outlook: the main one), and the connection is saved with the
 * lasting key locked. True when connected; otherwise nothing was changed.
 *
 * A person who connects again, or connects the other service, has an earlier connection. Its coming entries are
 * taken out, as "Unlink" would, so that a call is never in two calendars; the round then writes the coming calls
 * through the new connection. They are taken out with the earlier connection's own key while it works (it may be
 * another account's than the new one); when it is no longer taken, with the new key if the service is the same.
 * If the earlier service cannot be asked for its key right now, nothing is changed and the person tries again:
 * replacing it then would leave the calls in both calendars.
 */
async function connect(userId: string, code: string, service: CalendarService, now: Date): Promise<boolean> {
  const secrets = calendarSecrets();
  if (!secrets) return false;
  const [person] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (!person || person.pausedAt || person.closedAt) return false;
  const swapped = await service.swapCode(code);
  if (swapped.kind !== "keys") {
    console.error(`[calendar] connecting was not finished: ${swapped.reason}`);
    return false;
  }
  const calendarId = await service.calendarFor(swapped.shortKey);
  if (!calendarId) {
    console.error("[calendar] connecting was not finished: our calendar could not be made");
    return false;
  }
  const earlier = await connectionOf(db, userId);
  const oldKey = earlier ? await keyToRemoveWith(earlier, now, earlier.service === service.name ? swapped.shortKey : null) : null;
  if (oldKey === "failed") {
    console.error("[calendar] connecting was not finished: the earlier calendar's service could not be asked");
    return false;
  }
  const fresh = { service: service.name, calendarId, lockedKey: lockKey(swapped.lastingKey, secrets.keySecret), connectedAt: now, stoppedAt: null, keyUsedAt: now };
  // Our rows go in one step with the new connection, the earlier one locked for it (see `unlinkCalendar`).
  const coming = await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
    // Two returns at the same moment: the connection is no longer the one that was read above. This one gives way.
    if ((locked?.connectedAt.getTime() ?? null) !== (earlier?.connectedAt.getTime() ?? null) || (locked?.calendarId ?? null) !== (earlier?.calendarId ?? null)) return null;
    const ids = await comingEntriesOf(tx, userId, now);
    await tx.delete(entries).where(eq(entries.userId, userId));
    await tx.insert(connections).values({ userId, ...fresh }).onConflictDoUpdate({ target: connections.userId, set: fresh });
    await endOpenTries(tx, userId);
    return ids;
  });
  if (!coming) return false;
  if (earlier && oldKey) await removeAtService(oldKey.service, oldKey.shortKey, earlier.calendarId, coming);
  return true;
}
