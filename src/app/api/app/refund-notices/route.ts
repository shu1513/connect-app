import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { countAutoNoticeShowing, putAutoNoticeAway } from "@/lib/refunds/auto-notice";

/**
 * The home row "Sam requested and got an automatic refund", from the phone app
 * (plans/177-automatic-refund-row-and-my-calls.md, part 1), on the very functions the website uses:
 *
 *   POST /api/app/refund-notices  { shown: [callId, …] }   her home screen is in front of her with these rows on it:
 *                                                          one showing more for each (twice at most, and a look within
 *                                                          the hour after the last is the same showing)
 *   POST /api/app/refund-notices  { away: callId }         "×" on the row, or the answer itself was on her screen
 *
 * The host is whoever is signed in, never something that was sent: a call she did not host, or a request the app
 * did not answer by itself, changes nothing, and the answer is the same. A paused host can do both, as on the website.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { shown?: unknown; away?: unknown };
  const now = new Date();
  if (Array.isArray(given.shown) && given.shown.length > 0) await countAutoNoticeShowing(asked.person!.id, given.shown, now);
  else if (typeof given.away === "string" && given.away !== "") await putAutoNoticeAway(asked.person!.id, given.away, now);
  else return refuse("not_valid");
  return answer({ done: true });
}
