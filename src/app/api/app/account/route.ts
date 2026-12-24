import { accountFor } from "@/lib/app-door/account";
import { answer, appRequest } from "@/lib/app-door/gate";

/**
 * The Account screen of the phone app (plans/45-phone-apps/18-the-account-page.md): what the
 * website's account page shows a person, without its lists of contributions and tips.
 *
 *   GET /api/app/account
 *
 * For whoever is signed in, a paused account too (the website shows a paused person their account
 * page). Whose account is read is decided by the sign-in alone. Reading only.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await accountFor(asked.person!, { language: asked.language, open: asked.switches.openLanguages }));
}
