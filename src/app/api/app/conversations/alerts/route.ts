import { messagesRequest, setAlertsFor } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";

/**
 * A person's own switch, "Tell me about new messages on my phone"
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 19):
 *
 *   POST /api/app/conversations/alerts  { on }
 *
 * It stops, or allows again, the phone alert about a new message, and nothing else. Answers with
 * the list of conversations as it now stands, which carries the switch.
 */
export async function POST(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof sent.on !== "boolean") return refuse("not_valid", undefined, undefined, asked.language);
  return answer(await setAlertsFor(asked.person!, sent.on, asked.language));
}
