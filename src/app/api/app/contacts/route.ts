import { answer, appRequest } from "@/lib/app-door/gate";
import { contactsFor } from "@/lib/app-door/people";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * "People I have talked to", for the phone app
 * (plans/45-phone-apps/17-contacts-and-following.md): what the website's Contacts page shows.
 *
 *   GET /api/app/contacts
 *
 * For whoever is signed in, a paused account too, as on the website. Whose list is read is
 * decided by the sign-in alone. It only reads. Said in the asker's language (plans/171, piece 3t).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const apps = switchesForApps(asked.switches);
  // "Write to …" is offered while messages are on for the apps, and on for everyone (the website's own condition).
  return answer(await contactsFor(asked.person!, apps.memberships, new Date(), null, apps.messages && !asked.switches.conversationsOff, asked.language));
}
