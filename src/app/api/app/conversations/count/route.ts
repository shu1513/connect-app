import { conversationCountFor, messagesRequest } from "@/lib/app-door/conversations";
import { answer } from "@/lib/app-door/gate";

/**
 * The number on the app's place "Messages" (plans/45-phone-apps/17b-messages-between-two-people.md,
 * decision 2): in how many conversations the other person wrote something this person has not
 * been shown. It counts conversations only, never what Connect itself wrote to the person.
 *
 *   GET /api/app/conversations/count
 */
export async function GET(request: Request) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  return answer(await conversationCountFor(asked.person!));
}
