"use client";

import { useSyncExternalStore } from "react";
import { betweenSides } from "@/components/from-start";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { SLOT_STRIP } from "@/lib/booking/slot-strip";
import { daysInView, segmentsOf } from "@/lib/home/calendar";
import { SLOT_STRIP_ENGLISH, type SlotStripSaid, stripSaid } from "@/lib/home/home-calendar-words";
import { dayOf } from "@/lib/home/rules";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";

const subscribe = () => () => {};
/** A calendar day ("2026-12-07") as a moment that is that day everywhere, for its name. */
const plain = (day: string) => new Date(`${day}T12:00:00Z`);

/**
 * A small picture of a host's week beside a request (the founder, 7 December 2026): where the time asked for falls
 * in the week, and what she already has that week. One picture for each time asked for.
 *
 * What she already has is a grey bar with no words (a call of hers, as host or as customer, or a time she keeps
 * for one person): the names are on her calendar, further down the page. The time asked for is orange, on a day
 * that is tinted; where several people asked for it, it is so many slivers side by side, each as long as that
 * person's call would be. A very short call is drawn a little taller than it is, so it can be seen. Where she
 * already has something at the very time asked for, the orange takes the left half of the day and that grey bar the
 * right half, so neither hides the other.
 *
 * The week, its days and its hours are the viewer's own (their time zone, the first day of the week of their
 * language), and a bar sits where the clock shows it, as on the big calendar, whose rules place it
 * (`segmentsOf`). The server knows none of that, so the picture is drawn once the page runs in the browser; until
 * then its place is kept, so nothing jumps.
 *
 * `said`: what a screen reader is told about the picture, as the page says it to its reader, with the reader's
 * language, which also settles the day the week starts on (plans/171, piece 2d: the home page hands it, and so do
 * the page of one request and a host's list of requests). A page that hands nothing gets English.
 */
export function SlotStrip({ start, ends, taken, said = SLOT_STRIP_ENGLISH }: { said?: SlotStripSaid; start: string; /** When each call asked for at this time would end: one for each person who asked. */ ends: string[]; taken: { startsAt: string; endsAt: string; kind: "call" | "kept" }[] }) {
  // Dates and clock times follow the language of the page (plans/171, part 2, rule 7): the browser's own way in English.
  const locale = useDateLocale();
  const pageLanguage = usePageLanguage();
  const zone = useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
  if (!zone) return <div style={{ height: SLOT_STRIP.height + 38 }} data-slot-strip={start} />;

  const at = new Date(start);
  const askedDay = dayOf(at, zone);
  // The day a week starts on, as on the home calendar: the browser's own on an English page, as before.
  const days = daysInView(askedDay, 7, weekStartFor(said.language, navigator.language, weekInfoOf(navigator.language)));
  const people = ends.slice(0, SLOT_STRIP.slivers);
  const asked = segmentsOf(
    people.map((end, person) => ({ person, startsAt: at, endsAt: new Date(end) })),
    days,
    zone,
  );
  const bars = segmentsOf(
    taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })),
    days,
    zone,
  );
  const inWeek = new Set(bars.map((bar) => bar.call)).size;
  const lastEnd = Math.max(...ends.map((end) => Date.parse(end)));
  const atOnce = taken.some((one) => Date.parse(one.startsAt) < lastEnd && Date.parse(one.endsAt) > at.getTime());

  // The hours shown: nine in the morning to nine at night, and earlier or later where something that week needs it.
  const everything = [...asked, ...bars];
  const fromHour = Math.min(SLOT_STRIP.fromHour, ...everything.map((part) => Math.floor(part.from / 60)));
  const toHour = Math.max(SLOT_STRIP.toHour, ...everything.map((part) => Math.ceil(part.to / 60)));
  const y = (minute: number) => ((minute - fromHour * 60) / ((toHour - fromHour) * 60)) * SLOT_STRIP.height;
  const hourName = (hour: number) => new Date(2020, 0, 1, hour % 24).toLocaleTimeString(locale, { hour: "numeric" });
  const dayName = (day: string, long = false) => plain(day).toLocaleDateString(locale, { ...(long ? { month: "short", day: "numeric" } : { weekday: "narrow" }), timeZone: "UTC" });
  const label = stripSaid(said, { from: dayName(days[0], true), to: dayName(days[6], true), count: inWeek }, atOnce);

  return (
    <div role="img" aria-label={label} data-slot-strip={start}>
      <p className="text-xs font-semibold text-[#44403c]">
        {dayName(days[0], true)} – {dayName(days[6], true)}
      </p>
      <div className="mt-1.5 grid text-center text-[11px] leading-4 text-[#78716c]" style={{ gridTemplateColumns: "34px repeat(7, 1fr)" }}>
        <span />
        {days.map((day) => (
          <span key={day} className={day === askedDay ? "font-bold text-[#9a3412]" : undefined}>
            {dayName(day)}
          </span>
        ))}
      </div>
      <div className="relative grid" style={{ height: SLOT_STRIP.height, gridTemplateColumns: "34px repeat(7, 1fr)" }}>
        <div className="relative text-start text-[11px] leading-none text-[#78716c]">
          <span className="absolute top-0 start-0">{hourName(fromHour)}</span>
          <span className="absolute bottom-0 start-0">{hourName(toHour)}</span>
        </div>
        {days.map((day) => {
          // The parts of the time asked for that fall on this day: all begin together (at the time, or at midnight).
          const mine = asked.filter((part) => part.day === day);
          // Something she already has at the very time asked for: the two then share the day's width, orange on the
          // day's start side and grey on its end side (left and right; the other way round on a page written from the
          // right: plans/171, part 6, rule 4), so neither hides the other.
          const askedTo = Math.max(0, ...mine.map((part) => part.to));
          const clashes = (bar: { from: number; to: number }) => mine.length > 0 && bar.from < askedTo && bar.to > mine[0].from;
          const today = bars.filter((bar) => bar.day === day);
          const shared = today.some(clashes);
          return (
            <div key={day} className="relative" style={{ borderInlineStart: "1px solid #e7e5e4", background: mine.length > 0 ? "#fff7ed" : undefined }} data-slot-day={day}>
              {today.map((bar, index) => (
                <div key={index} className="absolute" style={{ ...betweenSides(clashes(bar) ? "50%" : 2, 2), top: y(bar.from), height: Math.max(3, y(bar.to) - y(bar.from)), borderRadius: 2, background: "#a8a29e" }} data-slot-taken />
              ))}
              {mine.length > 0 && (
                // One sliver for each person who asked (at most four fit), side by side: one slot, wanted by several.
                <div className="absolute flex" style={{ ...betweenSides(1, shared ? "50%" : 1), top: y(mine[0].from), gap: 1, alignItems: "flex-start" }} data-slot-ask>
                  {people.map((_, person) => {
                    const part = mine.find((one) => one.call.person === person);
                    // Someone whose call would be over before this day keeps their place, empty.
                    return <div key={person} className="flex-1" style={part ? { height: Math.max(6, y(part.to) - y(part.from)), borderRadius: 2, background: "#ea580c" } : undefined} />;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
