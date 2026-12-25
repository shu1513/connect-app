/**
 * A picture sent from the phone app to become a person's photo: the one upload behind both of the
 * app's upload addresses, a host's (plans/45-phone-apps/14-becoming-a-host.md, third piece) and
 * that of someone with no host profile (plans/45-phone-apps/18-the-account-page.md). The twin of
 * the website's upload address (`/photo`), on the same function and through the same checks.
 *
 * The address has let the person in before it calls this (an account that is not paused, and the
 * right kind of person for that address). Everything that can be checked is checked before
 * anything is read: who may have a photo, the limit of tries and the rest are decided at the
 * start of the try (`uploadPhoto`), and the file is read only once that has said yes, piece by
 * piece and never past the limit, whatever the request says about its own length.
 *
 * `language`: the asker's (plans/171, piece 3f): every sentence of the answer is said in it. Why a file cannot be
 * used is thrown in English, which is what the try keeps; the sentence looks it up (`photoNotice`).
 */
import "server-only";
import type { Language } from "@/lib/home/languages";
import { uploadPhoto } from "@/lib/profiles/photo";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { photoNotice } from "@/lib/profiles/photo-words";
import { ProjectError } from "@/lib/projects/rules";
import { readOnePicture, REQUEST_MAX } from "@/lib/projects/upload-body";
import { words } from "@/words/areas";
import { answer, refuse } from "./gate";
import type { AppHostingDone } from "./types";

export async function uploadFromApp(request: Request, userId: string, language: Language): Promise<Response> {
  const refusals = words(language, "photo-refusals");
  const kind = request.headers.get("content-type") ?? "";
  if (!kind.toLowerCase().startsWith("multipart/form-data")) return refuse("not_valid", refusals.choosePicture, undefined, language);
  const said = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(said) && said > REQUEST_MAX) return refuse("not_valid", refusals.tooLarge, undefined, language);
  try {
    const result = await uploadPhoto({
      userId,
      read: async () => {
        const file = await readOnePicture(request, kind);
        if (file === "too_large") throw new ProjectError(PHOTO_REFUSALS.tooLarge);
        if (file === "unreadable") throw new ProjectError(PHOTO_REFUSALS.unreadable);
        if (file === "not_one") throw new ProjectError(PHOTO_REFUSALS.chooseOne);
        return file;
      },
    });
    // Whatever became of the try, the answer is its sentence (none for a photo that passed): the app then reads how things stand.
    return answer({ said: photoNotice(result, "upload", language) } satisfies AppHostingDone);
  } catch (error) {
    console.error("[app photo] an upload failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", words(language, "photo").wentWrong, undefined, language);
  }
}
