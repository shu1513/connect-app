/**
 * What a customer's own block costs him (plans/143-a-block-follows-the-cancelling-rule.md; the founder, 17 December
 * 2026: "so customer can't avoid the late charge by blocking"). A call he booked with a host he then blocked is his
 * own cancellation: free inside its free time, the booked price after it.
 *
 * One exception: a report. A report also blocks, and a person who reports someone is not charged for the calls that
 * end with it. That holds for the calls that stood when the report was made, and for no later one: a report of long
 * ago, an unblock and a new booking do not make a new block free.
 *
 * The one rule, asked by everything that cancels a call across a block: the block itself (blocks.ts), the clean-up
 * of a membership the block ended (membership/ending.ts), and a cancellation by hand (payments/cancel.ts). Kept
 * tiny, like block-check.ts, so any of them can ask without pulling in the rest.
 */
import { and, eq, gte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAboutAPost } from "./report-words";

type Reader = Pick<typeof db, "select">;
type OfCall = { hostId: string; customerId: string; createdAt: Date };

/** Whether the call's customer reported its host (the person, not a post of hers) at or after the moment the call was booked. */
export async function reportCovers(call: OfCall, reader: Reader = db): Promise<boolean> {
  const reports = await reader
    .select({ context: schema.reports.context })
    .from(schema.reports)
    .where(and(eq(schema.reports.reporterId, call.customerId), eq(schema.reports.reportedId, call.hostId), gte(schema.reports.createdAt, call.createdAt)));
  return reports.some((report) => !isAboutAPost(report.context));
}

/**
 * Whether cancelling this call across the block between its two people is the customer's own cancellation, with
 * its rule: he blocked the host, she did not block him, and no report of his covers the call. In every other case
 * it is Connect's cancellation, and free.
 *
 * `hisBlockStands`: said by the block itself, which has just written the customer's block. It does not read that
 * line again, so an "unblock" sent a moment after the block cannot make the calls it is still cancelling free.
 */
export async function cancelsAsOwn(call: OfCall, reader: Reader = db, known: { hisBlockStands?: boolean } = {}): Promise<boolean> {
  const blocks = await reader
    .select({ blockerId: schema.blocks.blockerId })
    .from(schema.blocks)
    .where(or(and(eq(schema.blocks.blockerId, call.customerId), eq(schema.blocks.blockedId, call.hostId)), and(eq(schema.blocks.blockerId, call.hostId), eq(schema.blocks.blockedId, call.customerId))));
  const his = known.hisBlockStands || blocks.some((block) => block.blockerId === call.customerId);
  if (!his || blocks.some((block) => block.blockerId === call.hostId)) return false;
  return !(await reportCovers(call, reader));
}
