/**
 * The website's "End call now" step, for its address and for the address the button had before
 * (plans/51-end-call-now.md, decision 23): a page that was open when the app was updated still
 * presses a button that ends the call.
 */
import "server-only";
import { viewerLanguage } from "@/lib/language";
import { callForParticipant } from "@/lib/payments/access";
import { endCallNow } from "@/lib/safety/calls";
import { words } from "@/words/areas";
import { turnedAwaySaid, userInCall } from "./in-call-user";

/**
 * What the press costs a customer comes from his booking's own words (src/lib/safety/calls.ts),
 * never from which of the two addresses the press arrived at.
 *
 * What it refuses with is shown on the call screen: in the language of that page (plans/171, piece 2n). "Please
 * sign in." is the sentence the phone apps' door says for the same thing, and "Call not found." the call page's.
 */
export async function endNowResponse(callId: string): Promise<Response> {
  // Also for someone who still has terms to accept: a new version can take effect in the middle of a call, and
  // nobody is left unable to end a call over that (plans/91). Signed in, confirmed and open is enough here; whose
  // call it is is checked below as always.
  const user = await userInCall();
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: await turnedAwaySaid(language) }, { status: 401 });
  const access = await callForParticipant(callId, user.id);
  if (!access) return Response.json({ error: words(language, "call").notFound }, { status: 404 });
  const outcome = await endCallNow({ call: access.call, by: user.id, now: new Date() });
  // A call that has not opened yet cannot be ended this way (it can be cancelled). One that is already
  // over needs no ending: the person goes on to the three choices as usual.
  if (outcome.state === "not_open_yet") return Response.json({ error: words(language, "ended-refusals").notStarted }, { status: 409 });
  // The other person has never been in the room: nothing was ended, and the room stays open for them
  // (src/lib/safety/calls.ts). The screen is back at "Join call", as after "Step out".
  if (outcome.state === "alone") return Response.json({ ok: true, ended: "nobody", closed: false });
  // Who really ended it, from what is written on the call: this person, the other one a moment earlier, or nobody
  // (it was over). `closed`: the video service has confirmed that both are out; until then the helper keeps trying.
  return Response.json({ ok: true, ended: outcome.state === "over" ? "over" : outcome.byMe ? "you" : "other", closed: outcome.closed });
}
