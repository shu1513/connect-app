import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { callNotesFor, contactByKey, named } from "@/lib/app-door/people";
import { switchesForApps } from "@/lib/app-door/start";
import { switches } from "@/lib/safety/switches";

/**
 * A host's notes for each call with one person, for the phone app's screen about that person
 * (plans/164-we-talked.md, rule 11): what the website's page about them lists under her lasting note.
 *
 *   GET /api/app/contacts/[key]/notes
 *
 * `key` is the mark the list of contacts sent for the person; the server finds the person on the asker's own list
 * as it is now. Only for someone who was her CUSTOMER in a call that took place, as every step with a person is:
 * for anyone else, and for a mark that stands for nobody on her list, the answer is the same "not found". It only
 * reads. A call's note is saved at the call's own address (POST /api/app/calls/[id]/call-note).
 */
export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const now = new Date();
  const contact = await contactByKey(me.id, key, now);
  if (!contact || !contact.wasMyCustomer) return refuse("not_found");
  // What the person has paid her in all (rule 23) has their tips in it: only while the apps may know of a tip.
  // (In the asker's language, plans/171, piece 3t: a name that cannot be shown is "A customer" in it.)
  const paidName = switchesForApps(await switches()).tips ? named(contact.name, "customer", asked.language).name : null;
  const notes = await callNotesFor(me.id, contact.userId, now, paidName, asked.language);
  return notes ? answer(notes) : refuse("not_found");
}
