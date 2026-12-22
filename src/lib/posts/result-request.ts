/**
 * Post results (plans/161-post-results.md), part 2: counting a request for the post that brought it. Apart from
 * the rest of the counting (result-counting.ts) so that the steps which send a request load only this.
 */
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { sentToHost } from "@/lib/people/contacts";
import { switches } from "@/lib/safety/switches";
import { countedSince, pressedSince } from "./result-rules";

const videos = schema.networkPosts;
const texts = schema.textPosts;
const presses = schema.postPresses;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A request was just sent to a host (R3 to R6), inside the database step that sends it: if the customer pressed
 * her name on one of her posts in the last 30 minutes, that post gets the request, while it is in its first 7
 * days. And one "from a new person" when he had never sent her a request before this one (R14). The note stays
 * its 30 minutes, so a second request in that time counts too.
 *
 * Counting must never stand in the way of a request: it runs in a step of its own inside the caller's step, and
 * whatever goes wrong in it is undone alone and only written to the log.
 */
export async function countRequestInStep(tx: Tx, request: { id: string; hostId: string; customerId: string }, now: Date): Promise<void> {
  try {
    await tx.transaction(async (step) => {
      if (!(await switches(step)).postResults) return;
      const [press] = await step
        .select({ postId: presses.postId, text: presses.text })
        .from(presses)
        .where(and(eq(presses.customerId, request.customerId), eq(presses.hostId, request.hostId), gt(presses.pressedAt, pressedSince(now))));
      if (!press) return;
      const [before] = await step
        .select({ id: schema.bookings.id })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.hostId, request.hostId), eq(schema.bookings.customerId, request.customerId), ne(schema.bookings.id, request.id), sentToHost()))
        .limit(1);
      const fresh = before ? 0 : 1;
      // Only a post that is hers: the note names the host it was written for.
      if (press.text) {
        await step.update(texts).set({ resultRequests: sql`${texts.resultRequests} + 1`, resultNewRequests: sql`${texts.resultNewRequests} + ${fresh}` }).where(and(eq(texts.id, press.postId), eq(texts.userId, request.hostId), gt(texts.createdAt, countedSince(now))));
      } else {
        await step.update(videos).set({ resultRequests: sql`${videos.resultRequests} + 1`, resultNewRequests: sql`${videos.resultNewRequests} + ${fresh}` }).where(and(eq(videos.id, press.postId), eq(videos.userId, request.hostId), gt(videos.createdAt, countedSince(now))));
      }
    });
  } catch (error) {
    // Never the error itself: a database error can carry the statement's values.
    console.error(`[post results] a request was not counted for a post (${error instanceof Error ? error.name : "unknown error"})`);
  }
}
