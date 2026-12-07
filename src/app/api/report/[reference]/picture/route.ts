import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { givePlace, takePlace } from "@/lib/projects/pictures";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { addReportPicture, REPORT_PICTURE_WORDS, ReportPictureError, reportPictureForStaff, reportPictureState } from "@/lib/safety/report-picture";
import { fromThisSite } from "@/lib/same-site";
import { getSignedIn, getUser, isAdminSession } from "@/lib/session";

const TOO_LARGE = "A picture can be up to 10 MB.";
const NOT_FOUND = () => new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/** Sends the browser on with a sentence. The address is one of our own, written without a host, so nothing a request says about itself is used. */
function goTo(path: string, text?: string): Response {
  return new Response(null, { status: 303, headers: { location: text ? withNotice(path, text) : path, "cache-control": "no-store" } });
}

const referenceOf = (given: string) => (/^[0-9]{1,12}$/.test(given) ? Number(given) : 0);

/**
 * The reporter adds one picture to a report of theirs (plans/62-stand-in-hosts.md, part 2, decision
 * 13), from the report's own page. A picture does not fit into the app's ordinary forms, which are
 * limited to 1 MB, so it has this address of its own, built like the two that exist (a diary
 * post's pictures, a person's photo). Everything that can be checked is checked before anything
 * is read. Someone else's report and a number that is no report are the same "not found".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/report/[reference]/picture">) {
  // 1. Only from Connect's own page: another website cannot send an upload through a logged-in person's browser.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const reference = referenceOf((await ctx.params).reference);
  // Back to the report's page, with its "Block" button if the page that sent the upload had one.
  const page = `/report/saved/${reference}${new URL(request.url).searchParams.get("block") === "1" ? "?block=1" : ""}`;

  // 2. Anyone who may use the app, a paused person too: they can report, so they can add the picture.
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent(page)}`);

  // 3. The report: theirs, one that takes a picture, open, and without one.
  const state = await reportPictureState(user.id, reference);
  if (!state) return NOT_FOUND();
  if (state === "has_one") return goTo(page, REPORT_PICTURE_WORDS.already);
  if (state === "closed") return goTo(page, REPORT_PICTURE_WORDS.closed);

  // 4. A file form, and not one that says it is too large.
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return goTo(page, "Please choose a picture.");
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return goTo(page, TOO_LARGE);

  // 5. One picture is worked on at a time. A second upload is told to try again; it is not kept waiting in memory.
  if (!takePlace()) return goTo(page, "Another picture is being worked on right now. Please try again in a moment.");
  try {
    const added = await addReportPicture({
      reporterId: user.id,
      reference,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ReportPictureError(TOO_LARGE);
        if (file === "unreadable") throw new ReportPictureError("That upload could not be read. Please try again.");
        if (file === "not_one") throw new ReportPictureError("Please choose one picture.");
        return file;
      },
    });
    return added === "added" ? goTo(page, REPORT_PICTURE_WORDS.added) : NOT_FOUND();
  } catch (error) {
    if (error instanceof ReportPictureError) return goTo(page, error.message);
    // Never the error itself: a database error can carry the statement's values, which here are the picture.
    console.error("[safety] a report's picture could not be added", error instanceof Error ? error.name : "error");
    return goTo(page, "Something went wrong. The picture was not added. Please try again.");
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
  const bytes = await reportPictureForStaff(referenceOf((await ctx.params).reference));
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
