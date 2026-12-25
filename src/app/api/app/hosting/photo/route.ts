import { appRequest, refuse } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { uploadFromApp } from "@/lib/app-door/photo-upload";
import { words } from "@/words/areas";

/**
 * A host uploads the picture that becomes her photo, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, third piece): the twin of the website's upload
 * address (`/photo`), on the same function and through the same checks.
 *
 *   POST /api/app/hosting/photo   a file form with one file, named "picture"
 *
 * For an account that is not paused, and here only for someone with a host profile (a
 * customer's own photo belongs to the account screen, which has an address of its own). The upload
 * itself is the one both addresses share (`uploadFromApp`). Every sentence of the answer is said in the asker's
 * language (plans/171, piece 3f).
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  // "You do not have a host profile yet." is the Hosting page's refusal (a sentence stands once).
  if (!(await hasProfile(me.id))) return refuse("not_valid", words(asked.language, "hosting-refusals").noProfile, undefined, asked.language);
  return uploadFromApp(request, me.id, asked.language);
}
