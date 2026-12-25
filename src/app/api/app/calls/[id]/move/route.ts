import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { moveFormForApp } from "@/lib/app-door/proposals";
import type { AppMoveSent } from "@/lib/app-door/types";
import { CalendarError } from "@/lib/booking/calendar";
import { moveFormFor, proposeForCall } from "@/lib/booking/move-call";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";

/**
 * "Propose another time" for a call that is already booked, from the phone app (plans/131-propose-all-free-times.md,
 * part 3), for either of the call's two people:
 *
 *   GET  /api/app/calls/[id]/move   the form: the call's time as it is, the calendar's numbers and its words, or
 *                                   why the call can no longer be moved. It changes nothing
 *   POST /api/app/calls/[id]/move   { zone, stretches: [{ start, end }] }: the times as they were marked, read on
 *                                   the clock of `zone` (the one the form named). Everything is decided where the
 *                                   website's form sends them (`proposeForCall`). Nothing changes about the call:
 *                                   it moves only when the other person chooses a time
 *
 * A call that does not exist and one that is somebody else's are the same "not found". Everything is said in the
 * language the app asked with (plans/171, part 3, piece 3p).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/move">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const form = await moveFormForApp(asked.person!.id, id, new Date(), asked.language);
  return form ? answer(form) : refuse("not_found", undefined, undefined, asked.language);
}

export async function POST(request: Request, ctx: RouteContext<"/api/app/calls/[id]/move">) {
  // Proposing is for someone who may act, as the website's form is.
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const { language } = asked;
  const me = asked.person!;
  const now = new Date();
  const form = await moveFormFor(id, me.id, now);
  if (!form) return refuse("not_found", undefined, undefined, language);
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { zone?: unknown; stretches?: unknown };
  const stretches = Array.isArray(given.stretches) ? given.stretches.map((one: unknown) => ({ start: String((one as { start?: unknown })?.start ?? ""), end: String((one as { end?: unknown })?.end ?? "") })) : [];
  try {
    const proposal = await proposeForCall({ callId: id, personId: me.id, stretches, zone: typeof given.zone === "string" ? given.zone : "", now });
    const body: AppMoveSent = { proposal: proposal.id, notice: say(words(language, "move-call").sent, { name: form.otherName }, language) };
    return answer(body);
  } catch (error) {
    if (!(error instanceof CalendarError)) console.error("[move] proposing another time for a call failed for the app", error);
    return error instanceof CalendarError ? refuseWith("not_valid", error, language) : refuse("not_valid", words(language, "proposal-refusals").notSent, undefined, language);
  }
}
