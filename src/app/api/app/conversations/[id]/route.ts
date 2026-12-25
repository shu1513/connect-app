import { conversationPageFor, messagesRequest } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";

/**
 * One conversation, for one of its two people
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 6):
 *
 *   GET /api/app/conversations/[id]            the latest stretch
 *   GET /api/app/conversations/[id]?from=<n>   the messages from that number on ("Show earlier messages")
 *
 * Someone else's conversation and one that does not exist are the same "not found". Reading
 * writes nothing: what was shown is said by the app itself, at its own address.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/conversations/[id]">) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const given = new URL(request.url).searchParams.get("from");
  const from = given !== null && /^[0-9]{1,9}$/.test(given) ? Number(given) : undefined;
  const page = await conversationPageFor(asked.person!, id, switchesForApps(asked.switches), new Date(), { from, language: asked.language });
  return page ? answer(page) : refuse("not_found", undefined, undefined, asked.language);
}
