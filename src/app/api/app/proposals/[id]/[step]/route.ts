import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { proposalForApp } from "@/lib/app-door/proposals";
import { CalendarError } from "@/lib/booking/calendar";
import { chooseMovedTime } from "@/lib/booking/move-call";
import { PROPOSAL_REFUSALS } from "@/lib/booking/proposal-refusals";
import { proposalSaid } from "@/lib/booking/proposal-said";
import { endedSaid } from "@/lib/booking/proposal-words";
import { endProposal } from "@/lib/booking/proposals";

/**
 * What a proposal's two people do with it from the phone app (plans/131-propose-all-free-times.md, part 3), on the
 * very functions the website uses:
 *
 *   POST /api/app/proposals/[id]/choose     { start }: the one who was asked chooses a start for a booked call,
 *                                           and the call moves (`chooseMovedTime` decides everything). A time out
 *                                           of a proposal that answers a request is not chosen here: it is asked
 *                                           for like any call (POST /api/app/hosts/[handle]/book with `proposal`)
 *   POST /api/app/proposals/[id]/none       "None of these work", from the one who would choose
 *   POST /api/app/proposals/[id]/take-back  from the one who sent it
 *
 * Who may do which is decided where it is done. Each answers with the proposal as it stands afterwards. A refusal
 * carries the website's sentence, and the app reads the proposal again. Both are said in the language the app asked
 * with (plans/171, part 3, piece 3p).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/proposals/[id]/[step]">) {
  const { id, step } = await ctx.params;
  // Choosing moves a call: for someone who may act. The two ways of ending a proposal only tidy up, as on the website.
  const asked = await appRequest(request, step === "choose" ? "active" : "member");
  if (asked instanceof Response) return asked;
  const { language } = asked;
  if (step !== "choose" && step !== "none" && step !== "take-back") return refuse("not_found", undefined, undefined, language);
  const me = asked.person!;
  const now = new Date();
  // Somebody else's proposal, and one that does not exist: the same "not found", before anything is tried.
  const before = await proposalForApp(me.id, id, now, null, language);
  if (!before) return refuse("not_found", undefined, undefined, language);
  let notice: string | null = null;
  try {
    if (step === "choose") {
      const sent: unknown = await request.json().catch(() => null);
      const start = sent !== null && typeof sent === "object" && typeof (sent as { start?: unknown }).start === "string" ? new Date((sent as { start: string }).start) : new Date(NaN);
      if (before.about !== "call" || Number.isNaN(start.getTime())) return refuseWith("not_valid", new CalendarError(before.about === "call" ? PROPOSAL_REFUSALS.startGone : PROPOSAL_REFUSALS.notOpen), language);
      await chooseMovedTime({ proposalId: id, personId: me.id, startsAt: start, now });
    } else {
      const { about } = await endProposal({ proposalId: id, personId: me.id, how: step === "none" ? "none" : "taken_back", now });
      notice = endedSaid(proposalSaid(language), about, step === "none" ? "none" : "taken_back");
    }
  } catch (error) {
    if (!(error instanceof CalendarError)) console.error(`[proposals] the step "${step}" failed for the app`, error);
    // (A failure nobody can name: the request's own sentence for it, the area "request-refusals".)
    return error instanceof CalendarError ? refuseWith("not_valid", error, language) : refuse("not_valid", proposalSaid(language).wentWrong, undefined, language);
  }
  const after = await proposalForApp(me.id, id, new Date(), notice, language);
  return after ? answer(after) : refuse("not_found", undefined, undefined, language);
}
