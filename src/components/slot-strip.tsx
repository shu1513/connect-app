"use client";

import { useSyncExternalStore } from "react";
import { SLOT_STRIP } from "@/lib/booking/slot-strip";

const subscribe = () => () => {};
const MINUTE = 60_000;

/**
 * A small strip of a host's day beside a request (the founder, 7 December 2026): where the time asked for falls,
 * and what she already has near it. One strip for each time asked for. People who asked for the same time stand
 * side by side in it, each as long as the call they asked for, so she sees at a glance that it is one slot and
 * who wants how much of it.
 *
 * What she already has is grey and says only "Booked" (a call of hers, as host or as customer) or "Kept" (a time
 * she keeps for one person): the names are on her calendar, further down the page.
 *
 * Where the blocks stand does not depend on a time zone, so the server draws them. The day and the hours are the
 * viewer's own, as everywhere on the page, and appear once the page runs in the browser.
 */
export function SlotStrip({ start, asks, taken }: { start: string; asks: { name: string; minutes: number }[]; taken: { startsAt: string; endsAt: string; kind: "call" | "kept" }[] }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const at = Date.parse(start);
  const longest = Math.max(...asks.map((ask) => ask.minutes));
  const from = at - SLOT_STRIP.beforeMinutes * MINUTE;
  // A call longer than an hour and a half gets more room after it, in whole hours.
  const minutes = SLOT_STRIP.beforeMinutes + Math.max(SLOT_STRIP.afterMinutes, Math.ceil((longest + 30) / 60) * 60);
  const to = from + minutes * MINUTE;
  const y = (moment: number) => ((moment - from) / MINUTE / minutes) * SLOT_STRIP.height;

  // The whole hours in view, by the viewer's own clock.
  const hours: number[] = [];
  if (inBrowser) {
    const first = new Date(from);
    for (let hour = from + ((60 - first.getMinutes()) % 60) * MINUTE - first.getSeconds() * 1000; hour < to; hour += 60 * MINUTE) hours.push(hour);
  }
  const blocks = taken
    .map((one) => ({ kind: one.kind, startsAt: one.startsAt, top: Math.max(0, y(Date.parse(one.startsAt))), bottom: Math.min(SLOT_STRIP.height, y(Date.parse(one.endsAt))) }))
    .filter((block) => block.bottom - block.top >= 1);
  const said = `Where this time falls in your day. ${blocks.length === 0 ? "Nothing else is booked near it." : blocks.length === 1 ? "One other time is taken near it." : `${blocks.length} other times are taken near it.`}`;

  return (
    <div role="img" aria-label={said} data-slot-strip={start}>
      <p className="text-xs font-semibold text-[#44403c]">{inBrowser ? new Date(at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : " "}</p>
      <div className="relative mt-1.5 overflow-hidden" style={{ height: SLOT_STRIP.height }}>
        {hours.map((hour) => (
          <div key={hour} className="absolute inset-x-0 text-[11px] leading-none text-[#78716c]" style={{ top: y(hour), borderTop: "1px solid #e7e5e4" }}>
            <span className="absolute top-0.5 left-0">{new Date(hour).toLocaleTimeString(undefined, { hour: "numeric" })}</span>
          </div>
        ))}
        <div className="absolute inset-y-0 right-0 left-11">
          {blocks.map((block) => (
            <div
              key={`${block.kind}${block.startsAt}`}
              className="absolute inset-x-0 flex items-center overflow-hidden px-1.5 text-[11px] leading-none text-[#57534e]"
              style={{ top: block.top + 1, height: Math.max(3, block.bottom - block.top - 1), borderRadius: 4, background: "#e7e5e4" }}
              data-slot-taken={block.kind}
            >
              {block.bottom - block.top >= 14 && (block.kind === "call" ? "Booked" : "Kept")}
            </div>
          ))}
          <div className="absolute inset-x-0 flex items-start gap-0.5" style={{ top: y(at) + 1 }}>
            {asks.map((ask, index) => (
              <div
                key={index}
                className="flex min-w-0 flex-1 items-start overflow-hidden px-1 pt-px text-[11px] leading-none font-semibold text-[#9a3412]"
                style={{ height: Math.max(14, (ask.minutes / minutes) * SLOT_STRIP.height - 1), borderRadius: 4, border: "1px dashed #c2410c", background: "rgb(255 237 213 / 0.9)" }}
                title={`${ask.name}, ${ask.minutes} minutes`}
                data-slot-ask
              >
                <span className="truncate">{asks.length > 2 ? Array.from(ask.name)[0] : ask.name.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
