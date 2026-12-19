/**
 * The end of "Tell me when a time opens" for one pair (plans/149-tell-me-when-a-time-opens.md): the row is
 * deleted, in the caller's own database step. Kept tiny and apart from the rest, so the places where a call is
 * agreed can call it without pulling in the round.
 */
import { and, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";

type Deleter = Pick<typeof db, "delete">;

/** It ends when he books a call with her: she accepted his request, he booked a kept time, or he booked as a member. */
export async function endWaitInStep(tx: Deleter, customerId: string, hostId: string): Promise<void> {
  await tx.delete(schema.timeWaits).where(and(eq(schema.timeWaits.customerId, customerId), eq(schema.timeWaits.hostId, hostId)));
}

/** Everything a person waits for, and everyone who waits for them: gone with a closed or deleted account. */
export async function endWaitsOfInStep(tx: Deleter, userId: string): Promise<void> {
  await tx.delete(schema.timeWaits).where(or(eq(schema.timeWaits.customerId, userId), eq(schema.timeWaits.hostId, userId)));
}
