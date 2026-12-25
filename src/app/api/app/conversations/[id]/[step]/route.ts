import { blockFor, markShownFor, messagesRequest, muteFor, sendFor } from "@/lib/app-door/conversations";
import { answer, refuse } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";
import { errorSummary } from "@/lib/email";

const STEPS = ["send", "shown", "mute", "block"];

/**
 * What one of a conversation's two people does in it, from the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md), on the very functions the website uses:
 *
 *   POST /api/app/conversations/[id]/send    { text, key }   sends a message; answers "sent" with that key and the message's number
 *   POST /api/app/conversations/[id]/shown   { from, to }    "this stretch was on my screen"; answers the number for "Messages"
 *   POST /api/app/conversations/[id]/mute    { on }          the customer's switch for this host; answers the conversation
 *   POST /api/app/conversations/[id]/block                   blocks the other person; answers the conversation
 *
 * Who is asking comes from the sign-in, and who the other person is from the conversation itself.
 * Someone else's conversation, one that does not exist, a step with an unknown name, and the
 * switch asked for by anyone but the conversation's customer are all the same "not found".
 *
 * A message refused by the rules is answered with the rules' own sentence ("not valid"): it is
 * known that it was not sent. If the server stumbles in the middle of a send in a way it did not
 * foresee, the answer has no sentence at all (decision 18): the message may or may not have been
 * saved, the app treats that as "not known", and pressing Send again with the same key is safe.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/conversations/[id]/[step]">) {
  const asked = await messagesRequest(request);
  if (asked instanceof Response) return asked;
  const { id, step } = await ctx.params;
  const { language } = asked;
  if (!STEPS.includes(step)) return refuse("not_found", undefined, undefined, language);
  const me = asked.person!;
  const switches = switchesForApps(asked.switches);
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  if (step === "send") {
    if (typeof sent.text !== "string" || typeof sent.key !== "string") return refuse("not_valid", undefined, undefined, language);
    try {
      const result = await sendFor(me, id, { text: sent.text, key: sent.key }, switches, language);
      if ("sent" in result) return answer(result.sent);
      return "notFound" in result ? refuse("not_found", undefined, undefined, language) : refuse("not_valid", result.refused, undefined, language);
    } catch (error) {
      // Never the error itself: a database error carries the statement's values, which here are the message that was typed.
      console.error(`[conversations] a send from the app failed (${errorSummary(error)})`);
      return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
    }
  }

  if (step === "shown") {
    const marked = await markShownFor(me, id, sent.from, sent.to);
    return typeof marked === "string" ? refuse(marked, undefined, undefined, language) : answer(marked);
  }

  if (step === "mute") {
    if (typeof sent.on !== "boolean") return refuse("not_valid", undefined, undefined, language);
    const page = await muteFor(me, id, sent.on, switches, new Date(), language);
    return page ? answer(page) : refuse("not_found", undefined, undefined, language);
  }

  const page = await blockFor(me, id, switches, new Date(), language);
  return page ? answer(page) : refuse("not_found", undefined, undefined, language);
}
