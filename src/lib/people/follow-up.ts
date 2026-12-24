/**
 * The row "Follow up" on a host's home page (plans/168-follow-up.md): up to three people whose first call with her
 * as her customer ended at least 24 hours and less than 7 days ago, who have not booked her again, and to whom she
 * has not written since. A press opens her conversation with that person; "×" takes him off the row. The newest
 * call first.
 *
 * A suggestion to write to someone, by the one rule for those (suggest.ts): nobody she may not write to, nobody
 * with a call coming or a request that is alive, and she is never told why someone is not there. Nothing is sent
 * to anyone.
 *
 * What is read: the calls she hosted that ended in these days, how many calls each of those people has had with
 * her, then a fixed number of questions about the few people left. One short question for someone who is not a host.
 */
import { and, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkInToday } from "@/lib/home/check-in";
import { FOLLOW_UP, followUpDue, type FollowUp } from "@/lib/home/follow-up";
import { photosForHost } from "@/lib/profiles/photo";
import { holdForNote, NoteError, talked, wasCustomerOf } from "./contacts";
import { hostMaySuggest, suggestable } from "./suggest";

/** How many first calls of these days are looked at: the newest. */
const LOOKED_AT = 40;

const { calls, bookings } = schema;

export async function followUp(hostId: string, timeZone: string | null | undefined, now: Date): Promise<FollowUp[]> {
  if (!(await hostMaySuggest(hostId))) return [];

  // Her calls that happened and ended inside the row's days, the newest first: only these days are read, never
  // her whole history.
  const from = new Date(now.getTime() - FOLLOW_UP.days * 86_400_000);
  const until = new Date(now.getTime() - FOLLOW_UP.afterHours * 3_600_000);
  const lately = await db
    .select({ id: calls.id, customerId: calls.customerId, startsAt: calls.startsAt, endsAt: calls.endsAt })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .where(and(eq(calls.hostId, hostId), talked(now), gt(calls.endsAt, from), lte(calls.endsAt, until)))
    .orderBy(desc(calls.endsAt), calls.id);
  if (lately.length === 0) return [];

  // Of those people, the ones for whom it was the first: exactly one call with her that happened, ever. (A second
  // one that happened takes him out here; one still to come, further down.)
  const count = sql<number>`count(*)`.mapWith(Number);
  const theirs = await db
    .select({ customerId: calls.customerId, calls: count })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .where(
      and(
        eq(calls.hostId, hostId),
        inArray(calls.customerId, [...new Set(lately.map((call) => call.customerId))]),
        talked(now),
      ),
    )
    .groupBy(calls.customerId);
  const callsOf = new Map(theirs.map((one) => [one.customerId, one.calls]));
  // (The cut comes after this, never before: a week of calls with regulars must not crowd a first call out.)
  const due = lately.filter((call) => callsOf.get(call.customerId) === 1 && followUpDue(call.endsAt, now)).slice(0, LOOKED_AT);

  const [ok, hidden, booked] = await Promise.all([
    suggestable(
      hostId,
      due.map((call) => ({ customerId: call.customerId, callId: call.id })),
      now,
    ),
    // Whom she took off the row with "×": for good, the row is only ever about a first call.
    due.length === 0
      ? []
      : db
          .select({ id: schema.followUpHidden.customerId })
          .from(schema.followUpHidden)
          .where(
            and(
              eq(schema.followUpHidden.hostId, hostId),
              inArray(
                schema.followUpHidden.customerId,
                due.map((call) => call.customerId),
              ),
            ),
          ),
    // The newest booked call of each that was not cancelled, whether or not both came to it: a later one than his
    // first call means he has booked her again, also when he then missed it.
    due.length === 0
      ? []
      : db
          .select({ customerId: calls.customerId, latest: sql<Date>`max(${calls.startsAt})`.mapWith(calls.startsAt) })
          .from(calls)
          .innerJoin(bookings, eq(bookings.callId, calls.id))
          .where(
            and(
              eq(calls.hostId, hostId),
              inArray(
                calls.customerId,
                due.map((call) => call.customerId),
              ),
              isNull(calls.cancelledAt),
            ),
          )
          .groupBy(calls.customerId),
  ]);
  const off = new Set(hidden.map((row) => row.id));
  const latestOf = new Map(booked.map((one) => [one.customerId, one.latest]));
  const shown = due
    .filter((call) => {
      if (off.has(call.customerId)) return false;
      const latest = latestOf.get(call.customerId);
      if (latest && latest > call.startsAt) return false;
      const talk = ok.get(call.customerId);
      // She has written to him since the call: that was the follow-up.
      return talk !== undefined && !(talk.hostLastWroteAt && talk.hostLastWroteAt > call.endsAt);
    })
    .slice(0, FOLLOW_UP.shown);
  if (shown.length === 0) return [];

  const shownIds = shown.map((call) => call.customerId);
  const [people, photos] = await Promise.all([db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, shownIds)), photosForHost(hostId, shownIds)]);
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return shown.map((call) => ({ customerId: call.customerId, name: nameOf.get(call.customerId) ?? "Unknown", callDay: checkInToday(timeZone, call.startsAt), photoId: photos.get(call.customerId) ?? null }));
}

/**
 * "×": she takes this person off the row. Only for someone who was her customer in a call that happened; anything
 * else writes nothing.
 */
export async function hideFollowUp(hostId: string, customerId: string, now: Date): Promise<boolean> {
  if (!customerId || customerId === hostId) return false;
  try {
    return await db.transaction(async (tx) => {
      // The notepad's own check, held until the row is written: both accounts open, no block. So a page she left
      // open cannot write about someone whose account has been closed or wiped since.
      await holdForNote(tx, hostId, customerId);
      if (!(await wasCustomerOf(hostId, customerId, now, tx))) return false;
      await tx.insert(schema.followUpHidden).values({ hostId, customerId, hiddenAt: now }).onConflictDoNothing();
      return true;
    });
  } catch (error) {
    if (error instanceof NoteError) return false;
    throw error;
  }
}
