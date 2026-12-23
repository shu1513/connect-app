/**
 * Post results (plans/161-post-results.md), part 2: counting a request for the post that brought it. Apart from
 * the rest of the counting (result-counting.ts) so that the steps which send a request load only this.
 */
import { and, eq, gt, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { dayOf } from "@/lib/home/rules";
import { sentToHost } from "@/lib/people/contacts";
import { switches } from "@/lib/safety/switches";
import { countedSince, pressedSince } from "./result-rules";

const videos = schema.networkPosts;
const texts = schema.textPosts;
const presses = schema.postPresses;
const days = schema.postRequestDays;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** How long the count waits for a line that something else holds, before it gives up and the request goes on uncounted. */
export const COUNT_WAIT_MS = 1500;

/**
 * A request was just sent to a host (R3 to R6), inside the database step that sends it: if the customer pressed
 * her name on one of her posts in the last 30 minutes, that post gets the request, while it is in its first 7
 * days. And one "from a new person" when he had never sent her a request before this one (R14). The note stays
 * its 30 minutes, so a second request in that time counts too.
 *
 * Part 5: when a post of hers really got the request, the day's number goes up too: "Maya, 12 December: 3", the
 * day of the request's own time on her clock, kept with her time zone. No names, no post. It is what the graph of
 * her requests draws in a second colour. A press just before the post's 7th day and a request just after it counts
 * for nothing, and so adds nothing to the day. Both counts are this one small step: if either fails, both are undone.
 *
 * Counting must never stand in the way of a request: it runs in a step of its own inside the caller's step, and
 * whatever goes wrong in it is undone alone and only written to the log. Two things keep it from holding a
 * request up. It waits at most a second and a half for a line something else holds (the helper reading her
 * videos, say), then gives up. And it takes her account's line before her post's, the order in which closing her
 * account takes them: the request's own step needs her account's line later (her calendar), so taking her post
 * first could leave the two waiting for each other.
 */
export async function countRequestInStep(tx: Tx, request: { id: string; hostId: string; customerId: string }, now: Date): Promise<void> {
  try {
    await tx.transaction(async (step) => {
      if (!(await switches(step)).postResults) return;
      const [press] = await step
        .select({ postId: presses.postId, text: presses.text })
        .from(presses)
        // Not a press after the request either: one made in another tab while this request waited for its turn.
        .where(and(eq(presses.customerId, request.customerId), eq(presses.hostId, request.hostId), gt(presses.pressedAt, pressedSince(now)), lte(presses.pressedAt, now)));
      if (!press) return;
      const [before] = await step
        .select({ id: schema.bookings.id })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.hostId, request.hostId), eq(schema.bookings.customerId, request.customerId), ne(schema.bookings.id, request.id), sentToHost()))
        .limit(1);
      const fresh = before ? 0 : 1;
      // The short wait is for this step alone: it is put back before the step ends (and by itself if the step fails).
      const [{ was }] = (await step.execute(sql`select current_setting('lock_timeout') as was`)) as unknown as { was: string }[];
      await step.execute(sql`select set_config('lock_timeout', ${`${COUNT_WAIT_MS}ms`}, true)`);
      const [host] = await step.select({ id: schema.user.id, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, request.hostId)).for("key share");
      // Only a post that is hers: the note names the host it was written for.
      const counted = press.text
        ? await step.update(texts).set({ resultRequests: sql`${texts.resultRequests} + 1`, resultNewRequests: sql`${texts.resultNewRequests} + ${fresh}` }).where(and(eq(texts.id, press.postId), eq(texts.userId, request.hostId), gt(texts.createdAt, countedSince(now)))).returning({ id: texts.id })
        : await step.update(videos).set({ resultRequests: sql`${videos.resultRequests} + 1`, resultNewRequests: sql`${videos.resultNewRequests} + ${fresh}` }).where(and(eq(videos.id, press.postId), eq(videos.userId, request.hostId), gt(videos.createdAt, countedSince(now)))).returning({ id: videos.id });
      if (host && counted.length > 0) {
        // A day counted in another time zone than hers of now is not shown any more: it starts again at one.
        const zone = host.timeZone ?? "UTC";
        await step
          .insert(days)
          .values({ hostId: request.hostId, day: dayOf(now, zone), timeZone: zone, requests: 1 })
          .onConflictDoUpdate({ target: [days.hostId, days.day], set: { requests: sql`case when ${days.timeZone} = ${zone} then ${days.requests} + 1 else 1 end`, timeZone: zone } });
      }
      await step.execute(sql`select set_config('lock_timeout', ${was}, true)`);
    });
  } catch (error) {
    // Never the error itself: a database error can carry the statement's values.
    console.error(`[post results] a request was not counted for a post (${error instanceof Error ? error.name : "unknown error"})`);
  }
}
