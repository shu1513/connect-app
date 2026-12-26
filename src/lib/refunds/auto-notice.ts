/**
 * The home row "Sam requested and got an automatic refund" (plans/177-automatic-refund-row-and-my-calls.md, part 1):
 * which requests have one, when a showing is counted, and how it is put away.
 *
 * Only a request the app answered by itself on a call she hosted (`askForRefund` writes `autoNoticeShown: 0` with
 * that answer and with no other). The row leaves in three ways (the founder, 25 December 2026):
 *   - she presses its "×";
 *   - the notice itself has been on her own screen, any way she got there;
 *   - it has been shown twice. One showing is one look at her home page; a look within the hour after it is the
 *     same showing. After the second showing's hour it is gone. There is no limit in days.
 *
 * Drawing a page never writes: a showing is counted by the browser's own request once her home page is in front of
 * her, and by the phone app's own step. Every question here asks for the call's host by her id: a request from
 * anybody else, the founder's look included, changes nothing.
 */
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AutoRefundRow } from "@/lib/home/refund-row";

export const AUTO_NOTICE = {
  /** On how many looks at her home page the row is shown at most. */
  showings: 2,
  /** A look this soon after the last counted one is the same showing. */
  showingMinutes: 60,
  /** The newest this many: a host with more sees the next ones as these leave. */
  rowsAtMost: 20,
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const R = schema.refundRequests;

/** A request the app answered by itself, with nobody named, whose row has not been put away. */
const stillOut = () => and(eq(R.status, "answered"), eq(R.decidedAs, "admin"), isNull(R.decidedBy), isNotNull(R.autoNoticeShown), isNull(R.autoNoticePutAwayAt));
/** The calls she hosted, asked of the database itself in the statement that writes. */
const herCalls = (hostId: string) => db.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.hostId, hostId));
const showingBegan = (now: Date) => new Date(now.getTime() - AUTO_NOTICE.showingMinutes * 60_000);

/** The rows for her home page right now, the newest answer first. */
export async function autoRefundRowsOf(hostId: string, now: Date): Promise<AutoRefundRow[]> {
  const rows = await db
    .select({ callId: schema.calls.id, name: schema.user.name, startsAt: schema.calls.startsAt })
    .from(R)
    .innerJoin(schema.calls, eq(schema.calls.id, R.callId))
    .innerJoin(schema.user, eq(schema.user.id, schema.calls.customerId))
    .where(
      and(
        stillOut(),
        eq(schema.calls.hostId, hostId),
        // Not yet shown twice, or the second showing is still going on.
        or(lt(R.autoNoticeShown, AUTO_NOTICE.showings), gt(R.autoNoticeLastShownAt, showingBegan(now))),
      ),
    )
    .orderBy(desc(R.decidedAt))
    .limit(AUTO_NOTICE.rowsAtMost);
  return rows.map((row) => ({ callId: row.callId, name: row.name, startsAt: row.startsAt.toISOString() }));
}

/**
 * Her home page is in front of her with these rows on it: one showing more for each that is not inside a showing
 * already. One statement, which asks its conditions of the rows it writes: two tabs, or the website and the app at
 * the same moment, count once.
 */
export async function countAutoNoticeShowing(hostId: string, callIds: unknown, now: Date): Promise<void> {
  if (!Array.isArray(callIds)) return;
  const ids = [...new Set(callIds.filter((id): id is string => typeof id === "string" && UUID.test(id)))].slice(0, AUTO_NOTICE.rowsAtMost);
  if (ids.length === 0) return;
  await db
    .update(R)
    .set({ autoNoticeShown: sql`${R.autoNoticeShown} + 1`, autoNoticeLastShownAt: now })
    .where(
      and(
        stillOut(),
        inArray(R.callId, ids),
        inArray(R.callId, herCalls(hostId)),
        lt(R.autoNoticeShown, AUTO_NOTICE.showings),
        or(isNull(R.autoNoticeLastShownAt), lte(R.autoNoticeLastShownAt, showingBegan(now))),
      ),
    );
}

/** She pressed "×", or the notice itself was on her screen. Whether a row was put away by this. */
export async function putAutoNoticeAway(hostId: string, callId: unknown, now: Date): Promise<boolean> {
  if (typeof callId !== "string" || !UUID.test(callId)) return false;
  const done = await db
    .update(R)
    .set({ autoNoticePutAwayAt: now })
    .where(and(stillOut(), eq(R.callId, callId), inArray(R.callId, herCalls(hostId))))
    .returning({ id: R.id });
  return done.length > 0;
}

/** Whether this request still has its row out: the call's page asks, to know whether to report that its notice was seen. */
export function autoNoticeOut(request: { status: string; decidedAs: string | null; decidedBy: string | null; autoNoticeShown: number | null; autoNoticePutAwayAt: Date | null }): boolean {
  return request.status === "answered" && request.decidedAs === "admin" && request.decidedBy === null && request.autoNoticeShown !== null && request.autoNoticePutAwayAt === null;
}

/** The same, asked of the database for one call of hers: the phone apps' answer says whether to report the notice as seen. */
export async function autoNoticeOutFor(hostId: string, callId: string): Promise<boolean> {
  if (!UUID.test(callId)) return false;
  const [row] = await db.select({ id: R.id }).from(R).where(and(stillOut(), eq(R.callId, callId), inArray(R.callId, herCalls(hostId))));
  return Boolean(row);
}
