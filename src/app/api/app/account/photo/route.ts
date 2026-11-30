import { appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { uploadFromApp } from "@/lib/app-door/photo-upload";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";

/**
 * Someone with no host profile uploads the picture that becomes their photo, from the phone app
 * (plans/45-phone-apps/18-the-account-page.md): the twin of the website's upload address
 * (`/photo`), on the same function and through the same checks.
 *
 *   POST /api/app/account/photo   a file form with one file, named "picture"
 *
 * For an account that is not paused, as on the website. A host is refused here with the sentence
 * that her photo is on the Hosting screens (which have an address of their own). The upload itself
 * is the one both addresses share (`uploadFromApp`); here it answers in a customer's words.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if (await hasProfile(me.id)) return refuse("not_valid", PHOTO_WORDS.onHosting);
  return uploadFromApp(request, me.id, true);
}
