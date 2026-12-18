/**
 * The helper's calendar round (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md): once a person
 * has connected a calendar, they press nothing. A call that is booked, moved or cancelled is written, moved or
 * removed here, usually within a minute. The booking code knows nothing of calendars: this round looks at how
 * the calls stand and does the rest, so a round that failed is simply done again the next time.
 *
 * For every person with a working connection it compares two lists, their booked calls and the entries we wrote
 * (the plain rule is round-rules.ts). It looks at coming calls and their entries, and at entries whose call was
 * cancelled. Calls that are over, and their entries, are left alone.
 *
 * Google is asked nothing for a person with nothing to do, and a fresh short key is fetched only when there is
 * something to write. One person's failure never stops the others. Every request has a time limit (google.ts),
 * and the helper runs this round in a loop of its own, so a slow Google holds up no room and no money.
 *
 * The round does not ask the switch: a person who is connected is served whatever the switch says, so that
 * closing the feature to new people never strands entries in anybody's calendar. Without the Google keys or the
 * secret that locks the stored keys, it does nothing at all.
 *
 * A calendar's answer never changes a booking or money, and nothing is read from anybody's calendar.
 */
import { and, eq, gt, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CalendarConnection } from "@/db/schema";
import { otherNameOf } from "@/lib/call-page/other-name";
import { appUrl } from "@/lib/messages/messages";
import { markStopped } from "./connections";
import { freshGoogleKey, googleCalendarSettings, googleEntryId, moveGoogleEntry, removeGoogleEntry, writeGoogleEntry, type GoogleCalendarSettings } from "./google";
import { calendarTitle, otherPersonNamed } from "./ics";
import { unlockKey } from "./key-lock";
import { roundSteps } from "./round-rules";
import { BOOKED_SOURCES, invitedByEmail } from "./way";

const connections = schema.calendarConnections;
const entries = schema.calendarEntries;
const calls = schema.calls;
const bookings = schema.bookings;

export async function runCalendarRound(now: Date): Promise<void> {
  const settings = googleCalendarSettings();
  if (!settings) return;
  const working = await db.select().from(connections).where(isNull(connections.stoppedAt));
  for (const connection of working) {
    // Never the error itself: a database error can carry a statement's values.
    await roundFor(connection, settings, now).catch((error) => console.error(`[calendar] the round for one person failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }
}

async function roundFor(connection: CalendarConnection, settings: GoogleCalendarSettings, now: Date): Promise<void> {
  const userId = connection.userId;
  // The person's booked calls that the round looks at: the coming ones, each with our entry if it has one, and
  // the cancelled ones that still have an entry. Never a "call now", never a call a check script made (those
  // have no booking of these kinds).
  const rows = await db
    .select({ callId: calls.id, hostId: calls.hostId, customerId: calls.customerId, cancelledAt: calls.cancelledAt, bookingId: bookings.id, startsAt: bookings.startsAt, endsAt: bookings.endsAt, entryId: entries.entryId, writtenStart: entries.startsAt })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .leftJoin(entries, and(eq(entries.callId, calls.id), eq(entries.userId, userId)))
    .where(
      and(
        or(eq(calls.hostId, userId), eq(calls.customerId, userId)),
        inArray(bookings.source, [...BOOKED_SOURCES]),
        or(and(isNull(calls.cancelledAt), gt(bookings.startsAt, now)), and(isNotNull(calls.cancelledAt), isNotNull(entries.entryId))),
      ),
    );
  if (rows.length === 0) return;
  const roleOf = (row: (typeof rows)[number]) => (row.hostId === userId ? "host" : "customer");

  // Whether a call stays with the email is asked only for a call that would otherwise be written now.
  const roundCalls = await Promise.all(
    rows.map(async (row) => ({
      callId: row.callId,
      startsAt: row.startsAt,
      cancelled: row.cancelledAt !== null,
      byEmail: row.entryId === null && row.cancelledAt === null ? await invitedByEmail(db, { id: row.bookingId, callId: row.callId }, roleOf(row)) : false,
    })),
  );
  const written = rows.flatMap((row) => (row.entryId !== null && row.writtenStart !== null ? [{ callId: row.callId, startsAt: row.writtenStart }] : []));
  const steps = roundSteps(roundCalls, written, now);
  if (steps.length === 0) return;

  // Something is to be written: only now is Google asked, first for a fresh short key.
  const lastingKey = unlockKey(connection.lockedKey, settings.keySecret);
  if (!lastingKey) {
    // The secret is not the one this key was locked with. Nothing is marked: with the right secret set again
    // the connection works as before.
    console.error("[calendar] a stored key could not be unlocked: is CALENDAR_KEY_SECRET the secret it was locked with?");
    return;
  }
  const fresh = await freshGoogleKey(lastingKey, settings);
  if (fresh.kind === "refused") {
    console.error("[calendar] Google no longer takes a person's key: the connection is marked as no longer working");
    await markStopped(userId, now);
    return;
  }
  if (fresh.kind === "failed") return;

  const mine = (callId: string) => and(eq(entries.callId, callId), eq(entries.userId, userId));
  for (const step of steps) {
    const row = rows.find((one) => one.callId === step.callId);
    if (!row) continue;
    if (step.what === "write") {
      const role = roleOf(row);
      // The words of part 1: the title names the other person and holds no address; nothing about money.
      const title = calendarTitle(otherPersonNamed(await otherNameOf(row, role), role === "host" ? "customer" : "host"));
      const entryId = googleEntryId(row.callId, userId);
      const said = await writeGoogleEntry(fresh.shortKey, settings, connection.calendarId, { id: entryId, title, startsAt: row.startsAt, endsAt: row.endsAt, page: `${appUrl()}/calls/${row.callId}` });
      if (said === "no_calendar") {
        // Our calendar is gone at Google: the person removed it on purpose. As for a refused key.
        console.error("[calendar] our calendar is gone at Google: the connection is marked as no longer working");
        await markStopped(userId, now);
        return;
      }
      // Google did not answer, or not with a yes: the rest of this person's work waits for the next round.
      if (said === "failed") return;
      await db.insert(entries).values({ callId: row.callId, userId, entryId, startsAt: row.startsAt }).onConflictDoNothing();
    } else if (step.what === "move") {
      const said = await moveGoogleEntry(fresh.shortKey, settings, connection.calendarId, { id: row.entryId ?? "", startsAt: row.startsAt, endsAt: row.endsAt });
      if (said === "failed") return;
      // "gone": the person deleted the entry themselves. It is not put back, and the call stands (rule 6). The
      // new start is written down all the same, so the round does not ask about it again.
      await db.update(entries).set({ startsAt: row.startsAt }).where(mine(row.callId));
    } else {
      if (!(await removeGoogleEntry(fresh.shortKey, settings, connection.calendarId, row.entryId ?? ""))) return;
      await db.delete(entries).where(mine(row.callId));
    }
  }
}
