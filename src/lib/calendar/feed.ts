/**
 * "Subscribe in Apple Calendar" (plans/145-calls-in-your-own-calendar/05-icloud.md): starting a subscription, and
 * answering Apple's Calendar when it fetches a person's list.
 *
 * The press on the button changes nothing but a note of the try. Apple's Calendar then fetches the list once to
 * show the person a preview, before they have said yes: that fetch changes nothing either. The subscription counts
 * from the next fetch on, which an iPhone sends the moment the person says yes (tried, iOS 27.2). That fetch
 * makes the connection (service "apple"); every later one writes down that it came. The
 * list is made afresh at every fetch, so on our side it is always right: a moved call has its new time, and a
 * cancelled one is no longer on it, which takes it out of the person's calendar. We cannot reach into Apple's
 * Calendar: how soon it shows a change is Apple's to decide.
 *
 * The secret in the web address is never stored and never logged: only its fingerprint is.
 */
import { randomBytes } from "node:crypto";
import { and, eq, exists, gt, inArray, isNotNull, isNull, notExists, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { otherNameOf } from "@/lib/call-page/other-name";
import { APP_NAME } from "@/lib/home/app-name";
import { appUrl } from "@/lib/messages/messages";
import { receiverLanguages } from "@/lib/receiver-language";
import { CONFIRM_DAYS, feedPrint, isFeedSecret, subscribeUrl, SUBSCRIBE_HOURS } from "./apple";
import { endOpenTries, stateOf } from "./connections";
import { calendarFeed, calendarUid, type FeedEvent } from "./ics";
import { BOOKED_SOURCES, entryWordsIn, invitedByEmail } from "./way";

const connections = schema.calendarConnections;
const tries = schema.calendarConnectTries;
const calls = schema.calls;
const bookings = schema.bookings;
const DAY = 24 * 60 * 60_000;
/** How long a call that is over stays on the list: what leaves the list leaves a subscribed calendar. */
const KEPT_DAYS = 365;

/**
 * The button was pressed: a new secret, noted as a try, and the address for the person's Calendar app. Nothing
 * else changes until Apple fetches. Null without the site's own address.
 */
export async function startSubscription(input: { userId: string; now: Date }): Promise<string | null> {
  const secret = randomBytes(32).toString("base64url");
  const url = subscribeUrl(secret);
  if (!url) return null;
  await db.insert(tries).values({ userId: input.userId, stateHash: feedPrint(secret), expiresAt: new Date(input.now.getTime() + SUBSCRIBE_HOURS * 60 * 60_000) });
  return url;
}

/**
 * A fetch of the address with this secret: the person's list as a calendar file, or null for a secret that is
 * none, has ended ("Unlink"), or was never fetched in time. The list is made before anything is written down: a
 * fetch that got no list must not count as one. Throws when the list could not be made.
 */
export async function feedFor(secret: string, now: Date): Promise<string | null> {
  if (!isFeedSecret(secret)) return null;
  const print = feedPrint(secret);
  const userId = await whoseOf(print, now);
  if (!userId) return null;
  const list = await listOf(userId, now);
  return (await noteFetch(print, now)) ? list : null;
}

/** Whose list a secret may be: its connection's person, or the person of a try that is still open. Changes nothing; `noteFetch` decides. */
async function whoseOf(print: string, now: Date): Promise<string | null> {
  const [known] = await db.select({ userId: connections.userId }).from(connections).where(and(eq(connections.service, "apple"), eq(connections.calendarId, print)));
  if (known) return known.userId;
  const [open] = await db.select({ userId: tries.userId }).from(tries).where(and(eq(tries.stateHash, print), gt(tries.expiresAt, now), isNull(tries.result)));
  return open?.userId ?? null;
}

/** The account is neither paused nor closed. */
const active = (userId: typeof connections.userId | string) =>
  exists(db.select({ id: schema.user.id }).from(schema.user).where(and(eq(schema.user.id, userId), isNull(schema.user.pausedAt), isNull(schema.user.closedAt))));

/**
 * Writes down a fetch. True when the secret counts: it is a subscription (the moment is noted), or a try (see
 * below). Never for a paused or closed account, whether it subscribed before or not.
 */
async function noteFetch(print: string, now: Date): Promise<boolean> {
  const known = await db.update(connections).set({ keyUsedAt: now }).where(and(eq(connections.service, "apple"), eq(connections.calendarId, print), active(connections.userId))).returning({ userId: connections.userId });
  return known.length > 0 || firstFetch(print, now);
}

/**
 * A fetch with a secret that is no connection (yet). The first one, within a day of the press, is Apple's
 * preview: it gets the list, and nothing changes but the note of the try. The next one, within 30 days of the
 * preview, makes the try the connection. Never for a paused or closed account, and never twice: a secret whose
 * connection was unlinked or replaced is dead. A person has one calendar: a connection that works is not
 * replaced by a fetch, and gets no preview either (the button is not shown beside one); one that no longer works
 * is replaced. Two that arrive at the same moment (this one and a return from Google, say): the later gives way.
 */
async function firstFetch(print: string, now: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [mine] = await tx.select().from(tries).where(and(eq(tries.stateHash, print), gt(tries.expiresAt, now))).for("update");
    if (!mine || mine.result !== null) return false;
    const [person] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, mine.userId));
    if (!person || person.pausedAt || person.closedAt) return false;
    const [earlier] = await tx.select().from(connections).where(eq(connections.userId, mine.userId)).for("update");
    if (earlier && stateOf(earlier, now) === "working") return false;
    if (!mine.returnedAt) {
      await tx.update(tries).set({ returnedAt: now, expiresAt: new Date(now.getTime() + CONFIRM_DAYS * DAY) }).where(eq(tries.id, mine.id));
      return true;
    }
    const fresh = { service: "apple", calendarId: print, lockedKey: "", connectedAt: now, stoppedAt: null, keyUsedAt: now };
    if (earlier) await tx.update(connections).set(fresh).where(eq(connections.userId, mine.userId));
    // Nothing was there to lock: somebody else may be connecting at this very moment, and then theirs stands.
    else if ((await tx.insert(connections).values({ userId: mine.userId, ...fresh }).onConflictDoNothing().returning({ userId: connections.userId })).length === 0) return false;
    await tx.delete(schema.calendarEntries).where(eq(schema.calendarEntries.userId, mine.userId));
    await tx.update(tries).set({ result: "connected" }).where(eq(tries.id, mine.id));
    await endOpenTries(tx, mine.userId);
    return true;
  });
}

