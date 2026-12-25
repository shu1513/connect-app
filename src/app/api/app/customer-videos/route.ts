import { appCustomerVideos, NO_CUSTOMER_VIDEOS } from "@/lib/app-door/customer-videos";
import { answer, appRequest } from "@/lib/app-door/gate";
import { contactByKey } from "@/lib/app-door/people";
import { readAsk } from "@/lib/customer-videos/shown";

/**
 * A customer's newest videos, for the host he books (plans/166-a-customers-videos-for-his-host.md, part 2).
 *
 *   GET /api/app/customer-videos?call=<a call's number>
 *   GET /api/app/customer-videos?contact=<the mark the list of contacts sent for the person>
 *
 * A screen asks after it is drawn: beside one booked call (the calendar's box, the call's screen) with the call's
 * number, on the screen about one person with their mark. The server works out who he is, and decides afresh
 * whether this host is shown anything (src/lib/customer-videos/shown.ts): only a host he booked, only while his
 * slide is on. Everyone else, and every address that names nothing of the asker's, gets an empty row, which says
 * nothing about why. It only reads, and nothing may keep the answer.
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const now = new Date();
  const params = new URL(request.url).searchParams;
  const marks = params.getAll("contact");
  // A person is named by the app's mark for them, never by their number: found on the asker's own list as it is now.
  const contact = marks.length === 1 && !params.has("call") && !params.has("person") ? await contactByKey(me.id, marks[0], now) : null;
  const ask = contact ? (contact.wasMyCustomer ? { person: contact.userId } : null) : marks.length === 0 && !params.has("person") ? readAsk(params) : null;
  return answer(ask ? await appCustomerVideos(me.id, ask, now, { name: contact?.name, language: asked.language }) : NO_CUSTOMER_VIDEOS);
}
