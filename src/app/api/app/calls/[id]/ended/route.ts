import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppEndedScreen } from "@/lib/app-door/types";
import { END_WORDS } from "@/lib/call-page/end-words";
import { RESULTS_WORDS } from "@/lib/call-page/results-words";
import { endedScreenFor } from "@/lib/call-page/ended";
import { BLOCK_WORDS } from "@/lib/safety/block-words";

/**
 * GET /api/app/calls/[id]/ended: the screen after "End call now" (plans/51-end-call-now.md,
 * decision 19), the same reading as the website's page /calls/[id]/ended: who ended the call, what
 * that means for the money, and the three choices with what each does. One sentence is the app's
 * own: what blocking ends, under "Block" and in the question before it, names no contribution, and
 * a membership only while memberships are on for the apps (plans/45-phone-apps/09a, decision 2).
 *
 * The lines about the money point to "the call's page", as on the website: in the app that is the
 * screen after a call, with its receipts, and this answer carries the words of the way to it and
 * whether this person can still rate the call there (plans/45-phone-apps/10-after-a-call.md,
 * decisions 3a and 8).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/ended">) {
  // Also for a paused person and for a copy of the app that has become too old meanwhile: it follows "End call now", which both can press.
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const screen = await endedScreenFor(asked.person!.id, id, new Date(), { memberships: switchesForApps(asked.switches).memberships !== "off" });
  // A call that is not this person's, and one that has not ended: there is no such screen.
  if (!screen || screen === "not_ended") return refuse("not_found");
  const body: AppEndedScreen = {
    title: screen.title,
    lines: screen.lines,
    what: screen.what,
    report: screen.report,
    block: { ...screen.block, sure: screen.block.what, yes: BLOCK_WORDS.yes, no: BLOCK_WORDS.no },
    neither: screen.neither,
    rate: screen.rate,
    // The stars come the moment a call ends (plans/125): on this screen too, in the words of the results screen.
    stars:
      screen.stars === "open"
        ? {
            state: "open",
            title: RESULTS_WORDS.rateTitle(screen.otherName),
            hint: RESULTS_WORDS.rateHint(screen.otherName),
            choices: [1, 2, 3, 4, 5].map((stars) => ({ stars, label: RESULTS_WORDS.stars(stars), sure: RESULTS_WORDS.rateSure(screen.otherName, stars) })),
            send: RESULTS_WORDS.rateSend,
            no: RESULTS_WORDS.rateNo,
          }
        : screen.stars === "soon"
          ? { state: "soon", words: RESULTS_WORDS.rateNotYet("soon") }
          : null,
    results: END_WORDS.toResults,
  };
  return answer(body);
}