/**
 * The list: the person's own booked calls, the coming ones and those of the last twelve months. Never a cancelled
 * call (ics.ts says why), a "call now", a request that still waits, or a call with a person whose details were removed.
 * A call whose invitation was already written for this person by email is not on it: it stays with the email
 * (rule 5 of the plan's overview). Each entry as rule 6 says: the other person's name, the time, the call's page;
 * nothing about money and nobody's address.
 *
 * In the language of the person whose list it is (plans/171, part 5, piece 5n): no reader is signed in here, so it
 * is the language their account keeps, as for an email. The list is made afresh at every fetch, so unlike a file
 * in an email it follows a language chosen later: a subscribed calendar shows what the list says now.
 */
async function listOf(userId: string, now: Date): Promise<string> {
  const rows = await db
    .select({ callId: calls.id, hostId: calls.hostId, customerId: calls.customerId, bookingId: bookings.id, moves: bookings.moves, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .where(
      and(
        or(eq(calls.hostId, userId), eq(calls.customerId, userId)),
        inArray(bookings.source, [...BOOKED_SOURCES]),
        isNull(calls.cancelledAt),
        gt(bookings.endsAt, new Date(now.getTime() - KEPT_DAYS * DAY)),
        // Not a call with a person whose details were removed (a deleted account, a month on): the emails that say
        // "this call travelled by email" are emptied then, and the call would show a second time.
        notExists(db.select({ id: schema.user.id }).from(schema.user).where(and(or(eq(schema.user.id, calls.hostId), eq(schema.user.id, calls.customerId)), isNotNull(schema.user.wipedAt)))),
      ),
    )
    .orderBy(bookings.startsAt);
  const language = await receiverLanguages().ofId(userId);
  const events: FeedEvent[] = [];
  for (const row of rows) {
    const role = row.hostId === userId ? "host" : "customer";
    if (await invitedByEmail(db, { id: row.bookingId, callId: row.callId }, role)) continue;
    events.push({
      uid: calendarUid(row.callId, role),
      count: row.moves,
      ...entryWordsIn(language, role, await otherNameOf(row, role)),
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      page: `${appUrl()}/calls/${row.callId}`,
    });
  }
  return calendarFeed({ name: APP_NAME, writtenAt: now, events });
}
