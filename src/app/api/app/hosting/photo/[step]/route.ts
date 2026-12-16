import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppHostingDone, AppPhotoTikTok, AppPhotoTikTokDone } from "@/lib/app-door/types";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { removePhoto, takePhoto } from "@/lib/profiles/photo";
import { PHOTO_WORDS, photoNotice } from "@/lib/profiles/photo-words";
import { ProfileError } from "@/lib/profiles/profiles";
import { tiktokSettings } from "@/lib/profiles/tiktok";
import { TIKTOK_OFF } from "@/lib/profiles/tiktok-login";
import { startTikTokPhotoForApp, tikTokTryState } from "@/lib/profiles/tiktok-photo";

/**
 * The other buttons of a person's photo, from the phone app (plans/45-phone-apps/14-becoming-a-host.md, third
 * piece; plans/129-customers-connect-accounts.md, part 2), on the functions the website's buttons call:
 *
 *   POST /api/app/hosting/photo/instagram     "Use my Instagram photo" and "Update"
 *   POST /api/app/hosting/photo/youtube       "Use my YouTube photo" and "Update"
 *   POST /api/app/hosting/photo/tiktok        "Use my TikTok photo": answers with TikTok's sign-in page for the app to open
 *   POST /api/app/hosting/photo/tiktok-done   back from TikTok: the sentence of that try (body: tryId), and whether to ask again
 *   POST /api/app/hosting/photo/remove        "Remove"
 *
 * For an account that is not paused. Since plans/129 for anyone, with a host profile or without (the address keeps
 * its name, which installed apps know). Which account the picture is taken from, whether a photo is locked, and the
 * limit of tries are decided by the shared functions.
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  try {
    if (step === "instagram" || step === "youtube") return answer({ said: photoNotice(await takePhoto({ userId: me.id, network: step }), step) } satisfies AppHostingDone);
    if (step === "remove") return answer({ said: (await removePhoto({ userId: me.id, now: new Date() })) ? PHOTO_WORDS.removed : PHOTO_WORDS.noneToRemove } satisfies AppHostingDone);
    if (step === "tiktok") {
      const settings = tiktokSettings();
      if (!settings) return refuse("not_valid", TIKTOK_OFF);
      const started = await startTikTokPhotoForApp({ userId: me.id, now: new Date(), settings });
      if ("refused" in started) return answer({ said: photoNotice({ outcome: started.refused }, "tiktok") } satisfies AppPhotoTikTok);
      return answer({ url: started.url, tryId: started.tryId } satisfies AppPhotoTikTok);
    }
    if (step === "tiktok-done") {
      const body: unknown = await request.json().catch(() => null);
      const tryId = body && typeof body === "object" && "tryId" in body && typeof body.tryId === "string" ? body.tryId : "";
      return answer((await tikTokTryState({ userId: me.id, tryId, now: new Date() })) satisfies AppPhotoTikTokDone);
    }
    return refuse("not_found");
  } catch (error) {
    if (error instanceof ProfileError) return refuse("not_valid", error.message);
    console.error("[app hosting] a step on the photo failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
