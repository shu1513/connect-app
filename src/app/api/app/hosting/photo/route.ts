import { appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { uploadFromApp } from "@/lib/app-door/photo-upload";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";

/**
 * A host uploads the picture that becomes her photo, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, third piece): the twin of the website's upload
 * address (`/photo`), on the same function and through the same checks.
 *
 *   POST /api/app/hosting/photo   a file form with one file, named "picture"
 *
 * For an account that is not paused, and here only for someone with a host profile (a
 * customer's own photo belongs to the account screen, which has an address of its own). The upload
 * itself is the one both addresses share (`uploadFromApp`).
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  if (!(await hasProfile(me.id))) return refuse("not_valid", PHOTO_WORDS.needsProfile);
  return uploadFromApp(request, me.id, false);
}
