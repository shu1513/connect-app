import { shownFor } from "@/lib/app-door/connect-messages";
import { conversationCountFor, messagesRequest } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";
import { isUuid } from "@/lib/booking/rules";
import { MESSAGES_SHOWN } from "@/lib/messages/messages";

/**
 * The app has shown these messages from Connect (plans/142, rule D): they count as read.
 *
 *   POST /api/app/messages/shown  { ids }
 *
 * Only the person's own messages, and only the kinds the apps show: anything else in the list changes nothing.
 * Answers with the numbers for the place "Messages" as they now stand.
 */
export async function POST(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const ids = sent.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MESSAGES_SHOWN || !ids.every((id) => typeof id === "string" && isUuid(id))) return refuse("not_valid", undefined, undefined, asked.language);
  await shownFor(asked.person!, ids as string[]);
  return answer(await conversationCountFor(asked.person!));
}
