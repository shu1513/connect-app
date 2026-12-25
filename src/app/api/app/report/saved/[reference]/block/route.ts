import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppBlocked } from "@/lib/app-door/types";
import { blockReported } from "@/lib/safety/report-form";

/**
 * The "Block" button of a report's receipt, from the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 14), on the very function the
 * website's receipt page uses:
 *
 *   POST /api/app/report/saved/[reference]/block
 *
 * Gated like the report form itself: anyone signed in with the terms accepted, a paused person
 * too, also from a copy of the app that has become too old meanwhile. It is not under the apps'
 * switch for messages. The app names only the report's number. Whose report that is, and who it
 * was about, is looked up afresh on every press, for the person signed in now; someone else's
 * number and a number that is no report are the same "not found". It answers with one sentence
 * and nothing else, and never makes a second report.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/report/saved/[reference]/block">) {
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const { reference: given } = await ctx.params;
  const reference = /^[0-9]{1,12}$/.test(given) ? Number(given) : 0;
  // (In the asker's language: plans/171, part 4, piece 4g.)
  const notice = await blockReported(asked.person!.id, reference, new Date(), asked.language);
  if (notice === null) return refuse("not_found", undefined, undefined, asked.language);
  const body: AppBlocked = { notice };
  return answer(body);
}
