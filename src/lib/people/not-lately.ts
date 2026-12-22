/**
 * The row "Haven't called lately" on a host's home page (plans/158-check-in.md, part B): up to three people who
 * were her customers in a call that happened, have no call coming with her, and have not called for longer than
 * their own rhythm allows (rhythm.ts). A press opens her conversation with that person.
 *
 * It is a suggestion to write to someone, so it errs on the side of showing nobody. Left out, and she is never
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
import { and, desc, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { keptOpenAt } from "@/lib/booking/bookings";
import { mayWrite } from "@/lib/conversations/rules";
import { checkInToday } from "@/lib/home/check-in";
import { NOT_LATELY_SHOWN, type NotLately } from "@/lib/home/not-lately";
import { checkInsAbout } from "@/lib/people/check-ins";
import { photosForHost } from "@/lib/profiles/photo";
import { conversationsOn } from "@/lib/safety/switches";
import { holdForNote, NoteError, openAndUnblocked, sentToHost, talked, wasCustomerOf } from "./contacts";
import { RHYTHM, rhythmOf } from "./rhythm";

const DAY_MS = 86_400_000;
/** How many past customers are looked at: the ones with the most calls. */
const LOOKED_AT = 40;
/** How many of each one's most recent calls are read for his rhythm: enough for his last five gaps. */
const CALLS_READ = 30;
/** A conversation either of them wrote in this lately keeps him off the row. */
const QUIET_DAYS = 30;

const { calls, bookings } = schema;

