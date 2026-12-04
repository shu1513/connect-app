/**
 * "Last active": the one date the app keeps about when a person who hosts last gave a sign of life
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 6). A host's earnings wait at Connect until
 * she collects them; later parts of that plan will remind a host who has been silent and then send
 * them, and they will count her silence from this date. Nothing reads it yet. The sign-in records
 * cannot serve: they are deleted a year after they ran out.
 *
 * What moves the date: signing in, using a sign-in that is still valid, joining a call, pressing
 * "Collect earnings", and becoming a host. Nothing Connect does moves it: not an email from Connect,
 * not money the app sends by itself, not a customer's booking.
 *
 * Only for a person who has a host profile. For someone who only books calls nothing is written:
 * there are no earnings to wait, so there is no reason to keep the date.
 */
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";

type Writer = Pick<typeof db, "update">;

/** The date is not written again within this time: a person who clicks around writes it once an hour at most. */
export const NOTE_AGAIN_AFTER_MS = 3_600_000;

/**
 * Writes down that this person gave a sign of life at `at`, if they host. The date only ever moves
 * forward, and by no less than an hour at a time. Inside a step that has just made the host profile,
 * pass that step as `writer`, so that the profile is seen.
 */
export async function noteHostActive(userId: string, at: Date = new Date(), writer: Writer = db): Promise<void> {
  await writer
    .update(schema.user)
    .set({ hostLastActiveAt: at })
    .where(
      and(
        eq(schema.user.id, userId),
        // (The person is named by the id handed in, not by the outer row: see the note on inner queries in messages.)
        sql`exists (select 1 from ${schema.hostProfiles} where ${schema.hostProfiles.userId} = ${userId})`,
        or(isNull(schema.user.hostLastActiveAt), lt(schema.user.hostLastActiveAt, new Date(at.getTime() - NOTE_AGAIN_AFTER_MS))),
      ),
    );
}

/** The quiet write gives up after this long when another step holds the person's row (a collection does, for one). */
const QUIET_WAITS_MS = 2_000;

/**
 * The same, for places where the date is a side note to what the person came to do (signing in,
 * joining a call, collecting): a failure to write it is logged and never stops them, and it never
 * keeps them waiting for long either.
 */
export async function noteHostActiveQuietly(userId: string, at?: Date): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql.raw(`set local lock_timeout = ${QUIET_WAITS_MS}`));
      await noteHostActive(userId, at, tx);
    });
  } catch (error) {
    console.error(`[last active] could not write the date for ${userId}`, error);
  }
}
