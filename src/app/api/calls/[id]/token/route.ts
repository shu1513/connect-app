import { viewerLanguage } from "@/lib/language";
import { turnedAwaySaid } from "@/lib/call-page/in-call-user";
import { getUser } from "@/lib/session";
import { enterCall } from "@/lib/video/enter";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The join check. Hands out an entry pass only to a logged-in person who is
 * on this call, only while the room is open, and for a paid call only while
 * the money is held. The check itself is `enterCall`, which the phone app's
 * address uses too.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/calls/[id]/token">) {
  const user = await getUser();
  // What this address refuses with is shown on the call's check screen: in the language of that page (plans/171, piece 2l).
  const language = await viewerLanguage();
  // (Someone who is signed in and has terms to accept is told that, not "Please sign in.": plans/184.)
  if (!user) return Response.json({ error: await turnedAwaySaid(language) }, { status: 401 });
  const { id } = await ctx.params;
  const pass = await enterCall(user, id);
  if ("refused" in pass) {
    const { why, refusal, status } = pass.refused;
    // Two refusals are the call page's and the door's own sentences; every other is found among the refusals by its sentence.
    const error = why === "not_found" ? words(language, "call").notFound : why === "signed_out" ? words(language, "door").not_signed_in : refusalSaid(refusal, language);
    // `why` is sent only for the face check, so that the call's screen can show the way to it (plans/62-stand-in-hosts.md, part 4).
    return Response.json({ error, ...(why === "face_check" ? { why: "face_check" } : {}) }, { status });
  }
  return Response.json(pass);
}
