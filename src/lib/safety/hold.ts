/**
 * "On hold" (plans/179-someone-else-took-my-call-without-staff.md, part 3): what a second customer's report
 * "Someone else took my call" does to a host, in the place of the account pause it used to set off.
 *
 * A host on hold takes nothing NEW: no request, no booking, no "Call now", no new member, and "Available now" is
 * off. To other people her page says what it says for a host who is not taking calls. **Nothing she has is
 * touched:** her booked calls stay, her waiting requests stay (she cannot accept them until the hold is lifted),
 * her members and their months run on, no money moves. The founder, 25 December 2026: a paused host must not lose
 * her appointments or her members, "because a customer could do this maliciously".
 *
 * So this file is read only where something new begins. It is NOT read where the pause for missed calls
 * (plans/99-host-misses-calls.md) cancels, pays back or stops a renewal: a hold does none of that.
 *
 * It lifts by itself: when she passes a face check from her own pages or at the door of a call, when a new ID check
 * stands for that check, or when staff compared by eye (face-check.ts, new-id.ts, reports.ts). While staff's
 * switch has the face check off, nobody can be asked for one, so a hold is not in effect and none is placed.
 *
 * Nothing of the reports is read here, so the files that are read by the reports can read this one.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { switches } from "./switches";

type Reader = Pick<typeof db, "select">;
type Writer = Pick<typeof db, "select" | "update">;

/** Whether a hold that is written down is in effect: not while the face check is switched off. (Asked only for a host who has one.) */
export async function holdCounts(reader: Reader, onHoldAt: Date | null | undefined): Promise<boolean> {
  return Boolean(onHoldAt) && !(await switches(reader)).faceCheckOff;
}

/** Since when this host is on hold, or null when she is not (or the hold is not in effect). */
export async function holdOf(reader: Reader, hostId: string): Promise<Date | null> {
  const [profile] = await reader.select({ onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return profile?.onHoldAt && (await holdCounts(reader, profile.onHoldAt)) ? profile.onHoldAt : null;
}

export const isOnHold = async (reader: Reader, hostId: string): Promise<boolean> => (await holdOf(reader, hostId)) !== null;

/**
 * Takes a hold back without a check, inside the step that found a report disproved (the call's record shows the
 * two never met): the caller has counted that two customers no longer stand. The count's start is not moved: the
 * reports that still stand keep counting.
 */
export async function dropHoldIn(tx: Writer, hostId: string, now: Date): Promise<void> {
  await tx.update(schema.hostProfiles).set({ onHoldAt: null, updatedAt: now }).where(eq(schema.hostProfiles.userId, hostId));
}

/**
 * Lifts a hold, inside the step that found the reason for it. The moment is kept: reports from before it no
 * longer count toward a second one (decision 15). False when she was not on hold: then nothing is written, and
 * the count is not moved.
 */
export async function liftHoldIn(tx: Writer, hostId: string, now: Date): Promise<boolean> {
  const [profile] = await tx.select({ onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)).for("update");
  if (!profile?.onHoldAt) return false;
  await tx.update(schema.hostProfiles).set({ onHoldAt: null, holdLiftedAt: now, updatedAt: now }).where(eq(schema.hostProfiles.userId, hostId));
  return true;
}
