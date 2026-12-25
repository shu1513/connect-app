/**
 * Ratings after a call: giving one, and the averages that are shown. The
 * rules themselves (which calls, when a rating counts, what an average shows)
 * are plain logic in rules.ts; this file reads and writes the database.
 *
 * Nobody is ever shown the rating one particular person gave them, or whether
 * the other person has rated yet.
 */
import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { roleOnCall } from "@/lib/calls";
import { RATING, callIsOver, changeDeadline, countedUpTo, rateState, shownAverage, validStars, type CountedRating, type RateState, type ShownAverage } from "./rules";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { Refusal } from "@/lib/home/refusal";

/**
 * A problem the person can understand. Its message is safe to show them. It knows which sentence it is (the area
 * "ended-refusals"; plans/171, piece 2n): the page or the phone apps' door that catches it says it in the
 * reader's language.
 */
export class RatingError<T extends string = string> extends Refusal<T> {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Reader = Pick<typeof db, "select">;

/**
 * Where a call stands for rating right now, worked out from the same record the charge uses.
 * Code inside a database step of its own passes that step as the reader (a tip's start does).
 */
export async function ratingStateOf(call: Call, now: Date, reader: Reader = db): Promise<RateState> {
  return (await ratingViewOf(call, now, reader)).state;
}

/**
 * Where a call stands for rating, and `soon`: the call is over and the stars only wait for the video service to
 * say that both have disconnected, a matter of seconds. A page that shows this asks again by itself
 * (plans/125-stars-at-once.md).
 */
export async function ratingViewOf(call: Call, now: Date, reader: Reader = db): Promise<{ state: RateState; soon: boolean }> {
  const [booking] = await reader.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
  const attendance = await loadAttendance(call, now, undefined, reader);
  const over = callIsOver(call, now);
  const state = rateState({
    source: booking?.source ?? null,
    cancelled: Boolean(call.cancelledAt),
    // Only the earlier button's mark keeps a call from being rated; "End call now" does not (plans/51, decision 27).
    oldStop: call.safetyEndedAt !== null && call.endedNowBy === null,
    roomClosed: Boolean(call.closedAt),
    record: attendance.result.status,
    togetherSeconds: attendance.result.totals?.togetherSeconds ?? null,
    over,
    endsAt: call.endsAt,
    now,
  });
  return { state, soon: state === "not_yet" && over && attendance.result.status === "in_progress" && attendance.result.totals === null };
}

/** The stars this person gave for this call, or null. Only ever their own. */
export async function myRating(callId: string, raterId: string, reader: Reader = db): Promise<number | null> {
  return (await myRatingGiven(callId, raterId, reader))?.stars ?? null;
}

/**
 * The stars this person gave for this call, with the moment up to which they can still press another star
 * (plans/157-next-call-first.md), or null. Only ever their own.
 */
export async function myRatingGiven(callId: string, raterId: string, reader: Reader = db): Promise<{ stars: number; changeUntil: Date } | null> {
  const [row] = await reader.select({ stars: schema.ratings.stars, createdAt: schema.ratings.createdAt }).from(schema.ratings).where(and(eq(schema.ratings.callId, callId), eq(schema.ratings.raterId, raterId)));
  return row ? { stars: row.stars, changeUntil: changeDeadline(row.createdAt) } : null;
}

/**
 * For "Past calls" (plans/69-home-page-in-order.md, choice T): for each of these calls of this person's, the stars
 * they gave, or "open" while they can still rate it. A call that is neither is not in the answer. Only ever their
 * own stars, never what the other person gave.
 */
export async function ownRatingsOf(userId: string, calls: Call[], now: Date): Promise<Map<string, { stars: number } | "open">> {
  if (calls.length === 0) return new Map();
  const given = await db
    .select({ callId: schema.ratings.callId, stars: schema.ratings.stars })
    .from(schema.ratings)
    .where(and(eq(schema.ratings.raterId, userId), inArray(schema.ratings.callId, calls.map((call) => call.id))));
  const answer = new Map<string, { stars: number } | "open">(given.map((row) => [row.callId, { stars: row.stars }]));
  for (const call of calls) {
    // Only a call of the last days can still be rated: each of those few has its record looked at properly.
    if (answer.has(call.id) || call.cancelledAt || call.endsAt.getTime() <= countedUpTo(now).getTime()) continue;
    if ((await ratingStateOf(call, now)) === "open") answer.set(call.id, "open");
  }
  return answer;
}

/**
 * One person rates the other after a call. Who gives it comes from the
 * login; who receives it, and in which role, comes from the call. The browser
 * supplies only the call and the stars. One rating per person per call. The
 * stars are saved at the press, with no button to confirm, so for
 * `RATING.changeMinutes` after the first press the same person can press
 * another star, and the rating changes (plans/157-next-call-first.md). Its
 * first moment is kept: the minutes are not started again by a change.
 */
export async function rateCall(input: { callId: string; raterId: string; stars: number; now: Date }): Promise<void> {
  if (!validStars(input.stars)) throw new RatingError(ENDED_REFUSALS.chooseStars);
  if (!UUID.test(input.callId)) throw new RatingError(ENDED_REFUSALS.callNotFound);
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, input.callId));
  const role = call ? roleOnCall(call, input.raterId) : null;
  // Someone who was not on the call gets the same answer whether or not it exists.
  if (!call || !role) throw new RatingError(ENDED_REFUSALS.callNotFound);
  const state = await ratingStateOf(call, input.now);
  if (state === "not_yet") throw new RatingError(ENDED_REFUSALS.rateNotYet);
  if (state === "too_late") throw new RatingError(ENDED_REFUSALS.rateTooLate, { days: RATING.windowDays });
  if (state === "never") throw new RatingError(ENDED_REFUSALS.rateNever);
  const saved = await db
    .insert(schema.ratings)
    .values({
      callId: call.id,
      raterId: input.raterId,
      ratedId: role === "host" ? call.customerId : call.hostId,
      ratedAs: role === "host" ? "customer" : "host",
      stars: input.stars,
      createdAt: input.now,
    })
    .onConflictDoNothing()
    .returning({ id: schema.ratings.id });
  if (saved.length > 0) return;
  // Rated already: the stars change while the minutes to change them are not over. Asked of the row itself, in the
  // one statement that writes, so that a press at the very end either changes it or does not.
  const changed = await db
    .update(schema.ratings)
    .set({ stars: input.stars })
    .where(and(eq(schema.ratings.callId, call.id), eq(schema.ratings.raterId, input.raterId), gt(schema.ratings.createdAt, new Date(input.now.getTime() - RATING.changeMinutes * 60_000))))
    .returning({ id: schema.ratings.id });
  if (changed.length === 0) throw new RatingError(ENDED_REFUSALS.rateAlready);
}

