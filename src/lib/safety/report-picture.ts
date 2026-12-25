/**
 * The one picture a reporter may add to a report (plans/62-stand-in-hosts.md, part 2, decisions 13
 * to 16): taking it in, handing it to staff, and deleting it 6 months after the report is closed
 * (plans/80-report-picture-six-months.md).
 *
 * It is added after the report is sent, from the report's own page, so a report is never lost
 * because a picture failed. Only the report's reporter can add one, only one, and only while the
 * report is open. Two reasons take no picture at all. What is kept is Connect's own clean copy
 * (`makeCopy`), never the file as it arrived. Only staff ever get it, and no machine compares it
 * with a face.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { makeCopy } from "@/lib/projects/copy";
import { oneOf } from "@/lib/one-of";
import { ProjectError } from "@/lib/projects/rules";
import { stillNeeded } from "@/lib/still-needed";
import { REPORT_REFUSALS } from "./report-sentences";
import { isAboutAPost, REPORT_PICTURE_MONTHS, takesPicture } from "./report-words";

export { NO_PICTURE_REASONS, REPORT_PICTURE_MONTHS, REPORT_PICTURE_WORDS, takesPicture } from "./report-words";

/**
 * Refused, in a sentence the reporter can read. Nothing was kept.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). Every one is made that way (piece 4g): from the area "report-refusals", or from the sentence
 * the copy itself refused with (the areas "photo-refusals" and "project-refusals").
 */
export class ReportPictureError<T extends string = string> extends Refusal<T> {}

const isReference = (reference: number) => Number.isInteger(reference) && reference >= 1;

/**
 * For the report's own page: whether the picture form is shown, or the sentence that a picture is there.
 * Null for someone else's report, a number that is no report, and a report that takes no picture.
 */
export async function reportPictureState(reporterId: string, reference: number): Promise<"may_add" | "has_one" | "closed" | null> {
  if (!isReference(reference)) return null;
  const [report] = await db.select().from(schema.reports).where(and(eq(schema.reports.reference, reference), eq(schema.reports.reporterId, reporterId)));
  if (!report || !takesPicture(report)) return null;
  const [picture] = await db.select({ reportId: schema.reportPictures.reportId }).from(schema.reportPictures).where(eq(schema.reportPictures.reportId, report.id));
  return picture ? "has_one" : report.status === "open" ? "may_add" : "closed";
}

/**
 * Takes one picture in for this reporter's report. `read` hands over the uploaded file; it is only
 * asked once everything that can be checked without the file has said yes. The caller holds the one
 * place for working on a picture (`takePlace`).
 *
 * Throws `ReportPictureError` with the sentence to show; "not_found" for someone else's report and
 * a number that is no report, which look the same from outside.
 */
export async function addReportPicture(input: { reporterId: string; reference: number; read: () => Promise<Buffer> }): Promise<"added" | "not_found"> {
  const state = isReference(input.reference) ? await mayAdd(db, input.reporterId, input.reference) : null;
  if (!state) return "not_found";
  let bytes: Buffer;
  try {
    bytes = (await makeCopy(await input.read())).bytes;
  } catch (error) {
    // The copy's own sentences ("Please use a JPEG, PNG or WebP picture.") are for anyone who uploads: the same
    // sentence with its values, so that whoever catches it can say it in the reader's language.
    if (error instanceof ProjectError) throw new ReportPictureError(error.sentence, error.values);
    throw error;
  }
  return db.transaction(async (tx) => {
    // The report's row is held while its picture is written: it is closed either before this, and then takes no
    // picture, or after it. Everything is asked again with the row held.
    const again = await mayAdd(tx, input.reporterId, input.reference, true);
    if (!again) return "not_found";
    const written = await tx.insert(schema.reportPictures).values({ reportId: again.id, uploadedBy: input.reporterId, bytes }).onConflictDoNothing().returning({ reportId: schema.reportPictures.reportId });
    if (written.length === 0) throw new ReportPictureError(REPORT_REFUSALS.pictureAlready);
    return "added";
  });
}

