import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { SLOT_STRIP } from "./slot-strip";

type Taken = { startsAt: string; endsAt: string; kind: "call" | "kept" };

/**
 * What a person already has in the weeks of the times they asked for (plans/141): their calls, as customer or as
 * host. For the small week beside each of their own requests on the home page, the same picture a host has beside
 * the requests sent to her (`SlotStrip`, request-list.tsx), and on the page of one request opened from there
 * (plans/143). One look for the whole list. Null when there are more
 * calls than are read: a small week that leaves some out could show a taken time as free, so then none is drawn.
 */
export async function weeksOfOwnAsks(userId: string, starts: string[]): Promise<((start: string) => Taken[]) | null> {
  if (starts.length === 0) return () => [];
  const around = SLOT_STRIP.daysAround * 24 * 60 * 60_000;
  const moments = starts.map((start) => Date.parse(start));
  const calls = await db
    .select({ startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt })
    .from(schema.calls)
    .where(
      and(
        or(eq(schema.calls.hostId, userId), eq(schema.calls.customerId, userId)),
        isNull(schema.calls.cancelledAt),
        // A call that was ended before it began takes none of their time.
        or(isNull(schema.calls.safetyEndedAt), gt(schema.calls.safetyEndedAt, schema.calls.startsAt)),
        or(...moments.map((at) => and(lt(schema.calls.startsAt, new Date(at + around)), gt(schema.calls.endsAt, new Date(at - around))))),
      ),
    )
    .limit(SLOT_STRIP.most + 1);
  if (calls.length > SLOT_STRIP.most) return null;
  return (start) => {
    const at = Date.parse(start);
    return calls
      .filter((call) => call.startsAt.getTime() < at + around && call.endsAt.getTime() > at - around)
      .map((call) => ({ startsAt: call.startsAt.toISOString(), endsAt: call.endsAt.toISOString(), kind: "call" as const }));
  };
}
