"use client";

import { type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { KeepWeek } from "@/lib/booking/kept-times";
import type { KeepHints } from "@/lib/home/kept-time-words";
import { BAR_ROOM } from "@/components/bar-room";
import { columnUnder } from "@/components/from-start";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { addDays, CALENDAR, daysInView, dayToMoveTo, minuteOfDay, segmentsOf } from "@/lib/home/calendar";
import { clockTimeSaid } from "@/lib/home/day-names";
import { HOURS_GRID } from "@/lib/home/hours-draft";
import { fieldOfStart, isBefore, type KeepStart, startAt, startOfField, partsOf, startPressed, touchesTaken } from "@/lib/home/keep-draft";
import { dayOf } from "@/lib/home/rules";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";

/** Wide enough for seven days side by side. Narrower, three. (As the calendar of her hours.) */
const WIDE = "(min-width: 720px)";
const watchWidth = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const HOUR = CALENDAR.hourPixels;
const HEIGHT = 24 * HOUR;
const hourLines = { backgroundImage: "linear-gradient(to bottom, #e7e5e4 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px` };
const stripes = { backgroundImage: "repeating-linear-gradient(135deg, rgba(87,83,78,0.22) 0 4px, rgba(231,229,228,0.5) 4px 9px)" };
const DAY = 24 * 3_600_000;
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const place = (part: { from: number; to: number }) => ({ top: (part.from / 60) * HOUR, height: Math.max(((part.to - part.from) / 60) * HOUR - 1, 6) });
const clockOf = (moment: string, timeZone: string): KeepStart => ({ day: dayOf(new Date(moment), timeZone), minute: minuteOfDay(new Date(moment), timeZone) });

/**
 * What stands in the way of a call of so many minutes from this start ("2026-12-10T15:00", on the clock of her
 * calendar's time zone), in the server's own sentence, or null: too soon, too far ahead, or touching something she is
 * taken for (her break after the call included). A hint from what the page was sent: the server decides.
 * `hints`: those three sentences as the page says them to its reader (plans/171, part 3, piece 3n).
 */
export function hintOf(week: KeepWeek, start: string, minutes: number, timeZone: string, hints: KeepHints): string | null {
  const begun = startOfField(start);
  if (!begun) return null;
  const earliest = clockOf(week.earliest, timeZone);
  const latest = clockOf(week.latest, timeZone);
  if (week.lead && hints.tooSoon && isBefore(begun, earliest)) return hints.tooSoon;
  if (isBefore(latest, begun)) return hints.tooFar;
  // By the clock: asked for its own day and the next, whatever days are in view.
  const taken = week.taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));
  return touchesTaken(begun, minutes + week.breakMinutes, segmentsOf(taken, [begun.day, addDays(begun.day, 1)], timeZone)) ? hints.taken : null;
}

/**
 * The calendar on which a host chooses the time of one call she offers to one person: a time she keeps
 * (plans/97-keep-a-time-on-a-calendar.md) and a time she proposes in place of a request
 * (plans/102-propose-on-a-calendar.md). One piece, so the two can never differ.
 *
 * A week of her calendar (three days on a narrow screen), in her calendar's time zone. Grey is what she is taken for
 * (the break after each call included); striped is too soon or too far ahead; a dashed outline is a time somebody
 * asked for and she has not answered yet (`asked`: it stands in the way of nothing). A press puts the block of the
 * call there; with a mouse the block is dragged to any other time or day in view; under a finger a drag scrolls the
 * page, so a finger taps. The block is as long as `minutes`, and holds the same time as `start`, the typed field of
 * the form around it: every move is handed to `onStart`.
 *
 * What it shows about "taken" and "too soon" is a hint from what the page was sent, on the clock: the server decides
 * when she sends the form. The calendar is drawn for the eye and is hidden from a screen reader; the form's typed
 * field and its line of words say the same. Before the page's script runs nothing is drawn.
 */
