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
 * Our own row for an entry is written before Google is asked, marked "asked, not known", and marked "written"
 * only on Google's yes. So an answer that got lost is never forgotten: the entry is asked for again (Google takes
 * the same number only once, and its time is then set anew), or removed if the call was cancelled meanwhile.
 *
 * The outside service (Google or Microsoft: services.ts) is asked nothing for a person with nothing to do, and a
 * fresh short key is fetched only when there is something to write. One person's failure never stops the others.
 * Every request has a time limit (outside.ts), and the helper runs this round in a loop of its own, so a slow
 * service holds up no room and no money.
 *
 * The round does not ask the switch: a person who is connected is served whatever the switch says, so that
 * closing the feature to new people never strands entries in anybody's calendar. Without a service's settings, or
 * the secret that locks the stored keys, it does nothing for that service's people.
 *
 * A calendar's answer never changes a booking or money, and nothing is read from anybody's calendar.
 *
 * An entry is written in the language of the person whose calendar it is, as an email to them is (plans/171,
 * part 5, piece 5n), and kept as written: a move sets only its time anew, so its words stay what they were when it
 * was first written, also after the person chose another language.
 */
import { and, eq, gt, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CalendarConnection } from "@/db/schema";
import { otherNameOf } from "@/lib/call-page/other-name";
import { appUrl } from "@/lib/messages/messages";
import { receiverLanguages, type ReceiverLanguages } from "@/lib/receiver-language";
import { markStopped, shortKeyFor } from "./connections";
import { roundSteps } from "./round-rules";
import { calendarSecrets, serviceOf, type CalendarService, type EntryFacts } from "./services";
import { BOOKED_SOURCES, entryWordsIn, invitedByEmail } from "./way";

const connections = schema.calendarConnections;
const entries = schema.calendarEntries;
const calls = schema.calls;
const bookings = schema.bookings;

/**
 * How long after its booked start a cancelled call's entry is still tried to be removed. An entry the service
 * keeps refusing to remove is not asked about for ever: a day after the call's time it is left alone.
 */
const GIVE_UP_MS = 24 * 60 * 60_000;

/**
 * Microsoft's lasting key runs out when it is not used for 90 days, and is replaced by a new one at every use
 * (plans/145-calls-in-your-own-calendar/04-connect-outlook.md, "Keeping the connection alive"). So a key that
 * was not used for this long is used once, also for a person with no calls. Google's key does not run out so.
 */
const RENEW_AFTER_MS = 30 * 24 * 60 * 60_000;

export async function runCalendarRound(now: Date): Promise<void> {
  const secrets = calendarSecrets();
  if (!secrets) return;
  const working = await db.select().from(connections).where(isNull(connections.stoppedAt));
  // One look-up of languages for the whole round: the founder's list of open languages is read at most once.
  const languages = receiverLanguages();
  for (const connection of working) {
    const service = serviceOf(connection.service);
    // Without this service's settings nothing is asked and nothing is marked: with them back, all works as before.
    if (!service || !service.ready()) continue;
    // Never the error itself: a database error can carry a statement's values.
    await roundFor(connection, service, secrets.keySecret, now, languages).catch((error) => console.error(`[calendar] the round for one person failed (${error instanceof Error ? error.name : "unknown error"}); will retry`));
  }
}

