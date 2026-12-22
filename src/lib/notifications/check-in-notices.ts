/**
 * The phone notification of "Remind me to check in" (plans/158-check-in.md, part 2): "You have a reminder.", with
 * no name. Written by the helper once for each setting, from 9 in the morning of the reminder's day where she is
 * (the time zone saved when the helper looks; the world's clock when none is saved).
 *
 * Left for a later round, not dropped: while she is in a call (the founder, 19 December 2026), and while the
 * reminder is hidden from her (a block, his account closed). There is no email for a reminder.
 *
 * A setting is marked as told whether or not she has a phone, so each is looked at once. One she has set afresh
 * has a new number and is told on its own day; the notification of the old one is no longer so, and is not sent.
 */
import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkInTellNow, checkInToday } from "@/lib/home/check-in";
import { hasAskedHost } from "@/lib/people/contacts";
import { queueNotice } from "./phone-notices";

const checkIns = schema.checkIns;

/** The key of a setting's notification: its own number, never the customer's. */
export const checkInNoticeKey = (id: string) => `check-in:${id}`;

export async function writeCheckInNotices(now: Date): Promise<number> {
  // The day that is furthest ahead anywhere in the world: no reminder for a later day is due for anyone.
  const latestToday = checkInToday("Pacific/Kiritimati", now);
  const waiting = await db
    .select({ id: checkIns.id, hostId: checkIns.hostId, customerId: checkIns.customerId, day: checkIns.dueDay, timeZone: schema.user.timeZone })
    .from(checkIns)
    .innerJoin(schema.user, eq(schema.user.id, checkIns.hostId))
    .where(and(isNull(checkIns.toldAt), lte(checkIns.dueDay, latestToday), isNull(schema.user.closedAt)));
  let written = 0;
  for (const row of waiting) {
    if (!checkInTellNow(row.day, row.timeZone, now)) continue;
    if (!(await hasAskedHost(row.hostId, row.customerId))) continue;
    // A call of hers, in either role, that is under way by its booked time.
    const inCall = await db
      .select({ id: schema.calls.id })
      .from(schema.calls)
      .where(and(or(eq(schema.calls.hostId, row.hostId), eq(schema.calls.customerId, row.hostId)), lte(schema.calls.startsAt, now), gt(schema.calls.endsAt, now), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt)))
      .limit(1);
    if (inCall.length > 0) continue;
    await db.transaction(async (tx) => {
      // Marked and written in one step, and only by the helper that marks it: two helpers never write it twice.
      const mine = await tx.update(checkIns).set({ toldAt: now }).where(and(eq(checkIns.id, row.id), isNull(checkIns.toldAt))).returning({ id: checkIns.id });
      if (mine.length === 0) return;
      await queueNotice(tx, { to: row.hostId, kind: "check_in", key: checkInNoticeKey(row.id), aboutId: row.id });
      written++;
    });
  }
  return written;
}