/**
 * What may be shown of the ratings several people received in one role, in
 * one query. A rating counts once the time to rate its call is over (7 days
 * after the booked end), never earlier. Ratings are taken in the order their
 * calls ended. So the person being rated cannot choose when a rating starts
 * to count or which ratings it is grouped with, and a rating that starts to
 * count is always added at the end. How they are grouped, and what a closed
 * account does, is in rules.ts. Null means "New".
 */
export async function averagesFor(ids: string[], as: "host" | "customer", now: Date, reader: Reader = db): Promise<Map<string, ShownAverage | null>> {
  const shown = new Map<string, ShownAverage | null>(ids.map((id) => [id, null]));
  if (ids.length === 0) return shown;
  const rows = await reader
    .select({ ratedId: schema.ratings.ratedId, raterId: schema.ratings.raterId, stars: schema.ratings.stars, raterClosed: sql<boolean>`${schema.user.closedAt} is not null` })
    .from(schema.ratings)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.ratings.callId))
    .innerJoin(schema.user, eq(schema.user.id, schema.ratings.raterId))
    // The same 7 days, counted the same way, as the rule that closes a call for rating.
    .where(and(inArray(schema.ratings.ratedId, ids), eq(schema.ratings.ratedAs, as), lte(schema.calls.endsAt, countedUpTo(now))))
    .orderBy(schema.calls.endsAt, schema.ratings.id);
  const perPerson = new Map<string, CountedRating[]>();
  for (const row of rows) {
    const list = perPerson.get(row.ratedId);
    if (list) list.push(row);
    else perPerson.set(row.ratedId, [row]);
  }
  for (const [id, ratings] of perPerson) shown.set(id, shownAverage(ratings));
  return shown;
}

/** The same for one person. */
export async function averageFor(id: string, as: "host" | "customer", now: Date): Promise<ShownAverage | null> {
  return (await averagesFor([id], as, now)).get(id) ?? null;
}

