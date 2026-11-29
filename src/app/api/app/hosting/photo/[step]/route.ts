import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import type { AppHostingDone } from "@/lib/app-door/types";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { removePhoto, takePhoto } from "@/lib/profiles/photo";
import { PHOTO_WORDS, photoNotice } from "@/lib/profiles/photo-words";
import { ProfileError } from "@/lib/profiles/profiles";

/**
 * The two other buttons of a host's photo, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, third piece), on the functions the website's buttons call:
 *
 *   POST /api/app/hosting/photo/instagram   "Use my Instagram photo" and "Update"
 *   POST /api/app/hosting/photo/remove      "Remove"
 *
 * For an account that is not paused, and only for someone with a host profile. Which account the
 * picture is taken from, whether a photo is locked, and the limit of tries are decided by the
 * shared functions. (The picture from TikTok needs a sign-in there, which is part 14b's.)
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  if (step !== "instagram" && step !== "remove") return refuse("not_found");
  if (!(await hasProfile(me.id))) return refuse("not_valid", PHOTO_WORDS.needsProfile);
  try {
    if (step === "instagram") return answer({ said: photoNotice(await takePhoto({ userId: me.id, network: "instagram" }), "instagram") } satisfies AppHostingDone);
    return answer({ said: (await removePhoto({ userId: me.id, now: new Date() })) ? PHOTO_WORDS.removed : PHOTO_WORDS.noneToRemove } satisfies AppHostingDone);
  } catch (error) {
    if (error instanceof ProfileError) return refuse("not_valid", error.message);
    console.error("[app hosting] a step on the photo failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
