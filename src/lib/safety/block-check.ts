/** Whether either of two people has blocked the other. Kept tiny so any code can ask without pulling in the rest. */
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";

type Reader = Pick<typeof db, "select">;

export async function isBlockedEitherWay(a: string, b: string, reader: Reader = db): Promise<boolean> {
  const [row] = await reader
    .select({ blockerId: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(or(and(eq(schema.blocks.blockerId, a), eq(schema.blocks.blockedId, b)), and(eq(schema.blocks.blockerId, b), eq(schema.blocks.blockedId, a))))
    .limit(1);
  return Boolean(row);
}

/**
 * Whether a call between two people still stands that is yet to come: not cancelled, and not ended
 * with the call's button. Asked about a pair one of whom has blocked the other: blocking cancels
 * their calls to come, and when it could not cancel one, blocking again tries once more. So the
 * phone app offers "Block" again for as long as this says yes, on a request's screen and on a
 * conversation's alike.
 */
export async function callStillToCome(a: string, b: string, now: Date, reader: Reader = db): Promise<boolean> {
  const [call] = await reader
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .where(
      and(
        or(and(eq(schema.calls.hostId, a), eq(schema.calls.customerId, b)), and(eq(schema.calls.hostId, b), eq(schema.calls.customerId, a))),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.safetyEndedAt),
        gt(schema.calls.startsAt, now),
      ),
    )
    .limit(1);
  return Boolean(call);
}
