/**
 * "Maya Chen has room for your membership again" (plans/191-members-when-dates-are-taken-off.md, rule 3).
 *
 * A membership paused because the host's hours had no room never comes back by itself: the member resumes it. When
 * her hours hold it again he is told, on his home page (a row with "Resume" and an "×") and by one email for each
 * pause. Whether there is room is one reading, `couldResume` (./join.ts): what "Resume" itself checks, so the row
 * and the email never promise what the button then refuses. Everyone who fits is told; the first to resume gets
 * the room, and the others read on the page that it is taken.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueRoomBackEmail } from "./emails";
import { couldResume } from "./join";
import { lockCalendar } from "./locks";

const memberships = schema.memberships;
const NO_ROOM = "no_room";

export type RoomBackRow = { membershipId: string; /** The host's name, as her page says it. */ name: string };

/** The rows for one person's home page: their memberships paused for "no room" that could be resumed this minute, the row not closed. */
export async function roomBackRowsOf(customerId: string, now: Date): Promise<RoomBackRow[]> {
  const paused = await db
    .select({ id: memberships.id, hostId: memberships.hostId })
    .from(memberships)
    .where(and(eq(memberships.customerId, customerId), eq(memberships.status, "paused"), eq(memberships.pausedReason, NO_ROOM), isNull(memberships.roomBackClosedAt)))
    .orderBy(memberships.pausedAt);
  if (paused.length === 0) return [];
  const fits: typeof paused = [];
  for (const one of paused) {
    if (await db.transaction(async (tx) => (await couldResume(tx, { id: one.id, hostId: one.hostId, customerId }, now)) !== null)) fits.push(one);
  }
  if (fits.length === 0) return [];
  const hosts = fits.map((one) => one.hostId);
  const profiles = new Map((await db.select({ userId: schema.hostProfiles.userId, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, hosts))).map((row) => [row.userId, row.displayName]));
  return fits.flatMap((one) => (profiles.has(one.hostId) ? [{ membershipId: one.id, name: profiles.get(one.hostId)! }] : []));
}

/** "×" on the row: it is gone for this pause. Only the member's own membership; anything else changes nothing. */
export async function putRoomBackAway(customerId: string, membershipId: string, now: Date): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(membershipId)) return false;
  const changed = await db
    .update(memberships)
    .set({ roomBackClosedAt: now })
    .where(and(eq(memberships.id, membershipId.toLowerCase()), eq(memberships.customerId, customerId), eq(memberships.status, "paused"), isNull(memberships.roomBackClosedAt)))
    .returning({ id: memberships.id });
  return changed.length > 0;
}

/**
 * The helper's step: every member paused for "no room" who was not told yet, and whose membership could be resumed
 * now, gets the email, once. The email and the mark are written in one step, under her calendar's lock (the lock
 * "Resume" and a change of her hours take), so a change of her hours at the same moment is seen before or after,
 * never half.
 */
export async function tellRoomBack(now: Date, log: (what: string, error: unknown) => void = () => undefined): Promise<void> {
  const waiting = await db
    .select({ id: memberships.id, hostId: memberships.hostId, customerId: memberships.customerId })
    .from(memberships)
    .where(and(eq(memberships.status, "paused"), eq(memberships.pausedReason, NO_ROOM), isNull(memberships.roomBackToldAt)));
  for (const one of waiting) {
    await db
      .transaction(async (tx) => {
        await lockCalendar(tx, one.hostId);
        const membership = await couldResume(tx, one, now);
        if (!membership || membership.pausedReason !== NO_ROOM || membership.roomBackToldAt) return;
        await queueRoomBackEmail(tx, membership);
        await tx.update(memberships).set({ roomBackToldAt: now }).where(eq(memberships.id, membership.id));
      })
      .catch((error: unknown) => log("could not tell a member that there is room again; will retry", error));
  }
}
