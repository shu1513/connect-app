import { connectMessagesFor } from "@/lib/app-door/connect-messages";
import { messagesRequest } from "@/lib/app-door/conversations";
import { answer } from "@/lib/app-door/gate";

/**
 * Connect's own messages to a person, from the phone app (plans/142-what-waits-is-on-top.md, rule D):
 *
 *   GET /api/app/messages    the list "From Creator Blvd": only the kinds that are always about a call
 *
 * Behind the gate of the place "Messages": someone signed in with the terms accepted, a paused person too, and
 * refused while messages are switched off for the apps.
 */
export async function GET(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  return answer(await connectMessagesFor(asked.person!, asked.language));
}
