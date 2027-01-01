import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppReportPicture } from "@/lib/app-door/types";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { givePlace, takePlace } from "@/lib/projects/pictures";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { addReportPicture, ReportPictureError, reportPictureState } from "@/lib/safety/report-picture";
import { pictureSaid } from "@/lib/safety/report-words";
import { reportSaidIn } from "@/lib/safety/said";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The picture of a report, from the phone app (plans/203-after-a-bad-call.md, part C): the app's report form has
 * the website's button "Add a picture (optional)", and sends the picture that was chosen right after the report,
 * to the report's own number. The twin of the website's upload address (`/api/report/[reference]/picture`), on
 * the same function and through the same checks.
 *
 *   POST /api/app/report/saved/[reference]/picture   a file form with one file, named "picture"
 *
 * Gated like the report form itself: anyone signed in, a paused person too, also from a copy of the app that has
 * become too old meanwhile. Someone else's report and a number that is no report are the same "not found".
 * Everything that can be checked is checked before anything is read. The answer is one sentence, in the asker's
 * language, and whether the picture was added; the report stands whatever becomes of its picture.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/report/saved/[reference]/picture">) {
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const language = asked.language;
  const { reference: given } = await ctx.params;
  const reference = /^[0-9]{1,12}$/.test(given) ? Number(given) : 0;
  const notAdded = (said: string) => answer({ said, added: false } satisfies AppReportPicture);

  // The report: theirs, one that takes a picture, open, and without one.
  const state = await reportPictureState(me.id, reference);
  if (!state) return refuse("not_found", undefined, undefined, language);
  // As the report form itself (its `termsFirst`): someone with terms still to accept is let through for a report
  // about a call only, which is what follows "End call now". Asked after the report was found to be theirs, so a
  // number that is no report of theirs stays "not found".
  if (!me.welcomed) {
    const [report] = await db.select({ context: schema.reports.context }).from(schema.reports).where(and(eq(schema.reports.reference, reference), eq(schema.reports.reporterId, me.id)));
    if (report?.context !== "call") return refuse("welcome_needed", undefined, undefined, language);
  }
  const refusals = words(language, "report-refusals");
  const photo = words(language, "photo-refusals");
  if (state === "has_one") return notAdded(refusals.pictureAlready);
  if (state === "closed") return notAdded(refusals.pictureClosed);

  // A file form, and not one that says it is too large.
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return notAdded(photo.choosePicture);
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return notAdded(photo.tooLarge);

  // One picture is worked on at a time. A second upload is told to try again; it is not kept waiting in memory.
  if (!takePlace()) return notAdded(words(language, "photo").placeTaken);
  try {
    const added = await addReportPicture({
      reporterId: me.id,
      reference,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ReportPictureError(PHOTO_REFUSALS.tooLarge);
        if (file === "unreadable") throw new ReportPictureError(PHOTO_REFUSALS.unreadable);
        if (file === "not_one") throw new ReportPictureError(PHOTO_REFUSALS.chooseOne);
        return file;
      },
    });
    if (added !== "added") return refuse("not_found", undefined, undefined, language);
    return answer({ said: pictureSaid(reportSaidIn(language)).added, added: true } satisfies AppReportPicture);
  } catch (error) {
    if (error instanceof ReportPictureError) return notAdded(refusalSaid(error, language));
    // Never the error itself: a database error can carry the statement's values, which here are the picture.
    console.error("[safety] a report's picture from the app could not be added", error instanceof Error ? error.name : "error");
    return notAdded(refusals.pictureNotAdded);
  } finally {
    givePlace();
  }
}