async function roundFor(connection: CalendarConnection, service: CalendarService, keySecret: string, now: Date, languages: ReceiverLanguages): Promise<void> {
  const userId = connection.userId;
  // The person's booked calls that the round looks at: the coming ones, each with our entry if it has one, and
  // the cancelled ones that still have an entry. Never a "call now", never a call a check script made (those
  // have no booking of these kinds).
  const rows = await db
    .select({ callId: calls.id, hostId: calls.hostId, customerId: calls.customerId, cancelledAt: calls.cancelledAt, bookingId: bookings.id, startsAt: bookings.startsAt, endsAt: bookings.endsAt, entryId: entries.entryId, writtenStart: entries.startsAt, writtenAt: entries.writtenAt })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .leftJoin(entries, and(eq(entries.callId, calls.id), eq(entries.userId, userId)))
    .where(
      and(
        or(eq(calls.hostId, userId), eq(calls.customerId, userId)),
        inArray(bookings.source, [...BOOKED_SOURCES]),
        or(and(isNull(calls.cancelledAt), gt(bookings.startsAt, now)), and(isNotNull(calls.cancelledAt), isNotNull(entries.entryId), gt(bookings.startsAt, new Date(now.getTime() - GIVE_UP_MS)))),
      ),
    );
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
  const written = rows.flatMap((row) => (row.entryId !== null && row.writtenStart !== null ? [{ callId: row.callId, startsAt: row.writtenStart, sure: row.writtenAt !== null }] : []));
  const steps = roundSteps(roundCalls, written, now);
  // A lasting key that runs out unused (Microsoft's) is used once in a while, also with nothing to write.
  const renew = service.name === "microsoft" && now.getTime() - (connection.keyUsedAt ?? connection.connectedAt).getTime() > RENEW_AFTER_MS;
  if (steps.length === 0 && !renew) return;

  // Something is to be done: only now is the service asked, first for a fresh short key. (A new lasting key
  // that comes with it is kept in place of the old: connections.ts.)
  const fresh = await shortKeyFor(connection, service, keySecret, now);
  if (fresh.kind === "locked") {
    // The secret is not the one this key was locked with. Nothing is marked: with the right secret set again
    // the connection works as before.
    console.error("[calendar] a stored key could not be unlocked: is CALENDAR_KEY_SECRET the secret it was locked with?");
    return;
  }
  if (fresh.kind === "refused") {
    console.error("[calendar] the service no longer takes a person's key: the connection is marked as no longer working");
    await markStopped(connection, now);
    return;
  }
  // "failed": next round. Not standing: the person unlinked or connected anew meanwhile, and this round is not theirs any more.
  if (fresh.kind !== "key" || !fresh.stands) return;
  const same = and(eq(connections.userId, userId), eq(connections.service, connection.service), eq(connections.calendarId, connection.calendarId), eq(connections.connectedAt, connection.connectedAt));

  const shortKey = fresh.shortKey;
  const mine = (callId: string) => and(eq(entries.callId, callId), eq(entries.userId, userId));
  /**
   * Asks the service to add one call's entry and writes down what it said. Our row first, marked "asked, not
   * known" (`writtenAt` empty), and only while the connection still stands: the list of connections was read at
   * the start of the round, and the person may have unlinked since. With the row there before the service is
   * asked, an answer that gets lost is not forgotten: the next round asks again, or takes the entry out if the
   * call was cancelled meanwhile. Gives the entry's number ("" when the service did not say it); "stop" when the
   * rest of this person's work waits for the next round; "skip" when only this entry is passed over.
   */
  async function add(row: (typeof rows)[number]): Promise<{ entryId: string } | "stop" | "skip"> {
    const role = roleOf(row);
    const facts: EntryFacts = {
      callId: row.callId,
      userId,
      // The words of part 1: the title names the other person and holds no address; nothing about money. In the
      // person's own language, read before the step that writes our row is opened.
      ...entryWordsIn(await languages.ofId(userId), role, await otherNameOf(row, role)),
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      page: `${appUrl()}/calls/${row.callId}`,
    };
    const stands = await db.transaction(async (tx) => {
      const [still] = await tx.select({ userId: connections.userId }).from(connections).where(and(same, isNull(connections.stoppedAt))).for("update");
      if (!still) return false;
      await tx.insert(entries).values({ callId: row.callId, userId, entryId: service.entryIdBefore(facts), startsAt: row.startsAt, writtenAt: null }).onConflictDoNothing();
      return true;
    });
    if (!stands) return "stop";
    const said = await service.write(shortKey, connection, facts, row.entryId !== null);
    if (said.said === "no_calendar") {
      // Our calendar is gone at the service: the person removed it on purpose. As for a refused key.
      console.error("[calendar] our calendar is gone at the service: the connection is marked as no longer working");
      await markStopped(connection, now);
      return "stop";
    }
    if (said.said !== "written") return said.said === "failed" ? "stop" : "skip";
    // The start is the call's own, unless the service says the entry may still have the start it was first asked with
    // (Microsoft, asked a second time): then the start written down stays, and the next round moves the entry.
    const [kept] = await db.update(entries).set({ entryId: said.entryId, writtenAt: now, ...(said.startKnown ? { startsAt: row.startsAt } : {}) }).where(mine(row.callId)).returning({ callId: entries.callId });
    if (!kept) {
      // Our row is gone: the person unlinked while the service was being asked. The entry is taken out again.
      if (said.entryId !== "") await service.remove(shortKey, connection.calendarId, said.entryId);
      return "stop";
    }
    return { entryId: said.entryId };
  }

  // A step the service could not be asked for ("failed") ends this person's round: the rest waits for the next
  // one. A step the service answered and will not do ("refused") is passed over, so one stuck entry never holds
  // up the others.
  for (const step of steps) {
    const row = rows.find((one) => one.callId === step.callId);
    if (!row) continue;
    if (step.what === "write") {
      if ((await add(row)) === "stop") return;
    } else if (step.what === "move") {
      // An entry whose number the service never told us can be neither moved nor removed by us: only written down.
      const said = row.entryId ? await service.move(shortKey, connection.calendarId, { id: row.entryId, startsAt: row.startsAt, endsAt: row.endsAt }) : "gone";
      if (said === "failed") return;
      if (said === "refused") continue;
      // "gone": the person deleted the entry themselves. It is not put back, and the call stands (rule 6). The
      // new start is written down all the same, so the round does not ask about it again.
      await db.update(entries).set({ startsAt: row.startsAt }).where(mine(row.callId));
    } else {
      let entryId = row.entryId ?? "";
      if (entryId === "" && row.writtenAt === null) {
        // Asked for, the answer got lost, and the service chooses the number (Microsoft): the entry is asked for
        // once more, which makes no second one and tells us its number, and is then taken out.
        const asked = await add(row);
        if (asked === "stop") return;
        if (asked === "skip") continue;
        entryId = asked.entryId;
      }
      const said = entryId === "" ? "removed" : await service.remove(shortKey, connection.calendarId, entryId);
      if (said === "failed") return;
      if (said === "refused") continue;
      await db.delete(entries).where(mine(row.callId));
    }
  }
}
