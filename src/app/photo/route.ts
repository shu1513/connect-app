import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { uploadPhoto } from "@/lib/profiles/photo";
import { photoAddress, photoPageOf } from "@/lib/profiles/photo-address";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { photoNotice } from "@/lib/profiles/photo-words";
import { ProjectError } from "@/lib/projects/rules";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { fromThisSite } from "@/lib/same-site";
import { getUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/** Sends the browser on. The address is one of our own, written without a host, so nothing a request says about itself is used. */
function goTo(path: string): Response {
  return new Response(null, { status: 303, headers: { location: path, "cache-control": "no-store" } });
}

/**
 * "Upload a photo" (plans/35): a person, a host or not, uploads the picture that becomes their photo. A picture
 * does not fit into the app's ordinary forms, which are limited to 1 MB, so it has this address of
 * its own, built like the one for a diary's pictures. Everything that can be checked is checked
 * before anything is read: who may have a photo, the limit of tries and the rest are decided at
 * the start of the try (uploadPhoto), and the file is read only once that has said yes.
 *
 * What the person is told travels in the address, said in their language (plans/171, piece 3f). Why a file cannot
 * be used is thrown in English, which is what the try keeps; the sentence looks it up (`photoNotice`).
 */
export async function POST(request: Request) {
  // 1. Only from Connect's own page: another website cannot send an upload through a logged-in person's browser.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });

  // 2. The full gate for an active user.
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent("/account")}`);
  if (user.paused) return goTo("/paused");
  // Where the person is sent back to: someone with no host profile to the Account page, always. A host's photo
  // stands on the Hosting page, on the Account page and on "Connect and verify my accounts" of `/start`, and she comes
  // back to the one she pressed the button on: the form says so in its address. Only ever one of these pages of our own.
  const [hostProfile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  const page = hostProfile ? photoPageOf(new URL(request.url).searchParams.get("from")) : "/account";

  // 3. A file form, and not one that says it is too large.
  const language = await viewerLanguage();
  const refusals = words(language, "photo-refusals");
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return goTo(photoAddress(page, refusals.choosePicture));
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return goTo(photoAddress(page, refusals.tooLarge));

  // 4. The whole press. The file is read inside it, after the start, while the one place for pictures is held.
  try {
    const result = await uploadPhoto({
      userId: user.id,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ProjectError(PHOTO_REFUSALS.tooLarge);
        if (file === "unreadable") throw new ProjectError(PHOTO_REFUSALS.unreadable);
        if (file === "not_one") throw new ProjectError(PHOTO_REFUSALS.chooseOne);
        return file;
      },
    });
    return goTo(photoAddress(page, photoNotice(result, "upload", language)));
  } catch (error) {
    console.error("[host-photo] an upload failed", error instanceof Error ? error.name : "error");
    return goTo(photoAddress(page, words(language, "photo").wentWrong));
  }
}