export async function notLately(hostId: string, timeZone: string | null | undefined, now: Date): Promise<NotLately[]> {
  // She must be able to write to a past customer at all: her page is open to everyone, she is not paused, and
  // messages are switched on. Nothing more is read for anyone else.
  const [me] = await db
    .select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt, status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden })
    .from(schema.user)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(eq(schema.user.id, hostId));
  if (!me || me.closedAt || me.pausedAt || me.status !== "approved" || me.hidden) return [];
  if (!(await conversationsOn())) return [];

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
  const lastCallIds = overdue.map((one) => one.lastCall.id);

  /** Between her and one of these people, whoever of the two is the host. */
  const between = (host: AnyPgColumn, customer: AnyPgColumn) => or(and(eq(host, hostId), inArray(customer, left)), and(eq(customer, hostId), inArray(host, left)));
  const otherOf = (row: { hostId: string; customerId: string }) => (row.hostId === hostId ? row.customerId : row.hostId);

  const [open, conversations, unfollowed, coming, stopped, asks, kept, proposed, reported, refunds, disputed, reminders, hidden] = await Promise.all([
    // Both accounts open, and no block either way.
    openAndUnblocked(hostId, left),
    db
      .select({ customerId: schema.conversations.customerId, mutedAt: schema.conversations.customerMutedAt, lastMessageAt: schema.conversations.lastMessageAt, hostLastWroteAt: schema.conversations.hostLastWroteAt })
      .from(schema.conversations)
      .where(and(eq(schema.conversations.hostId, hostId), inArray(schema.conversations.customerId, left))),
    db
      .select({ id: schema.follows.followerId })
      .from(schema.follows)
      .where(and(eq(schema.follows.hostId, hostId), inArray(schema.follows.followerId, left), isNotNull(schema.follows.unfollowedAt))),
    // A call still to come between the two, whoever hosts it.
    db
      .select({ hostId: calls.hostId, customerId: calls.customerId })
      .from(calls)
      .where(and(between(calls.hostId, calls.customerId), isNull(calls.cancelledAt), isNull(calls.safetyEndedAt), gt(calls.endsAt, now))),
    // A call between the two that was ever ended with the earlier button, "End call and report": the rule of
    // messages closes their conversation then, so he is not someone to suggest. ("End call now" is the ordinary
    // way to finish early, plans/116; a report or a block made after it is asked about here too.)
    db
      .select({ hostId: calls.hostId, customerId: calls.customerId })
      .from(calls)
      .where(and(between(calls.hostId, calls.customerId), isNotNull(calls.safetyEndedAt), isNull(calls.endedNowBy))),
    // A request really sent that has not ended (not one given up at the card step).
    db
      .select({ hostId: bookings.hostId, customerId: bookings.customerId })
      .from(bookings)
      .where(and(between(bookings.hostId, bookings.customerId), inArray(bookings.stage, ["waiting", "card", "paying"]), sentToHost())),
    // A kept time that is still open, by the one rule for that (an expired one does not count).
    db
      .select({ hostId: schema.keptTimes.hostId, customerId: schema.keptTimes.customerId })
      .from(schema.keptTimes)
      .where(and(between(schema.keptTimes.hostId, schema.keptTimes.customerId), keptOpenAt(now))),
    db
      .select({ hostId: schema.timeProposals.hostId, customerId: schema.timeProposals.customerId })
      .from(schema.timeProposals)
      .where(and(between(schema.timeProposals.hostId, schema.timeProposals.customerId), isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now))),
    db
      .select({ reporterId: schema.reports.reporterId, reportedId: schema.reports.reportedId })
      .from(schema.reports)
      .where(or(and(eq(schema.reports.reporterId, hostId), inArray(schema.reports.reportedId, left)), and(eq(schema.reports.reportedId, hostId), inArray(schema.reports.reporterId, left)))),
    // About his last call's own money: a refund he asked for, or his bank's dispute. (Not a membership month's.)
    db.select({ callId: schema.refundRequests.callId }).from(schema.refundRequests).where(inArray(schema.refundRequests.callId, lastCallIds)),
    db
      .select({ callId: schema.payments.callId })
      .from(schema.disputes)
      .innerJoin(schema.payments, eq(schema.payments.id, schema.disputes.paymentId))
      .where(inArray(schema.payments.callId, lastCallIds)),
    // Someone she has set a reminder about is on her list already.
    checkInsAbout(hostId, left),
    db
      .select({ id: schema.notLatelyHidden.customerId, hiddenAt: schema.notLatelyHidden.hiddenAt })
      .from(schema.notLatelyHidden)
      .where(and(eq(schema.notLatelyHidden.hostId, hostId), inArray(schema.notLatelyHidden.customerId, left))),
  ]);

  const out = new Set<string>([
    ...unfollowed.map((row) => row.id),
    ...[...coming, ...stopped, ...asks, ...kept, ...proposed].map(otherOf),
    ...reported.map((row) => (row.reporterId === hostId ? row.reportedId : row.reporterId)),
    ...reminders.keys(),
  ]);
  const troubled = new Set([...refunds, ...disputed].map((row) => row.callId));
  const conversationOf = new Map(conversations.map((row) => [row.customerId, row]));
  const hiddenAt = new Map(hidden.map((row) => [row.id, row.hiddenAt]));
  const quietSince = new Date(now.getTime() - QUIET_DAYS * DAY_MS);

  const shown = overdue
    .filter((one) => {
      if (!open.has(one.customerId) || out.has(one.customerId) || troubled.has(one.lastCall.id)) return false;
      // "×" holds until he has had another call with her.
      const pressed = hiddenAt.get(one.customerId);
      if (pressed && pressed > one.lastCall.startsAt) return false;
      const conversation = conversationOf.get(one.customerId);
      if (conversation?.lastMessageAt && conversation.lastMessageAt > quietSince) return false;
      // The rule of messages itself, with what was read above: may she write to him right now?
      return mayWrite(
        { role: "host", switchOn: true, blockedByMe: false, blockedByOther: false, paused: false, closed: false, otherClosed: false, aroundCall: false, talked: true, hostPagePublic: true, muted: Boolean(conversation?.mutedAt), hostLastWroteAt: conversation?.hostLastWroteAt ?? null },
        now,
      ).ok;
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
