import { appRequest } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { uploadFromApp } from "@/lib/app-door/photo-upload";

/**
 * A person uploads the picture that becomes their photo, from the Account screen of the phone app
 * (plans/45-phone-apps/18-the-account-page.md): the twin of the website's upload address
 * (`/photo`), on the same function and through the same checks.
 *
 *   POST /api/app/account/photo   a file form with one file, named "picture"
 *
 * For an account that is not paused, as on the website. A host uploads here too, as she does on her
 * Hosting screens (the founder, 15 December 2026). The upload itself is the one both addresses share
 * (`uploadFromApp`); here it answers in a customer's words, or in a host's for a host.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  return uploadFromApp(request, me.id, !(await hasProfile(me.id)));
}
