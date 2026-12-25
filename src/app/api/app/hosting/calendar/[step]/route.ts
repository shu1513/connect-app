import { addOffFor, changeHoursFor, keepCardForApp, keepTimeFor, removeKeptFor, removeOffFor, saveChoicesFor, saveSetFor } from "@/lib/app-door/calendar";
import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { hasProfile } from "@/lib/app-door/hosting";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppCalendarDone, AppKeepCard } from "@/lib/app-door/types";
import { CalendarError } from "@/lib/booking/calendar";
import { refusedFor } from "@/lib/booking/hours-refused";
import { words } from "@/words/areas";

/**
 * The steps of the calendar screen (plans/45-phone-apps/15-a-hosts-hours.md), on the very
 * functions the website's forms call:
 *
 *   POST /api/app/hosting/calendar/choices     { timeZone, shortest, longest, noticeMinutes, horizonWeeks, breakMinutes }
 *     (an app installed before plan 101 sends the notice as `noticeHours`: still read, see `saveChoicesFor`)
 *   POST /api/app/hosting/calendar/hours       { add? { weekday | weekdays, from, to, membersOnly? }, remove?, cut? { mark, members }, look? }
 *   POST /api/app/hosting/calendar/set         { remove: [id], add: [{ weekday, startMinute, endMinute, membersOnly? }], dates: [{ day, hours: [...] | null }], cut? }
 *                                              (the calendar she paints on, plans/94: everything she painted, saved together or not at all)
 *   POST /api/app/hosting/calendar/off         { from, to }   ("2026-12-24T09:00", in the calendar's time zone)
 *   POST /api/app/hosting/calendar/off-remove  { id }
 *   POST /api/app/hosting/calendar/kept        { person, start, length }   (a time kept for one person, part 15b)
 *   POST /api/app/hosting/calendar/kept-remove { id }
 *   POST /api/app/hosting/calendar/kept-about  { person }   (the card of the person she chose, plans/97: it reads, and changes nothing)
 *
 * For a host whose account is not paused. A step that was done answers with the sentence the
 * website shows after it; a refusal is the shared function's own sentence. A cut in hours that
 * touches members is answered with the step to show first (`ask`), and nothing is saved by that.
 *
 * Her hours, her time off and her choices are answered in the asker's language (plans/171, part 3, piece 3l), and
 * so is every refusal that knows its sentence, with a day or a length in it written her way (`refusedFor`). The
 * steps of "A time for one person" and the step for her members answer in the asker's language too (piece 3n).
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  if (step !== "choices" && step !== "hours" && step !== "set" && step !== "off" && step !== "off-remove" && step !== "kept" && step !== "kept-remove" && step !== "kept-about") return refuse("not_found", undefined, undefined, asked.language);
  const body = (await request.json().catch(() => null)) as unknown;
  const sent = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  if (!(await hasProfile(me.id))) return refuse("not_found", undefined, undefined, asked.language);
  const done = (said: string) => answer({ said } satisfies AppCalendarDone);
  try {
    if (step === "choices") return done(await saveChoicesFor(me, sent, asked.language));
    if (step === "off") return done(await addOffFor(me, sent, new Date(), asked.language));
    if (step === "off-remove") return done(await removeOffFor(me, sent, asked.language));
    if (step === "kept") return done(await keepTimeFor(me, sent, new Date(), asked.language));
    if (step === "kept-remove") return done(await removeKeptFor(me, sent, new Date(), asked.language));
    if (step === "kept-about") return answer((await keepCardForApp(me, sent, new Date(), asked.language)) satisfies AppKeepCard);
    if (step === "set") return answer((await saveSetFor(me, switchesForApps(asked.switches).memberships, sent, new Date(), asked.language)) satisfies AppCalendarDone);
    return answer((await changeHoursFor(me, switchesForApps(asked.switches).memberships, sent, new Date(), asked.language)) satisfies AppCalendarDone);
  } catch (error) {
    if (error instanceof CalendarError) return refuseWith("not_valid", refusedFor(error, asked.language), asked.language);
    console.error("[app calendar] a step failed", error instanceof Error ? error.message : error);
    return refuse("not_valid", words(asked.language, "hours-refusals").wentWrongApp, undefined, asked.language);
  }
}
