import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import type { AppAccountDone } from "@/lib/app-door/types";
import { removePhoto } from "@/lib/profiles/photo";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";

/**
 * Someone with no host profile removes their photo, from the phone app
 * (plans/45-phone-apps/18-the-account-page.md), on the function the website's "Remove" calls.
 *
 *   POST /api/app/account/photo/remove
 *
 * For an account that is not paused, as on the website. A host is refused here with the sentence
 * that her photo is on the Hosting screens. Whether a photo is locked is decided by the shared
 * function: a photo Connect removed and locked is not taken away by this.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if (await hasProfile(me.id)) return refuse("not_valid", PHOTO_WORDS.onHosting);
  try {
    return answer({ said: (await removePhoto({ userId: me.id, now: new Date() })) ? PHOTO_WORDS.removed : PHOTO_WORDS.noneToRemove } satisfies AppAccountDone);
  } catch (error) {
    console.error("[app account] removing a photo failed", error instanceof Error ? error.name : "error");
    return refuse("not_valid", PHOTO_WORDS.wentWrong);
  }
}
