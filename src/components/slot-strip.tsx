"use client";

import { useSyncExternalStore } from "react";
import { SLOT_STRIP } from "@/lib/booking/slot-strip";
import { weekStart } from "./week-start";

const subscribe = () => () => {};
const MINUTE = 60_000;

/**
 * A small picture of a host's week beside a request (the founder, 7 December 2026): where the time asked for falls
 * in the week, and what she already has that week. One picture for each time asked for.
 *
 * What she already has is a grey bar with no words (a call of hers, as host or as customer, or a time she keeps
 * for one person): the names are on her calendar, further down the page. The time asked for is orange, on a day
 * that is tinted; where several people asked for it, it is so many slivers side by side. A very short call is drawn
 * a little taller than it is, so it can be seen.
 *
 * The week, its days and its hours are the viewer's own (their time zone, the first day of the week of their
 * language), as on the big calendar. The server knows none of that, so the picture is drawn once the page runs in
 * the browser; until then its place is kept, so nothing jumps.
 */
export function SlotStrip({ start, minutes, people, taken }: { start: string; /** The longest call asked for at this time. */ minutes: number; /** How many people asked for this time. */ people: number; taken: { startsAt: string; endsAt: string; kind: "call" | "kept" }[] }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!inBrowser) return <div style={{ height: SLOT_STRIP.height + 38 }} data-slot-strip={start} />;

  const at = new Date(start);
  // The seven days of the week that holds the time, each from its own midnight (a day with a clock change is an hour shorter or longer).
  const back = (at.getDay() - weekStart() + 7) % 7;
  const days = Array.from({ length: 8 }, (_, index) => new Date(at.getFullYear(), at.getMonth(), at.getDate() - back + index).getTime());
  const weekFrom = days[0];
  const weekTo = days[7];
  /** The parts of a stretch of time that fall on each day of the week, in minutes from that day's midnight. */
  const partsOf = (from: number, to: number) =>
    days.slice(0, 7).flatMap((dayStart, day) => {
      const first = Math.max(from, dayStart);
      const last = Math.min(to, days[day + 1]);
      return last > first ? [{ day, from: (first - dayStart) / MINUTE, to: (last - dayStart) / MINUTE }] : [];
    });
  const asked = partsOf(at.getTime(), at.getTime() + minutes * MINUTE);
  const bars = taken.flatMap((one) => partsOf(Date.parse(one.startsAt), Date.parse(one.endsAt)));
  const inWeek = taken.filter((one) => Date.parse(one.startsAt) < weekTo && Date.parse(one.endsAt) > weekFrom).length;

  // The hours shown: nine in the morning to nine at night, and earlier or later where something that week needs it.
  const everything = [...asked, ...bars];
  const fromHour = Math.min(SLOT_STRIP.fromHour, ...everything.map((part) => Math.floor(part.from / 60)));
  const toHour = Math.max(SLOT_STRIP.toHour, ...everything.map((part) => Math.ceil(part.to / 60)));
  const y = (minute: number) => ((minute - fromHour * 60) / ((toHour - fromHour) * 60)) * SLOT_STRIP.height;
  const hourName = (hour: number) => new Date(2020, 0, 1, hour % 24).toLocaleTimeString(undefined, { hour: "numeric" });
  const dayName = (day: number, long = false) => new Date(days[day]).toLocaleDateString(undefined, long ? { month: "short", day: "numeric" } : { weekday: "narrow" });
  const said = `The week of this time in your calendar, ${dayName(0, true)} to ${dayName(6, true)}. ${inWeek === 0 ? "Nothing else is booked that week." : inWeek === 1 ? "One other time is taken that week." : `${inWeek} other times are taken that week.`}`;

  return (
    <div role="img" aria-label={said} data-slot-strip={start}>
      <p className="text-xs font-semibold text-[#44403c]">
        {dayName(0, true)} – {dayName(6, true)}
      </p>
      <div className="mt-1.5 grid text-center text-[11px] leading-4 text-[#78716c]" style={{ gridTemplateColumns: "34px repeat(7, 1fr)" }}>
        <span />
        {days.slice(0, 7).map((dayStart, day) => (
          <span key={dayStart} className={day === asked[0]?.day ? "font-bold text-[#9a3412]" : undefined}>
            {dayName(day)}
          </span>
        ))}
      </div>
      <div className="relative grid" style={{ height: SLOT_STRIP.height, gridTemplateColumns: "34px repeat(7, 1fr)" }}>
        <div className="relative text-left text-[11px] leading-none text-[#78716c]">
          <span className="absolute top-0 left-0">{hourName(fromHour)}</span>
          <span className="absolute bottom-0 left-0">{hourName(toHour)}</span>
        </div>
        {days.slice(0, 7).map((dayStart, day) => (
          <div key={dayStart} className="relative" style={{ borderLeft: "1px solid #e7e5e4", background: asked.some((part) => part.day === day) ? "#fff7ed" : undefined }} data-slot-day={day}>
            {bars
              .filter((bar) => bar.day === day)
              .map((bar, index) => (
                <div key={index} className="absolute" style={{ left: 2, right: 2, top: y(bar.from), height: Math.max(3, y(bar.to) - y(bar.from)), borderRadius: 2, background: "#a8a29e" }} data-slot-taken />
              ))}
            {asked
              .filter((part) => part.day === day)
              .map((part, index) => (
                // One sliver for each person who asked (at most four fit), side by side: one slot, wanted by several.
                <div key={index} className="absolute flex" style={{ left: 1, right: 1, top: y(part.from), height: Math.max(6, y(part.to) - y(part.from)), gap: 1 }} data-slot-ask>
                  {Array.from({ length: Math.min(people, 4) }, (_, sliver) => (
                    <div key={sliver} className="flex-1" style={{ borderRadius: 2, background: "#ea580c" }} />
                  ))}
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
