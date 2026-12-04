/**
 * "Do not delete yet", rule 1 (plans/81-do-not-delete-yet.md): a timer does not delete a record
 * while something about the same call is still open in the app.
 *
 * Open means one of three things:
 *   - a refund request that still needs an answer (the app's own test, `needsAnAnswer`, the one
 *     staff's list of waiting requests uses; the word "asked" alone is not enough);
 *   - a report staff have not closed;
 *   - a bank dispute the bank has not decided.
 *
 * What ties them together is the call. A refund request belongs to one call. A report made from a
 * call names the call; one made from a request for a call names the request, which names its call
 * once there is one; a report made from a page, a message or a diary post names no call. A dispute
 * belongs to its payment's call; a dispute about a membership month counts for every call paid
 * from that month; a dispute about a contribution or a tip belongs to no call.
 *
 * While anything about a call is open, everything that is proof about that call stays together:
 * the texts of its refund request, the picture of every report about it (also of a report that is
 * itself closed), and the emails that belong to any of them. An email follows its record. A report
 * or a dispute that names no call has only itself: it is needed while it is open.
 *
 * Three timers ask (`stillNeeded`) each time they run: the texts of a refund request after a year
 * (`forgetOldRequests`), the picture of a report 6 months after its closing
 * (`deleteOldReportPictures`), and emails after two years (`emptyOldEmails`). When the last open
 * thing is closed the usual time applies again: what is already past its time goes at the next
 * round, within about an hour. Nothing is stored for this.
 *
 * The wipe of a deleted account asks too, once a day (src/lib/profiles/wiping.ts): `openAbout` for
 * the calls it must leave whole, and `stillNeeded` for the refund texts and the emails it clears.
 *
 * Rule 2 is answered here too: a refund request or a report that staff keep for a case ("There is
 * a case, keep this", src/lib/kept-for-case.ts) is needed while its mark is on. A mark holds that
 * one record and its emails, and nothing else about the call.
 */
