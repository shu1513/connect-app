import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import type { AppHostingDone } from "@/lib/app-door/types";
import { uploadPhoto } from "@/lib/profiles/photo";
import { PHOTO_WORDS, photoNotice } from "@/lib/profiles/photo-words";
import { ProjectError } from "@/lib/projects/rules";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";

/**
 * A host uploads the picture that becomes her photo, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, third piece): the twin of the website's upload
 * address (`/photo`), on the same function and through the same checks.
 *
 *   POST /api/app/hosting/photo   a file form with one file, named "picture"
 *
 * For an account that is not paused, and here only for someone with a host profile (a
 * customer's own photo belongs to the account screen). Everything that can be checked is checked
 * before anything is read: who may have a photo, the limit of tries and the rest are decided at
 * the start of the try (`uploadPhoto`), and the file is read only once that has said yes, piece
 * by piece and never past the limit, whatever the request says about its own length.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if (!(await hasProfile(me.id))) return refuse("not_valid", PHOTO_WORDS.needsProfile);
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return refuse("not_valid", PHOTO_WORDS.choosePicture);
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return refuse("not_valid", PHOTO_WORDS.tooLarge);
  try {
    const result = await uploadPhoto({
      userId: me.id,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ProjectError(PHOTO_WORDS.tooLarge);
        if (file === "unreadable") throw new ProjectError(PHOTO_WORDS.unreadable);
        if (file === "not_one") throw new ProjectError(PHOTO_WORDS.chooseOne);
        return file;
      },
    });
    // Whatever became of the try, the answer is its sentence: the app then reads how things stand.
    return answer({ said: photoNotice(result, "upload") } satisfies AppHostingDone);
  } catch (error) {
    console.error("[app hosting] an upload failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", PHOTO_WORDS.wentWrong);
  }
}