/** This reporter's report, if a picture may be added to it now. Throws the sentence for a report that takes none, is closed or has one. */
async function mayAdd(reader: Pick<typeof db, "select">, reporterId: string, reference: number, hold = false): Promise<{ id: string } | null> {
  const query = reader.select().from(schema.reports).where(and(eq(schema.reports.reference, reference), eq(schema.reports.reporterId, reporterId)));
  const [report] = hold ? await query.for("update") : await query;
  if (!report || isAboutAPost(report.context)) return null;
  if (!takesPicture(report)) throw new ReportPictureError(REPORT_REFUSALS.pictureNotForThis);
  if (report.status !== "open") throw new ReportPictureError(REPORT_REFUSALS.pictureClosed);
  const [picture] = await reader.select({ reportId: schema.reportPictures.reportId }).from(schema.reportPictures).where(eq(schema.reportPictures.reportId, report.id));
  if (picture) throw new ReportPictureError(REPORT_REFUSALS.pictureAlready);
  return { id: report.id };
}

/** The picture of this report, for staff. The caller has made sure that an admin is asking: nobody else is ever handed one. */
export async function reportPictureForStaff(reference: number): Promise<Buffer | null> {
  if (!isReference(reference)) return null;
  const [row] = await db
    .select({ bytes: schema.reportPictures.bytes })
    .from(schema.reportPictures)
    .innerJoin(schema.reports, eq(schema.reports.id, schema.reportPictures.reportId))
    .where(eq(schema.reports.reference, reference));
  return row?.bytes ?? null;
}

/** Which of these reports have a picture, for staff's list. Never the bytes. */
export async function reportsWithPicture(reportIds: string[]): Promise<Set<string>> {
  if (reportIds.length === 0) return new Set();
  const rows = await db.select({ reportId: schema.reportPictures.reportId }).from(schema.reportPictures).where(inArray(schema.reportPictures.reportId, reportIds));
  return new Set(rows.map((row) => row.reportId));
}

/**
 * Deletes the pictures whose report was closed six calendar months ago or longer (decision 16;
 * plans/80-report-picture-six-months.md). Returns how many.
 *
 * The six months are counted forward from the closing, by the database, in UTC: a report closed on 1 March at
 * 10:00 loses its picture on 1 September at 10:00, and one closed on 31 August on the last day of February
 * (a month without a 31st ends the time on its last day, never on a day of the month after).
 *
 * A picture stays past its time while something about the same call is still open: a refund request that
 * still needs an answer, another report about that call, or a bank dispute the bank has not decided
 * (plans/81-do-not-delete-yet.md, rule 1; src/lib/still-needed.ts). When that is over it goes at the next round.
 * Run by the hourly clean-up (`runRetention`). `only`: for a check script, which touches nobody else's rows.
 */
export async function deleteOldReportPictures(now: Date, only?: { reportIds: string[] }): Promise<number> {
  if (only && only.reportIds.length === 0) return 0;
  const needed = (await stillNeeded()).reportIds;
  const dueAt = sql`((${schema.reports.closedAt} at time zone 'UTC') + make_interval(months => ${REPORT_PICTURE_MONTHS})) at time zone 'UTC'`;
  const due = db
    .select({ id: schema.reports.id })
    .from(schema.reports)
    .where(and(eq(schema.reports.status, "closed"), sql`${dueAt} <= ${now.toISOString()}::timestamptz`, sql`not ${oneOf(schema.reports.id, needed)}`, /* asked again in the deleting itself: a mark staff switched on a moment ago holds */ sql`${schema.reports.keptSince} is null`, only ? inArray(schema.reports.id, only.reportIds) : undefined));
  const gone = await db.delete(schema.reportPictures).where(inArray(schema.reportPictures.reportId, due)).returning({ reportId: schema.reportPictures.reportId });
  return gone.length;
}
