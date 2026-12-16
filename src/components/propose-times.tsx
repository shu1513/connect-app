"use client";

import { type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { proposeTimesAction, proposeTimesNow } from "@/app/bookings/[id]/actions";
import { proposeForCallAction, proposeForCallNow } from "@/app/calls/[id]/move/actions";
import type { KeepWeek } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { addDays, CALENDAR, daysInView, dayToMoveTo, minuteOfDay, segmentsOf } from "@/lib/home/calendar";
import { clockField, clockWords, dayLong, HOURS_GRID, snapped, tappedBlock } from "@/lib/home/hours-draft";
import { dayOf } from "@/lib/home/rules";
import { weekStart } from "./week-start";

/** One extra time she marked: a stretch of one day, in minutes of that day on the clock of her calendar's time zone. */
export type Marked = { day: string; from: number; to: number };

const WIDE = "(min-width: 720px)";
const watchWidth = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const HOUR = CALENDAR.hourPixels;
const HEIGHT = 24 * HOUR;
const DAY = 24 * 3_600_000;
const hourLines = { backgroundImage: "linear-gradient(to bottom, #e7e5e4 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px` };
const stripes = { backgroundImage: "repeating-linear-gradient(135deg, rgba(87,83,78,0.22) 0 4px, rgba(231,229,228,0.5) 4px 9px)" };
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const place = (part: { from: number; to: number }) => ({ top: (part.from / 60) * HOUR, height: Math.max(((part.to - part.from) / 60) * HOUR - 1, 6) });

/** The stretches with one more put in: those of the same day that touch it become one with it. In order of time. */
export function withMarked(all: Marked[], one: Marked): Marked[] {
  let { from, to } = one;
  const rest = all.filter((other) => {
    if (other.day !== one.day || other.to < from || other.from > to) return true;
    from = Math.min(from, other.from);
    to = Math.max(to, other.to);
    return false;
  });
  return [...rest, { day: one.day, from, to }].sort((a, b) => (a.day === b.day ? a.from - b.from : a.day < b.day ? -1 : 1));
}

/** What the form sends for one stretch: its start and its end as she would type them ("2027-01-06T14:00"). An end at midnight is the next day's first minute. */
export function fieldsOf(one: Marked): { start: string; end: string } {
  return { start: `${one.day}T${clockField(one.from)}`, end: `${one.to >= 1440 ? addDays(one.day, 1) : one.day}T${clockField(one.to)}` };
}

/**
 * The form of "Propose another time" on one waiting request (plans/131-propose-all-free-times.md; the founder, 15
 * December 2026: "instead of picking one time, how about a calendar where the person enters all his available time
 * like how people select their available time now. for hosts, the host's existing time is automatically available
 * (unchangeable) and she can add additional time if she wants").
 *
 * A week of her calendar (three days on a narrow screen), in her calendar's time zone. Green is her open hours: they
 * are part of every proposal and cannot be changed here. Grey is what she is taken for. Orange is what she adds for
 * this person: with a mouse a drag over empty time marks a stretch, and a press marks an hour; a finger taps an hour
 * (a drag scrolls the page there). Each added time is also a line under the calendar with "Remove", which is how it
 * is taken out again, and how someone who cannot see the calendar hears what was added.
 *
 * Nothing is sent before she presses "Send to …": a proposal ends the person's request and cannot be undone. The
 * server decides (`proposeTimes`): what the calendar shows is a hint from what the page was sent.
 *
 * The same form proposes another time for a call that is already booked (part 2), for either of its two people:
 * `callId` names the call, and `words` carries the sentences that differ. For the customer the calendar runs on his
 * own clock, green is the host's open hours (a hint for where the two may meet), grey is what he is taken for, and
 * orange is when he is free.
 */
export function ProposeTimes({
  bookingId,
  callId,
  words,
  from,
  timeZone,
  today,
  minutes,
  personName,
  askedFor,
  week,
  open,
  latest,
}: {
  /** The waiting request this answers; unused when `callId` is given. */
  bookingId: string;
  /** A booked call that would move, in place of a request. */
  callId?: string;
  /** Sentences that differ from the host's form on a request. */
  words?: Partial<{ included: string; how: string; howTouch: string; keyOpen: string; keyExtra: string; noExtra: string; hint: string; typedWrong: string }>;
  /** The page the form is on, so the answer comes back to it. */
  from: string;
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  /** How long a call the person asked for. */
  minutes: number;
  personName: string;
  /** The moment this request asked for: the calendar opens on it. */
  askedFor: string;
  /** What she is taken for, and the earliest moment a time can start. */
  week: KeepWeek;
  /** Her open hours for the days ahead. */
  open: Array<{ startsAt: string; endsAt: string }>;
  /** As far ahead as she can be booked: nothing later can be added. */
  latest: string;
}) {
  const [marked, setMarked] = useState<Marked[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sending, startSend] = useTransition();
  const [shown, setShown] = useState<string | null>(null);
  /** A time being typed instead of marked: a day, and a start and an end on its clock. */
  const [typed, setTyped] = useState({ day: "", from: "", to: "" });
  /** A stretch being dragged out with the mouse: where the press was, and where the pointer is now. */
  const [drag, setDrag] = useState<{ pointer: number; day: string; top: number; pressed: number; now: number } | null>(null);
  const lastPointer = useRef("mouse");
  const grid = useRef<HTMLDivElement>(null);
  const hoursWindow = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  // The calendar is drawn once the form is first in sight: the forms of all requests are on the page folded shut.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const box = form.current;
    if (!box || opened) return;
    const sized = new ResizeObserver(() => {
      if (box.clientHeight > 0) setOpened(true);
    });
    sized.observe(box);
    return () => sized.disconnect();
  }, [opened]);

  const latestDay = useMemo(() => dayOf(new Date(latest), timeZone), [latest, timeZone]);
  const asked = useMemo(() => ({ day: dayOf(new Date(askedFor), timeZone), minute: minuteOfDay(new Date(askedFor), timeZone) }), [askedFor, timeZone]);
  // The first and the last moment an added time can hold, as a day and a minute of it on her calendar's clock.
  const earliestAt = useMemo(() => ({ day: dayOf(new Date(week.earliest), timeZone), minute: Math.ceil(minuteOfDay(new Date(week.earliest), timeZone) / HOURS_GRID.stepMinutes) * HOURS_GRID.stepMinutes }), [week.earliest, timeZone]);
  const latestMinute = useMemo(() => minuteOfDay(new Date(latest), timeZone), [latest, timeZone]);
  const canMark = (day: string) => day >= earliestAt.day && day <= latestDay;
  const drawn = wide !== null && opened;
  const opensAtHour = Math.max(0, Math.floor(asked.minute / 60) - 1);
  useLayoutEffect(() => {
    if (drawn && hoursWindow.current) hoursWindow.current.scrollTop = opensAtHour * HOUR;
  }, [drawn, opensAtHour]);

  const columns = wide ? 7 : 3;
  const wanted = shown ?? (asked.day > today && asked.day <= latestDay ? asked.day : today);
  const first = columns === 3 && wanted < today ? today : wanted;
  const days = drawn ? daysInView(first, columns, weekStart()) : [];

  /**
   * One more time goes onto the calendar, cut to what can really be chosen: not before the earliest start, not past
   * the last moment she can be booked. What is then too short for the call is not added, and she reads why: the
   * list under the calendar never shows a time the person would not get.
   */
  const put = (one: Marked): boolean => {
    const from = one.day === earliestAt.day ? Math.max(one.from, earliestAt.minute) : one.from;
    const to = one.day === latestDay ? Math.min(one.to, latestMinute) : one.to;
    if (!canMark(one.day) || !(to - from >= minutes)) {
      setAnswer(words?.typedWrong ?? PROPOSAL_WORDS.typedWrong(minutes));
      return false;
    }
    setAnswer(null);
    setMarked((all) => withMarked(all, { day: one.day, from, to }));
    return true;
  };
  const columnAt = (clientX: number): { day: string; top: number } | null => {
    const all = [...(grid.current?.querySelectorAll<HTMLElement>("[data-mark-column]") ?? [])];
    const under = all.find((one) => clientX >= one.getBoundingClientRect().left && clientX < one.getBoundingClientRect().right);
    return under ? { day: under.dataset.markColumn ?? "", top: under.getBoundingClientRect().top } : null;
  };
  const minuteAt = (clientY: number, top: number) => ((clientY - top) / HOUR) * 60;
  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    lastPointer.current = event.pointerType;
    if (drag || event.pointerType !== "mouse" || event.button !== 0) return;
    const at = columnAt(event.clientX);
    if (!at || !canMark(at.day)) return;
    const minute = minuteAt(event.clientY, at.top);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ pointer: event.pointerId, day: at.day, top: at.top, pressed: minute, now: minute });
  };
  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag && drag.pointer === event.pointerId) setDrag({ ...drag, now: minuteAt(event.clientY, drag.top) });
  };
  /** What the drag has marked so far: from the press to the pointer, on the grid's steps. A press without a drag is an hour. */
  const dragged = (one: NonNullable<typeof drag>): Marked => {
    const a = snapped(Math.min(one.pressed, one.now));
    const b = snapped(Math.max(one.pressed, one.now));
    if (b - a < HOURS_GRID.stepMinutes) {
      const hour = tappedBlock(one.pressed);
      return { day: one.day, from: hour.startMinute, to: Math.max(hour.endMinute, Math.min(1440, hour.startMinute + minutes)) };
    }
    return { day: one.day, from: a, to: b };
  };
  const pointerDone = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (event.type === "pointerup") put(dragged(drag));
    setDrag(null);
  };
  /** A finger (or a pen) taps: an hour goes where it tapped, or as long as the call if that is longer. A mouse has marked already. */
  const tapped = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (lastPointer.current === "mouse") return;
    const at = columnAt(event.clientX);
    if (!at || !canMark(at.day)) return;
    const hour = tappedBlock(minuteAt(event.clientY, at.top));
    put({ day: at.day, from: hour.startMinute, to: Math.max(hour.endMinute, Math.min(1440, hour.startMinute + minutes)) });
  };

  /** The typed time goes onto the calendar like a marked one. An end of 00:00 is the day's end. */
  const addTyped = () => {
    const minuteOf = (clock: string) => (/^\d\d:\d\d$/.test(clock) ? Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)) : NaN);
    // As typed, to the minute: an end of 11:40 offers no call that runs to 11:45. (A call begins on a quarter of an hour; the server sees to that.)
    const from = minuteOf(typed.from);
    const to = minuteOf(typed.to) === 0 ? 1440 : minuteOf(typed.to);
    if (!put({ day: typed.day, from, to })) return;
    // The calendar goes to it: its day, and its hour in the window.
    setShown(typed.day);
    if (hoursWindow.current) hoursWindow.current.scrollTop = Math.max(0, Math.floor(from / 60) - 1) * HOUR;
    setTyped({ day: typed.day, from: "", to: "" });
  };

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    startSend(async () => {
      try {
        // Sent: the server sends the browser to the page with the sentence, and nothing comes back here.
        const stretches = marked.map(fieldsOf);
        setAnswer((callId ? await proposeForCallNow({ id: callId, zone: timeZone, otherName: personName, stretches }) : await proposeTimesNow({ id: bookingId, from, zone: timeZone, stretches })).refused);
      } catch (error) {
        unstable_rethrow(error);
        setAnswer(WAITING_WORDS.proposeNotSent);
      }
    });
  };

  const taken = week.taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));
  const openHours = open.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));
  const takenParts = segmentsOf(taken, days, timeZone);
  const openParts = segmentsOf(openHours, days, timeZone);
  // Too soon: everything up to the earliest start. Too far: everything after the last day she can be booked.
  const shut = segmentsOf(
    [
      { startsAt: new Date(Date.parse(week.earliest) - 10 * DAY), endsAt: new Date(week.earliest) },
      { startsAt: new Date(latest), endsAt: new Date(Date.parse(latest) + 10 * DAY) },
    ],
    days,
    timeZone,
  );
  const fresh = drag ? dragged(drag) : null;
  const acrossDays = { gridTemplateColumns: `2.75rem repeat(${columns}, minmax(0, 1fr))` };
  const months = days.length ? [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ") : "";
  const dayName = (one: string) => plainDay(one).toLocaleDateString(undefined, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4] disabled:opacity-40";
  const windowAtMost = `min(${6 * HOUR}px, max(${5 * HOUR}px, calc(100dvh - 20rem)))`;

  return (
    <form ref={form} action={callId ? proposeForCallAction : proposeTimesAction} onSubmit={send} data-propose-times>
      <input type="hidden" name="id" value={callId ?? bookingId} />
      <input type="hidden" name="other" value={personName} />
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="zone" value={timeZone} />
      <p className="mt-5 text-[#57534e]" data-mark-zone={timeZone}>
        {words?.included ?? PROPOSAL_WORDS.included(timeZone.replace(/_/g, " "))}
      </p>
      {drawn && (
        <div className="mt-2" aria-hidden data-mark-days={days.join(",")} data-mark-columns={columns}>
          <p className="text-[#57534e]">{wide ? (words?.how ?? PROPOSAL_WORDS.how) : (words?.howTouch ?? PROPOSAL_WORDS.howTouch)}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{months}</p>
            <div className="flex items-center gap-2">
              <button type="button" tabIndex={-1} className={arrow} disabled={days[0] <= today} onClick={() => setShown(dayToMoveTo(first, columns, -1))} data-mark-before>
                ‹
              </button>
              <button type="button" tabIndex={-1} className={arrow} disabled={addDays(days[0], columns) > latestDay} onClick={() => setShown(dayToMoveTo(first, columns, 1))} data-mark-after>
                ›
              </button>
            </div>
          </div>
          <div className="mt-3 text-xs select-none">
            <div className="grid overflow-hidden pr-1 [scrollbar-gutter:stable]" style={acrossDays}>
              <div />
              {days.map((one) => (
                <div key={one} className={`border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"} ${canMark(one) ? "" : "opacity-50"}`}>
                  {dayName(one)}
                </div>
              ))}
            </div>
            <div ref={hoursWindow} className="overflow-y-auto py-1 pr-1 [scrollbar-gutter:stable]" style={{ maxHeight: windowAtMost }} data-mark-window>
              <div ref={grid} className="relative grid" style={acrossDays} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerDone} onPointerCancel={pointerDone} onClick={tapped} data-mark-grid>
                <div className="relative" style={{ height: HEIGHT }}>
                  {Array.from({ length: 24 }, (_, index) => (
                    <span key={index} className="absolute right-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * HOUR }}>
                      {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, index)).toLocaleTimeString(undefined, { hour: "numeric", timeZone: "UTC" })}
                    </span>
                  ))}
                </div>
                {days.map((one) => (
                  <div key={one} className={`relative border-l border-[#e7e5e4] ${canMark(one) ? "cursor-crosshair" : "opacity-50"}`} style={{ height: HEIGHT, ...hourLines }} data-mark-column={one}>
                    {/* Her open hours: part of every proposal, and not to be changed here. */}
                    {openParts
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`open${index}`} className="pointer-events-none absolute right-px left-px rounded-md bg-[#bbf7d0]" style={place(part)} data-mark-open={`${part.from}-${part.to}`} />
                      ))}
                    {shut
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`shut${index}`} className="pointer-events-none absolute inset-x-0" style={{ ...place(part), ...stripes }} data-mark-shut={`${part.from}-${part.to}`} />
                      ))}
                    {takenParts
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`taken${index}`} className="pointer-events-none absolute right-px left-px rounded-md bg-[#a8a29e]" style={place(part)} data-mark-taken={`${part.from}-${part.to}`} />
                      ))}
                    {marked
                      .filter((part) => part.day === one)
                      .map((part) => (
                        <div key={`extra${part.from}`} className="pointer-events-none absolute right-px left-px overflow-hidden rounded-md bg-[#c2410c]/85 px-1 text-[11px] leading-[13px] font-semibold text-white" style={place(part)} data-mark-extra={`${part.from}-${part.to}`}>
                          {clockWords(part.from)}
                        </div>
                      ))}
                    {fresh && fresh.day === one && <div className="pointer-events-none absolute right-px left-px rounded-md border border-dashed border-[#9a3412] bg-[#ffedd5]/80" style={place(fresh)} data-mark-fresh={`${fresh.from}-${fresh.to}`} />}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534e]">
            <Key look="bg-[#bbf7d0]" words={words?.keyOpen ?? PROPOSAL_WORDS.keyOpen} />
            <Key look="bg-[#c2410c]" words={words?.keyExtra ?? PROPOSAL_WORDS.keyExtra} />
            <Key look="bg-[#a8a29e]" words={KEPT_WORDS.keyTaken} />
            <Key look="bg-[#d6d3d1]" words={KEPT_WORDS.keyShut} />
          </p>
        </div>
      )}
      {/* The added times in words, each with the button that takes it out again. */}
      <ul className="mt-3 space-y-1" role="status" data-mark-list>
        {marked.length === 0 ? (
          <li className="text-[#57534e]">{words?.noExtra ?? PROPOSAL_WORDS.noExtra}</li>
        ) : (
          marked.map((one) => (
            <li key={`${one.day}:${one.from}`} className="flex flex-wrap items-center gap-x-3" data-mark-line={`${one.day}:${one.from}-${one.to}`}>
              <span>{PROPOSAL_WORDS.extraLine(dayLong(one.day), clockWords(one.from), clockWords(one.to))}</span>
              <button type="button" className="inline-flex min-h-11 items-center underline underline-offset-2" onClick={() => setMarked((all) => all.filter((other) => other !== one))}>
                {PROPOSAL_WORDS.remove}
              </button>
            </li>
          ))
        )}
      </ul>
      {/* The same by typing: for a keyboard, a screen reader, and an exact time. Enter adds the time; it never sends the proposal. */}
      <fieldset
        className="mt-2 flex flex-wrap items-end gap-2"
        data-mark-typed
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
          event.preventDefault();
          addTyped();
        }}
      >
        <legend className="mb-1 text-[#57534e]">{PROPOSAL_WORDS.typedLegend}</legend>
        <label className="flex flex-col text-xs text-[#57534e]">
          {PROPOSAL_WORDS.typedDay}
          <input type="date" min={today} max={latestDay} value={typed.day} onChange={(event) => setTyped({ ...typed, day: event.target.value })} className="min-h-11 rounded-md border border-[#d6d3d1] bg-white px-2 text-sm text-[#1c1917]" />
        </label>
        <label className="flex flex-col text-xs text-[#57534e]">
          {PROPOSAL_WORDS.typedFrom}
          <input type="time" step={HOURS_GRID.stepMinutes * 60} value={typed.from} onChange={(event) => setTyped({ ...typed, from: event.target.value })} className="min-h-11 rounded-md border border-[#d6d3d1] bg-white px-2 text-sm text-[#1c1917]" />
        </label>
        <label className="flex flex-col text-xs text-[#57534e]">
          {PROPOSAL_WORDS.typedTo}
          <input type="time" step={HOURS_GRID.stepMinutes * 60} value={typed.to} onChange={(event) => setTyped({ ...typed, to: event.target.value })} className="min-h-11 rounded-md border border-[#d6d3d1] bg-white px-2 text-sm text-[#1c1917]" />
        </label>
        <button type="button" className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" onClick={addTyped} data-mark-typed-add>
          {PROPOSAL_WORDS.typedAdd}
        </button>
      </fieldset>
      <div className="mt-3">
        <button type="submit" disabled={sending} className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" data-propose-send>
          {PROPOSAL_WORDS.send(personName)}
        </button>
      </div>
      {answer && (
        <p role="alert" className="mt-3 max-w-xl rounded border border-red-600 p-3" data-propose-refused>
          {answer}
        </p>
      )}
      <p className="mt-2 opacity-70">{words?.hint ?? PROPOSAL_WORDS.hint}</p>
    </form>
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
