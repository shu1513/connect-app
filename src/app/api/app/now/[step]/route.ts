import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { nowFor } from "@/lib/app-door/now";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppNowAgain, AppNowAnswered } from "@/lib/app-door/types";
import { switchRefusalSaid } from "@/lib/booking/available-now-said";
import { BookingError } from "@/lib/booking/bookings";
import { answerNow, availableAgain, setAvailableNow, stillHere } from "@/lib/booking/now";
import { placeFrom } from "@/lib/booking/now-rules";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { isUuid } from "@/lib/booking/rules";
import { words } from "@/words/areas";

const SWITCH = ["on", "off", "here", "again"];
const ANSWER = ["accept", "decline", "block"] as const;

/**
 * What a host does with "available now" from the phone app
 * (plans/45-phone-apps/11-available-now.md), on the very functions the website's page uses:
 *
 *   POST /api/app/now/on       { place }            slide it on. It has no end time (plans/84-available-now-slide.md)
 *   POST /api/app/now/off      { place, period? }   switch off. With `period`: the app leaving the front, which
 *                                                   ends only that period, and only if this phone started it
 *   POST /api/app/now/here     { place }            "still here": counts only from the phone that started the period
 *   POST /api/app/now/again    { place }            after a call now she accepted: available again if that call is
 *                                                   over (plans/151, part 6); `wait` says it is still running
 *   POST /api/app/now/accept   { place, id }        accept a request for a call now: the call is booked, the saved
 *                                                   card is tried at once, and the answer names the call
 *   POST /api/app/now/decline  { place, id }        decline it
 *   POST /api/app/now/block    { place, id }        decline it and block the person; asked again after a decline
 *                                                   that went through, it only blocks
 *
 * `place` is the name the phone made up for itself; without one nothing is done, since a period must be
 * some place's. Who the host is comes from the sign-in. For someone who may act, as on the website. All
 * of it is refused while "available now" is switched off for the apps: a period a phone started then
 * runs out by itself, within the server's 15 seconds. The first three answer with the screen as it
 * stands afterwards, with the server's own clock.
 *
 * Every answer and every refusal is in the asker's language (plans/171, part 3, piece 3q): a refusal that knows
 * its sentence says it (what the switch is refused with, the area "available-now-refusals"; what "Accept" and
 * "Decline" are refused with, "host-request-refusals"); "Something went wrong. Nothing was changed. Please try
 * again." is a request's own, and "Something went wrong. Please try again." the sign-in pages'. English still:
 * what is said after a block (part 4).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/now/[step]">) {
  const { step } = await ctx.params;
  const answering = ANSWER.find((one) => one === step);
  if (!SWITCH.includes(step) && !answering) {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found");
  }
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off", undefined, undefined, asked.language);
  const me = asked.person!;
  const { language } = asked;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { place?: unknown; period?: unknown; id?: unknown };
  const place = placeFrom("app", given.place);
  if (!place) return refuse("not_valid", undefined, undefined, asked.language);
  const now = new Date();

  if (answering) {
    if (typeof given.id !== "string" || !isUuid(given.id)) return refuse("not_found", undefined, undefined, asked.language);
    let done: Awaited<ReturnType<typeof answerNow>>;
    try {
      done = await answerNow({ hostId: me.id, bookingId: given.id, answer: answering, now });
    } catch (error) {
      if (!(error instanceof BookingError)) console.error(`[now] the answer "${answering}" failed for the app`, error);
      return error instanceof BookingError ? refuseWith("not_valid", error, language) : refuse("not_valid", words(language, "request-refusals").wentWrong, undefined, language);
    }
    // A request that does not exist, somebody else's, and a booked one (answered on its own page) are the same "not found".
    if (done.kind === "not_found") return refuse("not_found", undefined, undefined, asked.language);
    // The answer is given by now. If the panel cannot be read after it, that is "it cannot be told", never "nothing
    // was changed": the app then reads again and finds the call.
    const panel = await nowFor(me, place, new Date(), language).catch((error) => {
      console.error(`[now] the panel could not be read after the answer "${answering}", for the app`, error);
      return null;
    });
    if (!panel) return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
    const body: AppNowAnswered = {
      callId: done.kind === "accepted" ? done.callId : null,
      // (What is said after a block is English: plans/171, part 4.)
      notice: done.kind === "block_failed" ? NOW_WORDS.blockFailed : done.kind === "accepted" ? null : answering === "block" ? NOW_WORDS.declinedAndBlocked : words(language, "host-requests").declined,
      blockAgain: done.kind === "block_failed" ? given.id : null,
      now: panel,
    };
    return answer(body);
  }

  if (step === "again") {
    let wait: boolean;
    try {
      wait = (await availableAgain({ hostId: me.id, now, place })).wait;
    } catch (error) {
      console.error(`[now] the step "again" failed for the app`, error);
      return refuse("not_valid", words(language, "sign-in").wentWrong, undefined, language);
    }
    const body: AppNowAgain = { wait, now: await nowFor(me, place, new Date(), language) };
    return answer(body);
  }

  try {
    if (step === "here") await stillHere(me.id, now, place);
    else if (step === "on") await setAvailableNow({ hostId: me.id, on: true, now, place });
    else {
      if (given.period !== undefined && (typeof given.period !== "string" || !isUuid(given.period))) return refuse("not_valid", undefined, undefined, asked.language);
      await setAvailableNow({ hostId: me.id, on: false, now, place, closing: typeof given.period === "string" ? { period: given.period } : undefined });
    }
  } catch (error) {
    if (!(error instanceof BookingError)) console.error(`[now] the step "${step}" failed for the app`, error);
    // (A refusal of the switch, with the hour in it written the asker's way.)
    return refuse("not_valid", error instanceof BookingError ? switchRefusalSaid(error, language) : words(language, "sign-in").wentWrong, undefined, language);
  }
  return answer(await nowFor(me, place, new Date(), language));
}
