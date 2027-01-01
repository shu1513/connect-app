import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isOwn } from "@/lib/admin/levels";
import { readNotice, withNotice } from "@/lib/notice";
import { givePlace, takePlace } from "@/lib/projects/pictures";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { viewerLanguage } from "@/lib/language";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { PROJECT_REFUSALS } from "@/lib/projects/refusal-words";
import { addReportPicture, ReportPictureError, reportPictureForStaff, reportPictureState } from "@/lib/safety/report-picture";
import { pictureSaid } from "@/lib/safety/report-words";
import { reportSaidIn } from "@/lib/safety/said";
import { fromThisSite } from "@/lib/same-site";
import { getSignedIn, getUser, isAdminSession } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

const NOT_FOUND = () => new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/** Sends the browser on with a sentence. The address is one of our own, written without a host, so nothing a request says about itself is used. */
function sendTo(path: string, text?: string): Response {
  return new Response(null, { status: 303, headers: { location: text ? withNotice(path, text) : path, "cache-control": "no-store" } });
}

const referenceOf = (given: string) => (/^[0-9]{1,12}$/.test(given) ? Number(given) : 0);

/**
 * The reporter adds one picture to a report of theirs (plans/62-stand-in-hosts.md, part 2, decision
 * 13), from the report's own page. A picture does not fit into the app's ordinary forms, which are
 * limited to 1 MB, so it has this address of its own, built like the two that exist (a diary
 * post's pictures, a person's photo). Everything that can be checked is checked before anything
 * is read. Someone else's report and a number that is no report are the same "not found".
 *
 * Every sentence the reporter is sent back with is said here in their language (plans/171, part 4, piece 4g): what
 * a picture is refused with is the area "report-refusals", and the sentences every upload shares stand once, in
 * the areas "photo-refusals", "photo" and "project-refusals". "Not allowed." and "Not found." are plain answers
 * that no page draws.
 *
 * Sent by the report's form itself (part C of plans/203), the answer is the address to go to, as JSON, and the
 * report's thank-you stands before this step's sentence.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/report/[reference]/picture">) {
  // 1. Only from Connect's own page: another website cannot send an upload through a logged-in person's browser.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const reference = referenceOf((await ctx.params).reference);
  // Back to the report's page, with its "Block" button if the page that sent the upload had one.
  const asked = new URL(request.url).searchParams;
  const page = `/report/saved/${reference}${asked.get("block") === "1" ? "?block=1" : ""}`;
  // The report's form sends the picture by itself, right after the report (plans/203-after-a-bad-call.md, part C):
  // it asks for the address as an answer, not to be sent there, and hands over the thank-you it was given, which
  // is said together with this step's own sentence. Only a thank-you that was signed for this report's page.
  const byScript = (request.headers.get("accept") ?? "").includes("application/json");
  const thanks = byScript ? readNotice(`/report/saved/${reference}`, { notice: asked.get("notice") ?? undefined, ns: asked.get("ns") ?? undefined }) : null;
  const goTo = (path: string, text?: string): Response => (byScript ? Response.json({ to: text ? withNotice(path, thanks ? `${thanks} ${text}` : text) : path }, { headers: { "cache-control": "no-store" } }) : sendTo(path, text));

  // 2. Anyone who may use the app, a paused person too: they can report, so they can add the picture.
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent(page)}`);

  // 3. The report: theirs, one that takes a picture, open, and without one.
  const state = await reportPictureState(user.id, reference);
  if (!state) return NOT_FOUND();
  const language = await viewerLanguage();
  const refusals = words(language, "report-refusals");
  const photo = words(language, "photo-refusals");
  if (state === "has_one") return goTo(page, refusals.pictureAlready);
  if (state === "closed") return goTo(page, refusals.pictureClosed);

  // 4. A file form, and not one that says it is too large.
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return goTo(page, photo.choosePicture);
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return goTo(page, photo.tooLarge);

  // 5. One picture is worked on at a time. A second upload is told to try again; it is not kept waiting in memory.
  if (!takePlace()) return goTo(page, words(language, "photo").placeTaken);
  try {
    const added = await addReportPicture({
      reporterId: user.id,
      reference,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ReportPictureError(PHOTO_REFUSALS.tooLarge);
        if (file === "unreadable") throw new ReportPictureError(PROJECT_REFUSALS.unreadable);
        if (file === "not_one") throw new ReportPictureError(PHOTO_REFUSALS.chooseOne);
        return file;
      },
    });
    return added === "added" ? goTo(page, pictureSaid(reportSaidIn(language)).added) : NOT_FOUND();
  } catch (error) {
    if (error instanceof ReportPictureError) return goTo(page, refusalSaid(error, language));
    // Never the error itself: a database error can carry the statement's values, which here are the picture.
    console.error("[safety] a report's picture could not be added", error instanceof Error ? error.name : "error");
    return goTo(page, words(language, "project-refusals").pictureWentWrong);
  } finally {
    givePlace();
  }
}

/**
 * The picture of a report, as the plain file, for staff only (decision 15): an admin login with its
 * second step, as on staff's pages. Everyone else, the reporter and the reported person too, gets
 * the same "not found" as for a report that has no picture.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/report/[reference]/picture">) {
  const person = await getSignedIn();
  const [admin] = person ? await db.select({ userId: schema.admins.userId }).from(schema.admins).where(eq(schema.admins.userId, person.id)) : [];
  // Also not for staff who still have terms to accept: staff's pages send them to accept first, and so must this (plans/91).
  if (!person || person.closed || !person.welcomed || !admin || !(await isAdminSession(person))) return NOT_FOUND();
  const reference = referenceOf((await ctx.params).reference);
  // Not for a member of staff who made this report or is named in it (plans/178-admin-for-a-support-team.md, part 3).
  const [report] = await db.select({ reporterId: schema.reports.reporterId, reportedId: schema.reports.reportedId }).from(schema.reports).where(eq(schema.reports.reference, reference));
  if (!report || isOwn(person.id, report.reporterId, report.reportedId)) return NOT_FOUND();
  const bytes = await reportPictureForStaff(reference);
  if (!bytes) return NOT_FOUND();
  return new Response(new Uint8Array(bytes), {
    headers: {
      // Always a JPEG (Connect made it), the browser is told not to guess otherwise, and nothing in it may run.
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "content-length": String(bytes.length),
      "cache-control": "no-store",
    },
  });
}
