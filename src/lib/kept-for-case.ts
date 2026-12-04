/**
 * "There is a case, keep this": rule 2 of plans/81-do-not-delete-yet.md.
 *
 * Maria's lawyer sends a letter, or the police phone about a report. The app cannot know that, so
 * staff tell it: one button on a report, and one on a refund request. While it is on, the timers
 * leave that record alone (the picture of the report, or the texts of the request) and the emails
 * that belong to it (`stillNeeded` in src/lib/still-needed.ts). Nothing else is held: not the
 * other records of the same call, and not the person's name or address. A mark never switches
 * itself off; staff press "The case is over".
 *
 * What is stored on the record: since when, and by whom. The reason staff gave, and each press,
 * on and off, are in the record of staff actions (`admin_actions`), which is only ever added to.
 * Only staff see any of this.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { recordAdminAction } from "@/lib/safety/audit";

/** Refused, in a sentence staff can read. Nothing was changed. */
export class KeepError extends Error {}

export type KeptKind = "report" | "request";
export const KEEP_REASON_MAX = 300;

/** What each press is called in the record of staff actions. */
export const KEEP_ACTIONS = {
  report: { on: "report kept for a case", off: "report: the case is over" },
  request: { on: "refund request kept for a case", off: "refund request: the case is over" },
};

const NUMBER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = "That record was not found. Reload the page and try again.";

/** The record's own row, as far as a mark needs it: the person staff's action is filed under, and the mark. */
async function recordOf(kind: KeptKind, id: string) {
  if (!NUMBER.test(id)) return null;
  if (kind === "report") {
    const [row] = await db.select({ id: schema.reports.id, personId: schema.reports.reportedId, keptSince: schema.reports.keptSince }).from(schema.reports).where(eq(schema.reports.id, id));
    return row ?? null;
  }
  const [row] = await db.select({ id: schema.refundRequests.id, personId: schema.refundRequests.customerId, keptSince: schema.refundRequests.keptSince }).from(schema.refundRequests).where(eq(schema.refundRequests.id, id));
  return row ?? null;
}

/** Staff switch the mark on, with a reason. Pressed twice, the second press changes nothing and says so. */
export async function keepForCase(input: { kind: KeptKind; id: string; adminId: string; reason: string; now?: Date }): Promise<void> {
  const reason = input.reason.trim().replace(/\s+/g, " ");
  if (!reason) throw new KeepError("Write in one sentence why this must be kept, for example who asked for it.");
  if (reason.length > KEEP_REASON_MAX) throw new KeepError(`Keep the reason to ${KEEP_REASON_MAX} characters.`);
  const record = await recordOf(input.kind, input.id);
  if (!record) throw new KeepError(NOT_FOUND);
  const mark = { keptSince: input.now ?? new Date(), keptBy: input.adminId };
  await db.transaction(async (tx) => {
    // Asked again in the writing itself: of two presses at once, one switches it on.
    const set =
      input.kind === "report"
        ? await tx.update(schema.reports).set(mark).where(and(eq(schema.reports.id, record.id), isNull(schema.reports.keptSince))).returning({ id: schema.reports.id })
        : await tx.update(schema.refundRequests).set(mark).where(and(eq(schema.refundRequests.id, record.id), isNull(schema.refundRequests.keptSince))).returning({ id: schema.refundRequests.id });
    if (set.length === 0) throw new KeepError("This is already kept for a case.");
    await recordAdminAction({ adminId: input.adminId, action: KEEP_ACTIONS[input.kind].on, targetUserId: record.personId, targetId: record.id, detail: reason }, tx);
  });
}

/**
 * Staff switch the mark off: the usual time applies again, and what is past it goes at the timer's next round.
 * `since`: the mark as staff saw it on their page. A mark that was switched off and on again meanwhile, for
 * another case, is a different one and is not ended by a page that still shows the old one.
 */
