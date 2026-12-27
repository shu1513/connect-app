/**
 * A host's own price changes (plans/161-post-results.md, part 5, F20): kept from the moment this is online, each
 * time her price really changes, so that the graph of her requests can mark the day. Hers alone: nothing about a
 * customer. Kept for 35 days (src/lib/retention.ts) and deleted with her account.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { firstLength, readLengths } from "@/lib/booking/rules";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The length the words are said for when she has no calendar yet, or it offers no length: 30 minutes. */
const LENGTH_WITHOUT_CALENDAR = 30;

/**
 * Her price per 15 minutes changed, inside the step that changed it (her own save, or the founder lowering her
 * highest price under the price she has). Whoever calls this holds her profile's line and has seen that her
 * account is not closed: a closed account gets no history.
 *
 * The words on her graph are said for one length, "$50.00 → $60.00 for 30 minutes": the one a customer sees chosen
 * first on her page at this moment, read from her calendar as it is (no calendar is made for it). A change from or
 * to a price of zero is not written: the graph never says "free".
 */
export async function notePriceChangeInStep(tx: Tx, change: { hostId: string; wasPer15Cents: number; nowPer15Cents: number; at: Date; /** The money both prices are in (plans/182): a change of the money itself is not written, the two are not of one kind. */ currency: string }): Promise<void> {
  if (change.wasPer15Cents === change.nowPer15Cents || change.wasPer15Cents <= 0 || change.nowPer15Cents <= 0) return;
  const [calendar] = await tx.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, change.hostId));
  await tx.insert(schema.hostPriceChanges).values({
    hostId: change.hostId,
    changedAt: change.at,
    wasPer15Cents: change.wasPer15Cents,
    nowPer15Cents: change.nowPer15Cents,
    currency: change.currency,
    lengthMinutes: (calendar ? firstLength(readLengths(calendar.lengths)) : null) ?? LENGTH_WITHOUT_CALENDAR,
  });
}
