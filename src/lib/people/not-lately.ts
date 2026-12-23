/**
 * The row "Haven't called lately" on a host's home page (plans/158-check-in.md, part B): up to three people who
 * were her customers in a call that happened, have no call coming with her, and have not called for longer than
 * their own rhythm allows (rhythm.ts). A press opens her conversation with that person.
 *
 * It is a suggestion to write to someone, so it errs on the side of showing nobody (the people every such row leaves
 * out are in suggest.ts). Left out, and she is never
 * told why: anyone with a call coming with her, a request to her that is alive, a time she keeps or times proposed
 * between the two; a closed account, a block or a report either way; someone who switched her messages off or
 * unfollowed her; a call between the two that was ever ended with the earlier button "End call and report"; a last
 * call with a refund asked for or a bank dispute; a conversation either of them wrote in during the last 30 days; anyone she may not write
 * to by the rule of messages; someone she has set a reminder about; and someone she took off the row with "×"
 * since his last call.
 *
 * What is read: only calls she hosted, of the people who can be on the row at all, and of each only his most recent. A fixed number of
 * questions, however many customers she has; one short question for someone who is not a host.
 */
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkInToday } from "@/lib/home/check-in";
import { NOT_LATELY_SHOWN, type NotLately } from "@/lib/home/not-lately";
import { checkInsAbout } from "@/lib/people/check-ins";
import { photosForHost } from "@/lib/profiles/photo";
import { holdForNote, NoteError, talked, wasCustomerOf } from "./contacts";
import { RHYTHM, rhythmOf } from "./rhythm";
import { hostMaySuggest, suggestable } from "./suggest";

const DAY_MS = 86_400_000;
/** How many past customers are looked at: the ones with the most calls. */
const LOOKED_AT = 40;
/** How many of each one's most recent calls are read for his rhythm: enough for his last five gaps. */
const CALLS_READ = 30;
/** A conversation either of them wrote in this lately keeps him off the row. */
const QUIET_DAYS = 30;

const { calls, bookings } = schema;

export async function notLately(hostId: string, timeZone: string | null | undefined, now: Date): Promise<NotLately[]> {
  // She must be able to write to a past customer at all (suggest.ts). Nothing more is read for anyone else.
  if (!(await hostMaySuggest(hostId))) return [];

  // Her past customers whose last call is long enough ago to be overdue by the shortest limit there is: the ones
  // with the most calls first, then the most recent. That is the row's own order.
  const count = sql<number>`count(*)`.mapWith(Number);
  const last = sql<Date>`max(${calls.startsAt})`.mapWith(calls.startsAt);
  const past = await db
    .select({ customerId: calls.customerId, calls: count, lastAt: last })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .where(and(eq(calls.hostId, hostId), talked(now)))
    .groupBy(calls.customerId)
    .having(sql`max(${calls.startsAt}) < ${new Date(now.getTime() - (RHYTHM.leastDays - 1) * DAY_MS).toISOString()}::timestamptz`)
    .orderBy(desc(sql`count(*)`), desc(sql`max(${calls.startsAt})`), calls.customerId)
    .limit(LOOKED_AT);
  if (past.length === 0) return [];
  const ids = past.map((one) => one.customerId);

  // Each one's most recent calls with her, for his rhythm: the day of each where she is. Never a whole history.
  const ranked = db
    .select({ id: calls.id, customerId: calls.customerId, startsAt: calls.startsAt, place: sql<number>`row_number() over (partition by ${calls.customerId} order by ${calls.startsAt} desc)`.mapWith(Number).as("place") })
    .from(calls)
    .innerJoin(bookings, eq(bookings.callId, calls.id))
    .where(and(eq(calls.hostId, hostId), inArray(calls.customerId, ids), talked(now)))
    .as("ranked");
  const theirCalls = await db.select({ id: ranked.id, customerId: ranked.customerId, startsAt: ranked.startsAt }).from(ranked).where(lte(ranked.place, CALLS_READ));
  const today = checkInToday(timeZone, now);
  const overdue: Array<{ customerId: string; lastDay: string; lastCall: (typeof theirCalls)[number] }> = [];
  for (const one of past) {
    const mine = theirCalls.filter((call) => call.customerId === one.customerId);
    if (mine.length === 0) continue;
    const lastCall = mine.reduce((latest, call) => (call.startsAt > latest.startsAt ? call : latest));
    const rhythm = rhythmOf(
      mine.map((call) => checkInToday(timeZone, call.startsAt)),
      today,
    );
    if (!rhythm?.overdue) continue;
    overdue.push({ customerId: one.customerId, lastDay: rhythm.lastDay, lastCall });
  }
  if (overdue.length === 0) return [];
  const left = overdue.map((one) => one.customerId);

  const [ok, reminders, hidden] = await Promise.all([
    // Who of them is someone to suggest at all: the one rule for that (suggest.ts).
    suggestable(
      hostId,
      overdue.map((one) => ({ customerId: one.customerId, callId: one.lastCall.id })),
      now,
    ),
    // Someone she has set a reminder about is on her list already.
    checkInsAbout(hostId, left),
    db
      .select({ id: schema.notLatelyHidden.customerId, hiddenAt: schema.notLatelyHidden.hiddenAt })
      .from(schema.notLatelyHidden)
      .where(and(eq(schema.notLatelyHidden.hostId, hostId), inArray(schema.notLatelyHidden.customerId, left))),
  ]);
  const hiddenAt = new Map(hidden.map((row) => [row.id, row.hiddenAt]));
  const quietSince = new Date(now.getTime() - QUIET_DAYS * DAY_MS);

  const shown = overdue
    .filter((one) => {
      const talk = ok.get(one.customerId);
      if (!talk || reminders.has(one.customerId)) return false;
      // "×" holds until he has had another call with her.
      const pressed = hiddenAt.get(one.customerId);
      if (pressed && pressed > one.lastCall.startsAt) return false;
      return !(talk.lastMessageAt && talk.lastMessageAt > quietSince);
    })
    .slice(0, NOT_LATELY_SHOWN);
  if (shown.length === 0) return [];

  const shownIds = shown.map((one) => one.customerId);
  const [people, photos] = await Promise.all([db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, shownIds)), photosForHost(hostId, shownIds)]);
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return shown.map((one) => ({ customerId: one.customerId, name: nameOf.get(one.customerId) ?? "Unknown", lastDay: one.lastDay, photoId: photos.get(one.customerId) ?? null }));
}

/**
 * "×": she takes this person off the row until he has had another call with her. Only for someone who was her
 * customer in a call that happened; anything else writes nothing.
 */
export async function hideNotLately(hostId: string, customerId: string, now: Date): Promise<boolean> {
  if (!customerId || customerId === hostId) return false;
  try {
    return await db.transaction(async (tx) => {
      // The notepad's own check, held until the row is written: both accounts open, no block. So a page she left
      // open cannot write about someone whose account has been closed or wiped since.
      await holdForNote(tx, hostId, customerId);
      if (!(await wasCustomerOf(hostId, customerId, now, tx))) return false;
      await tx
        .insert(schema.notLatelyHidden)
        .values({ hostId, customerId, hiddenAt: now })
        .onConflictDoUpdate({ target: [schema.notLatelyHidden.hostId, schema.notLatelyHidden.customerId], set: { hiddenAt: now } });
      return true;
    });
  } catch (error) {
    if (error instanceof NoteError) return false;
    throw error;
  }
}
