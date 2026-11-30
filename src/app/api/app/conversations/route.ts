import { conversationsFor, messagesRequest, openFromCall } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";
import { isUuid } from "@/lib/booking/rules";
import { CONVERSATION_WORDS } from "@/lib/conversations/words";

/**
 * Messages between a host and a customer, from the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md):
 *
 *   GET  /api/app/conversations            the list of a person's conversations, and their own switch for alerts
 *   POST /api/app/conversations  { call }   "Write to …" from a call: answers the conversation's id
 *
 * Like every address under /api/app/conversations: for someone signed in with the terms accepted,
 * a paused person too, and refused while messages are switched off for the apps.
 */
export async function GET(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  return answer(await conversationsFor(asked.person!));
}

export async function POST(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  // Only a call is named here. Who its two people are, and whether they may write at all, is worked out on the
  // server. A refusal makes nothing and says the website's sentence, whatever the reason was.
  const opened = typeof sent.call === "string" && isUuid(sent.call) ? await openFromCall(asked.person!, sent.call) : null;
  return opened ? answer(opened) : refuse("not_valid", CONVERSATION_WORDS.cannotWrite);
}
