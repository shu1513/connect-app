import { hourOf } from "@/lib/home/hourly-price";
import { db } from "@/db";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { moreTimeFor } from "@/lib/app-door/more-time";
import { payAfterLineFor } from "@/lib/app-door/pay-after-line";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppCallLive } from "@/lib/app-door/types";
import { otherNameOf } from "@/lib/call-page/gather";
import { moreTimeSaid } from "@/lib/extend/more-time-said";
import { liveAndCallFor } from "@/lib/call-page/live";
import { roomSaid } from "@/lib/call-page/room-said";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { refused } from "@/lib/booking/refused";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { refusalSaid } from "@/words/said";
import { formatMoney } from "@/lib/payments/access";
import { words } from "@/words/areas";

/**
 * GET /api/app/calls/[id]/live: where a call stands, from our own record: its end (which moves
 * when time is added), whether it was cancelled or stopped, and what there is to show or do about
 * more time. The app's call screen asks near the end of the call and after a lost connection, as
 * the website's does (plans/45-phone-apps/09-the-call.md). The same reading as the website's
 * address. What it says about more time is put into sentences here, so that the app holds no
 * price and no rule (plans/45-phone-apps/09b-during-the-call.md, decisions 4 and 6).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/calls/[id]/live">) {
  // Also for someone whose account was paused a moment ago: they may still be in the call, and its end is theirs to know.
  // And for a copy of the app that has become too old meanwhile: when the other person ends the call, this is how the
  // screen learns of it and reaches "Report" and "Block".
  const asked = await appRequest(request, "member", { safety: true });
  if (asked instanceof Response) return asked;
  const { id } = await ctx.params;
  const me = asked.person!;
  const found = await liveAndCallFor(me.id, id);
  if (!found) return refuse("not_found", undefined, undefined, asked.language);
  const { live, call, role } = found;
  // Requests for more time only exist near a call's end: the two things below are only looked up then.
  let moreTime: AppCallLive["moreTime"] = null;
  if (live.extension || live.lastExtension || live.addTime) {
    const other = (await otherNameOf(call, role)) ?? (role === "host" ? words(asked.language, "call").customerFirst : words(asked.language, "room").theHost);
    // Added time paid by card is a new payment: a customer who cannot start one is not offered it (plans/47, decision 9),
    // in the sentence written for the apps. Only asked for a call that has a price, while its customer can ask.
    const stoppedText = role === "customer" && live.addTime && live.addTime.pricePer15Cents > 0 ? await whyNoNewPayment(db, me.id, { forApp: true }) : null;
    // (Said in the asker's language: the sentence stands in the area "booking-refusals".)
    const stopped = stoppedText === null ? null : refusalSaid(refused.stopped(stoppedText), asked.language);
    // The bar of "more time", in the asker's language (plans/171, piece 2m).
    moreTime = moreTimeFor({ role, other, live, membershipsOff: switchesForApps(asked.switches).memberships === "off", stopped, said: moreTimeSaid(asked.language) });
  }
  const body: AppCallLive = { endsAt: live.endsAt, serverNow: live.serverNow, cancelled: live.cancelled, safetyEnded: live.safetyEnded, moreTime };
  // A call now that is paid for afterwards, while it goes on: what stands under the clock (plans/85-call-now-pay-after.md).
  // In the asker's language, as the room's own sentences are (plans/171, piece 2l).
  if (call.payAfter) {
    const said = roomSaid(asked.language);
    body.payAfter = live.payAfter
      ? payAfterLineFor(
          {
            about: live.payAfter,
            role,
            other: (await otherNameOf(call, role)) ?? (role === "host" ? words(asked.language, "call").customerFirst : said.room.theHost),
            endsAt: live.endsAt,
            perHour: formatMoney(hourOf(call.pricePer15Cents), call.currency),
            perMinute: formatMoney(perMinuteCents(call.pricePer15Cents), call.currency),
          },
          said,
        )
      : null;
  }
  return answer(body);
}