export function PickWeek({
  timeZone,
  today,
  week,
  minutes,
  start,
  onStart,
  asked,
  opensOn,
  hours = 9,
  said,
}: {
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  week: KeepWeek;
  /** How long the call is. */
  minutes: number;
  /** "2026-12-10T15:00", or empty: what the typed field holds. */
  start: string;
  onStart: (start: string) => void;
  /** Times somebody asked her for that still wait for her answer. */
  asked?: Array<{ startsAt: string; endsAt: string }>;
  /** A moment whose day and hour are in view when the calendar opens (the time a request asked for). Without it: the first days a time can start on, from 8 in the morning. */
  opensOn?: string;
  /** How many hours the window shows at most before it scrolls. */
  hours?: number;
  /** The kept time's own words, as the page says them to its reader: the line over the calendar, the key, and the three hints. */
  said: { how: string; keys: { taken: string; shut: string; asked: string; block: string }; hints: KeepHints };
}) {
  // Dates and clock times follow the language of the page (plans/171, part 2, rule 7): the browser's own way in English.
  const locale = useDateLocale();
  const language = usePageLanguage();
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  const [shown, setShown] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ pointer: number; grab: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const hoursWindow = useRef<HTMLDivElement>(null);
  // A mouse drags; a finger taps.
  const lastPointer = useRef("mouse");

  // ---- The clock of her calendar: the earliest and the latest start, and what she is taken for.
  const earliest = useMemo(() => clockOf(week.earliest, timeZone), [week.earliest, timeZone]);
  const latest = useMemo(() => clockOf(week.latest, timeZone), [week.latest, timeZone]);
  const taken = useMemo(() => week.taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })), [week.taken]);
  const waiting = useMemo(() => (asked ?? []).map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })), [asked]);
  const opens = useMemo(() => (opensOn ? clockOf(opensOn, timeZone) : null), [opensOn, timeZone]);
  const begun = startOfField(start);
  const canPut = (day: string) => day >= today && day <= latest.day;

  const drawn = wide !== null;
  // Where the window of hours opens: an hour before the time asked for, or at 8 in the morning. (The calendar is only
  // drawn where it can be seen: a window inside a part of the page that is folded shut has no size, and could not be
  // scrolled. The form of a proposal draws it when its fold is first opened.)
  const opensAtHour = opens ? Math.max(0, Math.floor(opens.minute / 60) - 1) : HOURS_GRID.opensAtHour;
  useLayoutEffect(() => {
    if (drawn && hoursWindow.current) hoursWindow.current.scrollTop = opensAtHour * HOUR;
  }, [drawn, opensAtHour]);

  // A time that comes from the field (typed, not put on the calendar: a press or a drag writes down what it handed
  // over itself, in `put`) brings its days into view, that day first. Counted, so the hours can follow below.
  const [seen, setSeen] = useState(start);
  const [typed, setTyped] = useState(0);
  if (seen !== start) {
    setSeen(start);
    setTyped(typed + 1);
    if (begun && canPut(begun.day)) setShown(begun.day);
  }
  // And when its block would begin out of sight, its hour comes into sight. A block put or dragged on the calendar is
  // under the pointer, and the hours stay where they are.
  const begunMinute = begun?.minute ?? null;
  const followed = useRef(0);
  useLayoutEffect(() => {
    if (followed.current === typed) return;
    followed.current = typed;
    const box = hoursWindow.current;
    if (!box || box.clientHeight === 0 || begunMinute === null) return;
    const top = (begunMinute / 60) * HOUR;
    if (top < box.scrollTop || top >= box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top - HOUR);
  }, [typed, begunMinute]);

  const columns = wide ? 7 : 3;
  // The days first shown hold the earliest start: the days before it are all "too soon". A later day asked to open on (the time of a request) comes first. Three days never begin before today.
  const soonest = earliest.day > today ? earliest.day : today;
  const wanted = shown ?? (opens && opens.day > soonest && opens.day <= latest.day ? opens.day : soonest);
  const first = columns === 3 && wanted < today ? today : wanted;
  // A week starts where the page's language starts it (plans/171, piece 2a): in English, and where the browser speaks the page's language, on the browser's own first day.
  const days = drawn ? daysInView(first, columns, weekStartFor(language, navigator.language, weekInfoOf(navigator.language))) : [];

  const hint = hintOf(week, start, minutes, timeZone, said.hints);

  // ---- Putting and dragging the block. Everything is found from where the pointer is: the day by the column under it, the minute by how far down that column.
  /** The day's column under the pointer. `near`: for a drag that has left the days, the nearest one; a press or a tap must land on a day itself (not on the hours beside them). */
  const columnAt = (clientX: number, near = false): { day: string; top: number } | null => {
    const all = [...(grid.current?.querySelectorAll<HTMLElement>("[data-keep-column]") ?? [])];
    // Each day by its own edges on the screen: on a page written from the right the first day is the rightmost (plans/171, part 6, rule 4).
    const boxes = all.map((one) => one.getBoundingClientRect());
    const at = columnUnder(boxes, clientX, near);
    return at === -1 ? null : { day: all[at].dataset.keepColumn ?? "", top: boxes[at].top };
  };
  const minuteAt = (clientY: number, top: number) => ((clientY - top) / HOUR) * 60;
  const put = (next: KeepStart) => {
    const field = fieldOfStart(next);
    setSeen(field);
    onStart(field);
  };
  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    lastPointer.current = event.pointerType;
    if (drag || event.pointerType !== "mouse" || event.button !== 0) return;
    const at = columnAt(event.clientX);
    if (!at || !canPut(at.day)) return;
    const minute = minuteAt(event.clientY, at.top);
    const onBlock = begun !== null && event.target instanceof Element && event.target.closest("[data-keep-block]") !== null;
    // A press on empty time puts the block there; a press on the block takes hold of it where it was pressed.
    const from = onBlock && begun ? begun : { day: at.day, minute: startPressed(minute) };
    if (!onBlock) put(from);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ pointer: event.pointerId, grab: minute - from.minute });
  };
  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const at = columnAt(event.clientX, true);
    if (!at || !canPut(at.day)) return;
    put({ day: at.day, minute: startAt(minuteAt(event.clientY, at.top) - drag.grab) });
  };
  const pointerDone = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag?.pointer === event.pointerId) setDrag(null);
  };
  /** A finger (or a pen) taps: the block goes where it tapped. A mouse has put it already. */
  const tapped = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (lastPointer.current === "mouse") return;
    const at = columnAt(event.clientX);
    if (at && canPut(at.day)) put({ day: at.day, minute: startPressed(minuteAt(event.clientY, at.top)) });
  };

  if (!drawn) return null;

  const takenParts = segmentsOf(taken, days, timeZone);
  const askedParts = segmentsOf(waiting, days, timeZone);
  // Too soon: everything up to the earliest start. Too far: everything after the latest. Ten days hold any week in view.
  const shut = segmentsOf(
    [
      { startsAt: new Date(Date.parse(week.earliest) - 10 * DAY), endsAt: new Date(week.earliest) },
      { startsAt: new Date(week.latest), endsAt: new Date(Date.parse(week.latest) + 10 * DAY) },
    ],
    days,
    timeZone,
  );
  // The call, and her break after it: each drawn on in the next day where it runs past midnight.
  const blockParts = begun ? partsOf(begun, 0, minutes) : [];
  const restParts = begun ? partsOf(begun, minutes, minutes + week.breakMinutes) : [];
  const acrossDays = { gridTemplateColumns: `2.75rem repeat(${columns}, minmax(0, 1fr))` };
  const months = [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
  const dayName = (one: string) => plainDay(one).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4] disabled:opacity-40";
  // About `hours` hours, less on a low screen.
  const windowAtMost = `min(${hours * HOUR}px, max(${5 * HOUR}px, calc(100dvh - 20rem)))`;

  return (
    <div className="mt-5" aria-hidden data-keep-days={days.join(",")} data-keep-columns={columns}>
      <p className="text-[#57534e]">{said.how}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{months}</p>
        <div className="flex items-center gap-2">
          {/* The two signs point the way the days run: on a page written from the right the browser itself draws "‹" as "›", like a bracket, so nothing is turned by hand (plans/171, part 6, rule 3). */}
          <button type="button" tabIndex={-1} className={arrow} disabled={days[0] <= today} onClick={() => setShown(dayToMoveTo(first, columns, -1))} data-keep-before>
            <span>‹</span>
          </button>
          <button type="button" tabIndex={-1} className={arrow} disabled={addDays(days[0], columns) > latest.day} onClick={() => setShown(dayToMoveTo(first, columns, 1))} data-keep-after>
            <span>›</span>
          </button>
        </div>
      </div>
      <div className="mt-3 text-xs select-none">
        {/* The day names stay where they are while the hours scroll under them. Both boxes keep the same room for a scroll bar (`BAR_ROOM`), so every name stands exactly over its day. */}
        <div className={`grid overflow-hidden ${BAR_ROOM}`} style={acrossDays}>
          <div />
          {days.map((one) => (
            <div key={one} className={`border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"} ${canPut(one) ? "" : "opacity-50"}`}>
              {dayName(one)}
            </div>
          ))}
        </div>
        <div ref={hoursWindow} className={`overflow-y-auto py-1 ${BAR_ROOM}`} style={{ maxHeight: windowAtMost }} data-keep-window>
          <div ref={grid} className="relative grid" style={acrossDays} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerDone} onPointerCancel={pointerDone} onClick={tapped} data-keep-grid>
            <div className="relative" style={{ height: HEIGHT }}>
              {Array.from({ length: 24 }, (_, index) => (
                <span key={index} className="absolute end-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * HOUR }}>
                  {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                </span>
              ))}
            </div>
            {days.map((one) => (
              <div key={one} className={`relative border-s border-[#e7e5e4] ${canPut(one) ? "cursor-crosshair" : "opacity-50"}`} style={{ height: HEIGHT, ...hourLines }} data-keep-column={one}>
                {shut
                  .filter((part) => part.day === one)
                  .map((part, index) => (
                    <div key={`shut${index}`} className="pointer-events-none absolute inset-x-0" style={{ ...place(part), ...stripes }} data-keep-shut={`${part.from}-${part.to}`} />
                  ))}
                {takenParts
                  .filter((part) => part.day === one)
                  .map((part, index) => (
                    <div key={`taken${index}`} className="pointer-events-none absolute inset-x-px rounded-md bg-[#a8a29e]" style={place(part)} data-keep-taken={`${part.from}-${part.to}`} />
                  ))}
                {/* Asked for and not answered yet: an outline, because it takes none of her time. */}
                {askedParts
                  .filter((part) => part.day === one)
                  .map((part, index) => (
                    <div key={`asked${index}`} className="pointer-events-none absolute inset-x-px rounded-md border-2 border-dashed border-[#c2410c] bg-[#ffedd5]/40" style={place(part)} data-keep-asked={`${part.from}-${part.to}`} />
                  ))}
                {/* Her break after the call: it may not touch anything grey either. */}
                {restParts
                  .filter((part) => part.day === one)
                  .map((part) => (
                    <div key={`rest${part.from}`} className="pointer-events-none absolute inset-x-px rounded-b-md border border-dashed border-[#9a3412] bg-[#ffedd5]/70" style={place(part)} data-keep-break={`${part.from}-${part.to}`} />
                  ))}
                {blockParts
                  .filter((part) => part.day === one)
                  .map((part) =>
                    begun && part.day === begun.day ? (
                      <div
                        key="block"
                        className={`absolute inset-x-px overflow-hidden rounded-md px-1 text-[11px] leading-[13px] font-semibold text-white ${hint ? "bg-[#b91c1c]" : "bg-[#c2410c]"} ${drag ? "cursor-grabbing opacity-80" : "cursor-grab"}`}
                        style={place(part)}
                        data-keep-block={`${part.from}-${part.to}`}
                      >
                        {clockTimeSaid(begun.minute, language, navigator.language)}
                      </div>
                    ) : (
                      // What runs past midnight, in the next day: drawn, not held. A press there puts the call there, as on any empty time.
                      <div key="past" className={`pointer-events-none absolute inset-x-px rounded-md ${hint ? "bg-[#b91c1c]" : "bg-[#c2410c]"} opacity-80`} style={place(part)} data-keep-past={`${part.from}-${part.to}`} />
                    ),
                  )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534e]">
        <Key look="bg-[#a8a29e]" words={said.keys.taken} />
        <Key look="bg-[#d6d3d1]" words={said.keys.shut} />
        {asked && <Key look="border border-dashed border-[#c2410c]" words={said.keys.asked} />}
        <Key look="bg-[#c2410c]" words={said.keys.block} />
      </p>
    </div>
  );
}

function Key({ look, words }: { look: string; words: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`inline-block size-3 rounded-sm ${look}`} />
      {words}
    </span>
  );
}
