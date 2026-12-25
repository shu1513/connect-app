import { conversationsFor, messagesRequest, openFromCall, openFromHostPage, openFromContact } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";
import { isUuid } from "@/lib/booking/rules";
import { words } from "@/words/areas";

/**
 * Messages between a host and a customer, from the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md):
 *
 *   GET  /api/app/conversations            the list of a person's conversations, and their own switch for alerts
 *   POST /api/app/conversations  { call }      "Write to …" from a call: answers the conversation's id
 *   POST /api/app/conversations  { contact }   the same from Contacts, for a host beside a past customer (his mark on her list)
 *
 * Like every address under /api/app/conversations: for someone signed in with the terms accepted,
 * a paused person too, and refused while messages are switched off for the apps.
 */
export async function GET(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  return answer(await conversationsFor(asked.person!, asked.language));
}

export async function POST(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  // A call is named, or a contact by the mark the asker's own list sent; never a person. Who the two people are,
  // and whether they may write at all, is worked out on the server. A refusal makes nothing and says the website's
  // sentence, whatever the reason was.
  const { call, contact, host } = sent;
  const opened =
    typeof call === "string" && contact === undefined && isUuid(call)
      ? await openFromCall(asked.person!, call)
      : // "Message" on a host's page (plans/157, part 3): the host is named by her handle, and the asker is her customer.
        typeof host === "string" && call === undefined && contact === undefined
        ? await openFromHostPage(asked.person!, host)
      : typeof contact === "string" && call === undefined && /^[A-Za-z0-9_-]{20,64}$/.test(contact)
        ? await openFromContact(asked.person!, contact, new Date())
        : null;
  return opened ? answer(opened) : refuse("not_valid", words(asked.language, "messages-refusals").cannotWrite, undefined, asked.language);
}