import { and, eq, inArray, isNotNull, isNull, or, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { db, schema } from "@/db";
import { unansweredRequests } from "@/lib/refunds/requests";

/** The records a timer must leave alone right now, each by its own number. */
export type StillNeeded = { requestIds: string[]; reportIds: string[]; disputeIds: string[] };

/**
 * How an email says which record it belongs to: its key starts with one of these, and the part
 * right after it is the record's number ("refund-request:<request>:host", "report-closed:<report>",
 * "face-check:told:<report>", "dispute:<dispute>:opened:customer:<person>"). The parts of a key are
 * set apart by colons. An email about a refund request, a report or a bank dispute that is written
 * under another start is not held back by rule 1 until that start is added here.
 */
export const EMAILS_OF = {
  request: ["refund-request", "refund-decided"],
  report: ["report", "report-closed", "face-check:told"],
  dispute: ["dispute"],
};

/**
 * A number as the database writes it. A report keeps the number of its call or request as plain
 * text, spelled as it was sent: capital letters are the same number, so it is read in small ones.
 */
const NUMBER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const named = (report: { contextId: string }) => report.contextId.toLowerCase();

/** What is open right now, in the words staff read on the list of deleted accounts. */
export const OPEN_BECAUSE = {
  request: "a refund request has no answer yet",
  report: "a report about the call is not closed",
  dispute: "a bank dispute is not closed",
};

/** The calls something is still open about, each with why; and every open report and undecided dispute by itself. */
async function openNow(): Promise<{ calls: Map<string, Set<string>>; reports: Set<string>; disputes: Set<string> }> {
  const s = schema;
  const calls = new Map<string, Set<string>>();
  const hold = (callId: string, why: string) => calls.set(callId, (calls.get(callId) ?? new Set()).add(why));
  const reports = new Set<string>();
  const disputes = new Set<string>();

  // 1. A refund request that still needs an answer.
  for (const { call } of await unansweredRequests()) hold(call.id, OPEN_BECAUSE.request);

  // 2. A report staff have not closed.
  const openReports = await db.select({ id: s.reports.id, context: s.reports.context, contextId: s.reports.contextId }).from(s.reports).where(eq(s.reports.status, "open"));
  for (const report of openReports) {
    reports.add(report.id);
    if (report.context === "call" && NUMBER.test(report.contextId)) hold(named(report), OPEN_BECAUSE.report);
  }
  const fromRequests = openReports.filter((report) => report.context === "booking" && NUMBER.test(report.contextId)).map(named);
  if (fromRequests.length > 0) {
    const booked = await db.select({ callId: s.bookings.callId }).from(s.bookings).where(and(inArray(s.bookings.id, fromRequests), isNotNull(s.bookings.callId)));
    for (const { callId } of booked) if (callId) hold(callId, OPEN_BECAUSE.report);
  }

  // 3. A bank dispute the bank has not decided: about a call's own payment, or about a membership month calls were paid from.
  const undecided = await db.select({ id: s.disputes.id, paymentId: s.disputes.paymentId, monthId: s.disputes.monthId }).from(s.disputes).where(isNull(s.disputes.outcome));
  for (const dispute of undecided) disputes.add(dispute.id);
  const paymentIds = undecided.flatMap((dispute) => (dispute.paymentId ? [dispute.paymentId] : []));
  const monthIds = undecided.flatMap((dispute) => (dispute.monthId ? [dispute.monthId] : []));
  if (paymentIds.length + monthIds.length > 0) {
    const paid = await db
      .select({ callId: s.payments.callId })
      .from(s.payments)
      .where(and(isNotNull(s.payments.callId), or(paymentIds.length > 0 ? inArray(s.payments.id, paymentIds) : undefined, monthIds.length > 0 ? inArray(s.payments.monthId, monthIds) : undefined)));
    for (const { callId } of paid) if (callId) hold(callId, OPEN_BECAUSE.dispute);
  }
  return { calls, reports, disputes };
}

/**
 * Of these calls, the ones something is still open about, each with why. For the wipe of a deleted
 * account (src/lib/profiles/wiping.ts), which keeps such a call's records and looks again a day later.
 */
export async function openAbout(callIds: string[]): Promise<Map<string, string[]>> {
  const { calls } = await openNow();
  return new Map(callIds.flatMap((id) => (calls.has(id) ? [[id, [...calls.get(id)!]] as [string, string[]]] : [])));
}

/** Everything rule 1 holds back at this moment. */
export async function stillNeeded(): Promise<StillNeeded> {
  const s = schema;
  const { calls, reports, disputes } = await openNow();

  // Everything about those calls stays together.
  const callIds = [...calls.keys()];
  const requests = new Set<string>();
  if (callIds.length > 0) {
    for (const { id } of await db.select({ id: s.refundRequests.id }).from(s.refundRequests).where(inArray(s.refundRequests.callId, callIds))) requests.add(id);

    const theirRequests = db.select({ id: sql<string>`${s.bookings.id}::text` }).from(s.bookings).where(inArray(s.bookings.callId, callIds));
    const about = await db
      .select({ id: s.reports.id })
      .from(s.reports)
      .where(or(and(eq(s.reports.context, "call"), inArray(sql`lower(${s.reports.contextId})`, callIds)), and(eq(s.reports.context, "booking"), inArray(sql`lower(${s.reports.contextId})`, theirRequests))));
    for (const { id } of about) reports.add(id);

    const theirPayments = db.select({ id: s.payments.id }).from(s.payments).where(inArray(s.payments.callId, callIds));
    const theirMonths = db.select({ id: s.payments.monthId }).from(s.payments).where(and(inArray(s.payments.callId, callIds), isNotNull(s.payments.monthId)));
    const over = await db.select({ id: s.disputes.id }).from(s.disputes).where(or(inArray(s.disputes.paymentId, theirPayments), inArray(s.disputes.monthId, theirMonths)));
    for (const { id } of over) disputes.add(id);
  }

  // Rule 2: what staff keep for a case, each record by itself.
  for (const { id } of await db.select({ id: s.refundRequests.id }).from(s.refundRequests).where(isNotNull(s.refundRequests.keptSince))) requests.add(id);
  for (const { id } of await db.select({ id: s.reports.id }).from(s.reports).where(isNotNull(s.reports.keptSince))) reports.add(id);

  return { requestIds: [...requests], reportIds: [...reports], disputeIds: [...disputes] };
}

/**
 * Whether an email belongs to one of the records still needed, as a condition on its key. Never
 * "unknown": an email with no key at all (a login link) belongs to none, and must still be emptied.
 */
export function ofANeededRecord(key: SQLWrapper, needed: StillNeeded): SQL {
  const part = (place: number) => sql`split_part(${key}, ':', ${sql.raw(String(place))})`;
  /** The key's first parts are the words of one of these starts, and the part after them is one of the numbers. */
  const filed = (starts: string[], numbers: string[]) => {
    if (numbers.length === 0) return undefined;
    return or(
      ...starts.map((start) => {
        const words = start.split(":");
        return and(...words.map((word, at) => sql`${part(at + 1)} = ${word}`), inArray(part(words.length + 1), numbers));
      }),
    );
  };
  const any = or(filed(EMAILS_OF.request, needed.requestIds), filed(EMAILS_OF.report, needed.reportIds), filed(EMAILS_OF.dispute, needed.disputeIds));
  return any ? sql`coalesce(${any}, false)` : sql`false`;
}

/**
 * Whether an email belongs to a refund request or a report that staff keep for a case right now,
 * asked of the database in the same statement that empties: `stillNeeded` was read a moment
 * earlier, and a mark switched on in between must still hold. Never "unknown", as above.
 */
export function ofAMarkedRecord(key: SQLWrapper): SQL {
  const part = (place: number) => sql`split_part(${key}, ':', ${sql.raw(String(place))})`;
  const filed = (starts: string[], marked: SQL) =>
    starts.map((start) => {
      const words = start.split(":");
      return and(...words.map((word, at) => sql`${part(at + 1)} = ${word}`), sql`${part(words.length + 1)} in (${marked})`);
    });
  const requests = sql`select ${schema.refundRequests.id}::text from ${schema.refundRequests} where ${schema.refundRequests.keptSince} is not null`;
  const reports = sql`select ${schema.reports.id}::text from ${schema.reports} where ${schema.reports.keptSince} is not null`;
  return sql`coalesce(${or(...filed(EMAILS_OF.request, requests), ...filed(EMAILS_OF.report, reports))}, false)`;
}