export async function caseIsOver(input: { kind: KeptKind; id: string; adminId: string; since: Date }): Promise<void> {
  const record = await recordOf(input.kind, input.id);
  if (!record) throw new KeepError(NOT_FOUND);
  if (Number.isNaN(input.since.getTime())) throw new KeepError(NOT_FOUND);
  const none = { keptSince: null, keptBy: null };
  await db.transaction(async (tx) => {
    const cleared =
      input.kind === "report"
        ? await tx.update(schema.reports).set(none).where(and(eq(schema.reports.id, record.id), eq(schema.reports.keptSince, input.since))).returning({ id: schema.reports.id })
        : await tx.update(schema.refundRequests).set(none).where(and(eq(schema.refundRequests.id, record.id), eq(schema.refundRequests.keptSince, input.since))).returning({ id: schema.refundRequests.id });
    if (cleared.length === 0) throw new KeepError(record.keptSince ? "This was kept again since you opened the page. Reload it and look at the reason before you end the case." : "This is not kept for a case.");
    await recordAdminAction({ adminId: input.adminId, action: KEEP_ACTIONS[input.kind].off, targetUserId: record.personId, targetId: record.id }, tx);
  });
}

/** A mark as staff read it: since when, by whom, and the reason that was given. */
export type Kept = { since: Date; byName: string; reason: string };

/** The marks on these records of one kind, by the record's number. A record without a mark is not in it. */
export async function keptAmong(kind: KeptKind, ids: string[]): Promise<Map<string, Kept>> {
  const out = new Map<string, Kept>();
  const asked = ids.filter((id) => NUMBER.test(id));
  if (asked.length === 0) return out;
  const marked =
    kind === "report"
      ? await db.select({ id: schema.reports.id, since: schema.reports.keptSince, by: schema.reports.keptBy }).from(schema.reports).where(and(inArray(schema.reports.id, asked), isNotNull(schema.reports.keptSince)))
      : await db.select({ id: schema.refundRequests.id, since: schema.refundRequests.keptSince, by: schema.refundRequests.keptBy }).from(schema.refundRequests).where(and(inArray(schema.refundRequests.id, asked), isNotNull(schema.refundRequests.keptSince)));
  if (marked.length === 0) return out;
  const names = new Map((await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, marked.flatMap((row) => (row.by ? [row.by] : []))))).map((row) => [row.id, row.name]));
  // The reason is the one given at the latest switching on.
  const presses = await db
    .select({ targetId: schema.adminActions.targetId, detail: schema.adminActions.detail })
    .from(schema.adminActions)
    .where(and(eq(schema.adminActions.action, KEEP_ACTIONS[kind].on), inArray(schema.adminActions.targetId, marked.map((row) => row.id))))
    .orderBy(desc(schema.adminActions.createdAt));
  for (const row of marked) {
    if (!row.since) continue;
    out.set(row.id, { since: row.since, byName: names.get(row.by ?? "") ?? "staff", reason: presses.find((press) => press.targetId === row.id)?.detail ?? "" });
  }
  return out;
}

export async function keptFor(kind: KeptKind, id: string): Promise<Kept | null> {
  return (await keptAmong(kind, [id])).get(id) ?? null;
}

/** One marked record, for staff's list: where to find it, and its mark. */
export type KeptRecord = Kept & { kind: KeptKind; id: string; /** A report's short number. */ reference: number | null; /** A refund request's call. */ callId: string | null };

/** Every record kept for a case, the oldest mark first: so that none is forgotten. */
export async function keptRecords(): Promise<KeptRecord[]> {
  const reports = await db.select({ id: schema.reports.id, reference: schema.reports.reference }).from(schema.reports).where(isNotNull(schema.reports.keptSince)).orderBy(asc(schema.reports.keptSince));
  const requests = await db.select({ id: schema.refundRequests.id, callId: schema.refundRequests.callId }).from(schema.refundRequests).where(isNotNull(schema.refundRequests.keptSince)).orderBy(asc(schema.refundRequests.keptSince));
  const ofReports = await keptAmong("report", reports.map((row) => row.id));
  const ofRequests = await keptAmong("request", requests.map((row) => row.id));
  const list: KeptRecord[] = [];
  for (const row of reports) {
    const kept = ofReports.get(row.id);
    if (kept) list.push({ ...kept, kind: "report", id: row.id, reference: row.reference, callId: null });
  }
  for (const row of requests) {
    const kept = ofRequests.get(row.id);
    if (kept) list.push({ ...kept, kind: "request", id: row.id, reference: null, callId: row.callId });
  }
  return list.sort((a, b) => a.since.getTime() - b.since.getTime());
}
