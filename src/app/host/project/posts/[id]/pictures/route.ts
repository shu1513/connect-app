import { withNotice } from "@/lib/notice";
import { acceptUpload, givePlace, pictureCount, takePlace } from "@/lib/projects/pictures";
import { postForHost } from "@/lib/projects/posts";
import { PICTURE, ProjectError } from "@/lib/projects/rules";
import { projectSaid } from "@/lib/projects/said";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { fromThisSite } from "@/lib/same-site";
import { projectsOnFor } from "@/lib/safety/switches";
import { getUser } from "@/lib/session";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** Sends the browser on with a sentence. The address is one of our own, written without a host, so nothing a request says about itself is used. */
function goTo(path: string, text?: string): Response {
  return new Response(null, { status: 303, headers: { location: text ? withNotice(path, text) : path, "cache-control": "no-store" } });
}

/**
 * A host adds one picture to one of her posts (plans/24, "Uploading a picture"). A picture does
 * not fit into the app's ordinary forms, which are limited to 1 MB, so it has this address of its
 * own. Everything that can be checked is checked before anything is read.
 *
 * What the host is told travels in the address, said in her language (plans/171, piece 4k): the area
 * "project-refusals", and the sentences a person's photo wrote first, each from its own area ("Please choose a
 * picture.", "A picture can be up to 10 MB.", "Please choose one picture.", "Another picture is being worked on
 * right now. …"). Why a file is no picture we can use is thrown as a refusal that knows its sentence.
 */
export async function POST(request: Request, ctx: RouteContext<"/host/project/posts/[id]/pictures">) {
  // 1. Only from Connect's own page: another website cannot send an upload through a logged-in person's browser.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const { id } = await ctx.params;
  const page = /^[0-9a-f-]{36}$/i.test(id) ? `/host/project/posts/${id}` : "/host/project";

  // 2. The full gate for an active user.
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent(page)}`);
  if (user.paused) return goTo("/paused");

  // 3. and 4. The switch, and the post: hers, not removed, not hidden, in her running project, with room for a picture.
  const found = await postForHost(user.id, id);
  if (!found) return new Response("Not found.", { status: 404, headers: { "cache-control": "no-store" } });
  const { language, project: mine, refusals } = await projectSaid();
  const photo = words(language, "photo-refusals");
  if (!(await projectsOnFor(user.id))) return goTo(page, refusals.off);
  if (found.project.status !== "running") return goTo(page, refusals.picturesEnded);
  if (found.post.hiddenAt) return goTo(page, say(refusals.picturesHidden, { app: APP_NAME }, language));
  if ((await pictureCount(found.post.id)) >= PICTURE.perPost) return goTo(page, say(refusals.postFull, { most: PICTURE.perPost }, language));

  // 5. A file form, and not one that says it is too large.
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return goTo(page, photo.choosePicture);
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > REQUEST_MAX) return goTo(page, photo.tooLarge);

  // 6. One picture is worked on at a time. A second upload is told to try again; it is not kept waiting in memory.
  if (!takePlace()) return goTo(page, words(language, "photo").placeTaken);
  try {
    const file = await readOnePicture(request, kind);
    if (file === "too_large") return goTo(page, photo.tooLarge);
    if (file === "unreadable") return goTo(page, refusals.unreadable);
    if (file === "not_one") return goTo(page, photo.chooseOne);

    const picture = await acceptUpload({ hostId: user.id, postId: found.post.id, original: file, now: new Date() });
    if (picture.state === "refused") return goTo(page, refusals.refusedBefore);
    if (picture.state === "locked") return goTo(page, say(refusals.cannotBeUsed, { app: APP_NAME }, language));
    return goTo(page, mine.done.pictureAdded);
  } catch (error) {
    if (error instanceof ProjectError) return goTo(page, refusalSaid(error, language));
    console.error("[projects] an upload failed", error);
    return goTo(page, refusals.pictureWentWrong);
  } finally {
    givePlace();
  }
}
