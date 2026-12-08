"use client";

import { type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { type KeepAnswer, keepCardAction, keepTimeAction, keepTimeNow } from "@/app/host/calendar/actions";
import type { KeepCard, KeepWeek } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { addDays, CALENDAR, daysInView, dayToMoveTo, minuteOfDay, segmentsOf } from "@/lib/home/calendar";
import { clockWords, dayLong, HOURS_GRID } from "@/lib/home/hours-draft";
import { fieldOfStart, isBefore, type KeepStart, startAt, startOfField, partsOf, startPressed, touchesTaken } from "@/lib/home/keep-draft";
import { dayOf } from "@/lib/home/rules";
import { AboutCustomer } from "./about-customer";
import { HostPhoto } from "./host-photo";
import { Rating } from "./rating";
import { weekStart } from "./week-start";

/** Wide enough for seven days side by side. Narrower, three. (As the calendar of her hours, above on the same page.) */
const WIDE = "(min-width: 720px)";
const watchWidth = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const HOUR = CALENDAR.hourPixels;
const HEIGHT = 24 * HOUR;
/** How tall the window of hours may be: about nine hours, less on a low screen. */
const WINDOW_AT_MOST = `min(${9 * HOUR}px, max(${5 * HOUR}px, calc(100dvh - 20rem)))`;
const hourLines = { backgroundImage: "linear-gradient(to bottom, #e7e5e4 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px` };
const stripes = { backgroundImage: "repeating-linear-gradient(135deg, rgba(87,83,78,0.22) 0 4px, rgba(231,229,228,0.5) 4px 9px)" };
const DAY = 24 * 3_600_000;
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const field = "mt-1 rounded border border-neutral-400 bg-transparent px-3 py-2";
const place = (part: { from: number; to: number }) => ({ top: (part.from / 60) * HOUR, height: Math.max(((part.to - part.from) / 60) * HOUR - 1, 6) });

/**
 * The fields of "A time for one person" (plans/97-keep-a-time-on-a-calendar.md; the founder, 7 December 2026: "maybe
 * the host gets to see this user's profile? also the slot itself can it be a calendar drag and drop thing?").
 *
 * The form sends what it always sent: a person, a start ("2026-12-10T15:00", read in her calendar's time zone) and
 * a length, to the step that holds them to every rule of plans/56 (`keepTime`). With the page's script it is sent
 * without loading the page anew: the server's answer stands beside the button, and after a refusal what she chose is
 * still there to change; after a time is kept the fields are empty again. Without the script the form is sent as a
 * plain form, as before. This piece helps her choose:
 *
 * - Under the list of people stands a card of the person chosen: what a host may see about a customer beside a
 *   request, fetched for that one person when she chooses them.
 * - A week of her calendar (three days on a narrow screen), in her calendar's time zone. Grey is what she is taken
 *   for (the break after each call included); striped is too soon or too far ahead. A press puts the block of the
 *   call there; with a mouse the block is dragged to any other time or day in view; under a finger a drag scrolls
 *   the page, so a finger taps. The block and the typed field always hold the same time.
 *
 * What it shows about "taken" and "too soon" is a hint from what the page was sent, on the clock: the server
 * decides when she presses "Keep this time". The calendar is drawn for the eye and is hidden from a screen reader;
 * the typed field and the line under the calendar say the same. Before the page's script runs there is no calendar
 * and no card, only the fields.
 */
export function KeepTime({
  owner,
  people,
  timeZone,
  today,
  startLabel,
  lengths,
  firstLength,
  week,
}: {
  /** Whose page this is. It goes with the question for a card: a tab left open while someone else signed in in this browser is shown no card. */
  owner: string;
  /** Who she can keep a time for: the value that is sent, and the words of the list (the name, and the day of the last call). */
  people: Array<{ id: string; words: string }>;
  /** Her calendar's time zone, and today's date in it. */
  timeZone: string;
  today: string;
  startLabel: string;
  lengths: Array<{ minutes: number; words: string }>;
  firstLength: number | null;
  week: KeepWeek;
}) {
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  const [picked, setPerson] = useState("");
  // Someone who is no longer on the list (a block, a pause or a closed account, seen when the page was drawn again) is no longer chosen, and their card goes with them.
  const person = people.some((one) => one.id === picked) ? picked : "";
  const [card, setCard] = useState<{ of: string; card: KeepCard | null } | null>(null);
  const [, startLook] = useTransition();
  const [start, setStart] = useState("");
  const [length, setLength] = useState(firstLength ?? lengths[0]?.minutes ?? 0);
  const [shown, setShown] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ pointer: number; grab: number } | null>(null);
  /** What the server answered to "Keep this time", until she changes something. */
  const [said, setSaid] = useState<KeepAnswer | null>(null);
  const [sending, startSend] = useTransition();
  const grid = useRef<HTMLDivElement>(null);
  const hoursWindow = useRef<HTMLDivElement>(null);
  // A mouse drags; a finger taps.
  const lastPointer = useRef("mouse");

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    startSend(async () => {
      let answer: KeepAnswer;
      try {
        answer = await keepTimeNow(owner, { person, start, length });
      } catch (error) {
        // A host paused meanwhile is sent to the page that says so: that is the router's to carry out, not a failure to say here.
        unstable_rethrow(error);
        answer = { refused: KEPT_WORDS.notSent };
      }
      setSaid(answer);
      // Kept: the fields start empty again. Refused: what she chose stays.
      if ("kept" in answer) {
        setPerson("");
        setCard(null);
        setStart("");
      }
    });
  };
  const choose = (id: string) => {
    setSaid(null);
    setPerson(id);
    setCard(null);
    if (!id) return;
    startLook(async () => {
      let got: KeepCard | null = null;
      try {
        got = await keepCardAction(owner, id);
      } catch {
        // Shown as "nothing to show": the list and the form work without the card.
      }
      setCard({ of: id, card: got });
    });
  };

  // ---- The clock of her calendar: the earliest and the latest start, and what she is taken for.
  const earliest = useMemo<KeepStart>(() => ({ day: dayOf(new Date(week.earliest), timeZone), minute: minuteOfDay(new Date(week.earliest), timeZone) }), [week.earliest, timeZone]);
  const latest = useMemo<KeepStart>(() => ({ day: dayOf(new Date(week.latest), timeZone), minute: minuteOfDay(new Date(week.latest), timeZone) }), [week.latest, timeZone]);
  const taken = useMemo(() => week.taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })), [week.taken]);
  const begun = startOfField(start);
  const minutes = length > 0 ? length : HOURS_GRID.stepMinutes;

  const drawn = wide !== null;
  // Where the window of hours opens: at 8 in the morning.
  useLayoutEffect(() => {
    if (drawn && hoursWindow.current) hoursWindow.current.scrollTop = HOURS_GRID.opensAtHour * HOUR;
  }, [drawn]);

  const columns = wide ? 7 : 3;
  // The days first shown hold the earliest start: the days before it are all "too soon". Three days never begin before today.
  const wanted = shown ?? (earliest.day > today ? earliest.day : today);
  const first = columns === 3 && wanted < today ? today : wanted;
  const days = drawn ? daysInView(first, columns, weekStart()) : [];
  const canPut = (day: string) => day >= today && day <= latest.day;

  /** What the block touches, by the clock: asked for its own day and the next, whatever days are in view. */
  const hint = (() => {
    if (!begun) return null;
    if (week.lead && isBefore(begun, earliest)) return KEPT_WORDS.tooSoon(week.lead.hours, week.lead.paid);
    if (isBefore(latest, begun)) return KEPT_WORDS.tooFar;
    const near = segmentsOf(taken, [begun.day, addDays(begun.day, 1)], timeZone);
    return touchesTaken(begun, minutes + week.breakMinutes, near) ? KEPT_WORDS.taken : null;
  })();

  // ---- Putting and dragging the block. Everything is found from where the pointer is: the day by the column under it, the minute by how far down that column.
  /** The day's column under the pointer. `near`: for a drag that has left the days, the nearest one; a press or a tap must land on a day itself (not on the hours beside them). */
  const columnAt = (clientX: number, near = false): { day: string; top: number } | null => {
    const all = [...(grid.current?.querySelectorAll<HTMLElement>("[data-keep-column]") ?? [])];
    if (all.length === 0) return null;
    const inside = all.find((one) => clientX >= one.getBoundingClientRect().left && clientX < one.getBoundingClientRect().right);
    const under = inside ?? (near ? (clientX < all[0].getBoundingClientRect().left ? all[0] : all[all.length - 1]) : null);
    return under ? { day: under.dataset.keepColumn ?? "", top: under.getBoundingClientRect().top } : null;
  };
  const minuteAt = (clientY: number, top: number) => ((clientY - top) / HOUR) * 60;
  const put = (next: KeepStart) => {
    setSaid(null);
    setStart(fieldOfStart(next));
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

  const takenParts = segmentsOf(taken, days, timeZone);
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
  const months = drawn ? [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ") : "";
  const dayName = (one: string) => plainDay(one).toLocaleDateString(undefined, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4] disabled:opacity-40";
  const about = card && card.of === person ? card : null;

  return (
    <form action={keepTimeAction} onSubmit={send} className="mt-4 text-sm" data-keep-time>
      <label className="block max-w-full">
        {KEPT_WORDS.person}
        {/* Never wider than the screen: a long name with its date would push the list past the edge of a phone. */}
        <select name="person" required value={person} className={`${field} block max-w-full`} onChange={(event) => choose(event.target.value)}>
          <option value="">{KEPT_WORDS.choose}</option>
          {people.map((one) => (
            // The date of the last call stands beside the name, so two people with one name can be told apart (plans/75-easier-to-use.md, choice U). Who is chosen is the value, never the words.
            <option key={one.id} value={one.id}>
              {one.words}
            </option>
          ))}
        </select>
      </label>

      {about &&
        (about.card ? (
          <div className="mt-3 max-w-xl rounded border border-neutral-400 p-3" data-keep-card={person}>
            <div className="flex items-center gap-3">
              <HostPhoto photoId={about.card.photoId} name={about.card.name} small />
              <div className="min-w-0">
                <p className="font-semibold break-words">{about.card.name}</p>
                <p className="opacity-80">{about.card.line}</p>
                <p>
                  <Rating shown={about.card.rating} newText={WAITING_WORDS.newCustomer} />
                  {about.card.idConfirmed && <span className="text-green-700"> · {WAITING_WORDS.idConfirmed}</span>}
                </p>
              </div>
            </div>
            {about.card.note !== null && <AboutCustomer key={person} name={about.card.name} text={about.card.note} folded />}
          </div>
        ) : (
          <p className="mt-3 opacity-80" data-keep-card="">
            {KEPT_WORDS.noCard}
          </p>
        ))}

      {drawn && (
        <div className="mt-5" aria-hidden data-keep-days={days.join(",")} data-keep-columns={columns}>
          <p className="text-[#57534e]">{KEPT_WORDS.gridHow}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{months}</p>
            <div className="flex items-center gap-2">
              <button type="button" tabIndex={-1} className={arrow} disabled={days[0] <= today} onClick={() => setShown(dayToMoveTo(first, columns, -1))} data-keep-before>
                ‹
              </button>
              <button type="button" tabIndex={-1} className={arrow} disabled={addDays(days[0], columns) > latest.day} onClick={() => setShown(dayToMoveTo(first, columns, 1))} data-keep-after>
                ›
              </button>
            </div>
          </div>
          <div className="mt-3 text-xs select-none">
            {/* The day names stay where they are while the hours scroll under them. Both boxes keep the same room for a scroll bar, so every name stands exactly over its day. */}
            <div className="grid overflow-hidden pr-1 [scrollbar-gutter:stable]" style={acrossDays}>
              <div />
              {days.map((one) => (
                <div key={one} className={`border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"} ${canPut(one) ? "" : "opacity-50"}`}>
                  {dayName(one)}
                </div>
              ))}
            </div>
            <div ref={hoursWindow} className="overflow-y-auto py-1 pr-1 [scrollbar-gutter:stable]" style={{ maxHeight: WINDOW_AT_MOST }} data-keep-window>
              <div ref={grid} className="relative grid" style={acrossDays} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerDone} onPointerCancel={pointerDone} onClick={tapped} data-keep-grid>
                <div className="relative" style={{ height: HEIGHT }}>
                  {Array.from({ length: 24 }, (_, index) => (
                    <span key={index} className="absolute right-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * HOUR }}>
                      {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, index)).toLocaleTimeString(undefined, { hour: "numeric", timeZone: "UTC" })}
                    </span>
                  ))}
                </div>
                {days.map((one) => (
                  <div key={one} className={`relative border-l border-[#e7e5e4] ${canPut(one) ? "cursor-crosshair" : "opacity-50"}`} style={{ height: HEIGHT, ...hourLines }} data-keep-column={one}>
                    {shut
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`shut${index}`} className="pointer-events-none absolute inset-x-0" style={{ ...place(part), ...stripes }} data-keep-shut={`${part.from}-${part.to}`} />
                      ))}
                    {takenParts
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`taken${index}`} className="pointer-events-none absolute right-px left-px rounded-md bg-[#a8a29e]" style={place(part)} data-keep-taken={`${part.from}-${part.to}`} />
                      ))}
                    {/* Her break after the call: it may not touch anything grey either. */}
                    {restParts
                      .filter((part) => part.day === one)
                      .map((part) => (
                        <div key={`rest${part.from}`} className="pointer-events-none absolute right-px left-px rounded-b-md border border-dashed border-[#9a3412] bg-[#ffedd5]/70" style={place(part)} data-keep-break={`${part.from}-${part.to}`} />
                      ))}
                    {blockParts
                      .filter((part) => part.day === one)
                      .map((part) =>
                        begun && part.day === begun.day ? (
                          <div
                            key="block"
                            className={`absolute right-px left-px overflow-hidden rounded-md px-1 text-[11px] leading-[13px] font-semibold text-white ${hint ? "bg-[#b91c1c]" : "bg-[#c2410c]"} ${drag ? "cursor-grabbing opacity-80" : "cursor-grab"}`}
                            style={place(part)}
                            data-keep-block={`${part.from}-${part.to}`}
                          >
                            {clockWords(begun.minute)}
                          </div>
                        ) : (
                          // What runs past midnight, in the next day: drawn, not held. A press there puts the call there, as on any empty time.
                          <div key="past" className={`pointer-events-none absolute right-px left-px rounded-md ${hint ? "bg-[#b91c1c]" : "bg-[#c2410c]"} opacity-80`} style={place(part)} data-keep-past={`${part.from}-${part.to}`} />
                        ),
                      )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534e]">
            <Key look="bg-[#a8a29e]" words={KEPT_WORDS.keyTaken} />
            <Key look="bg-[#d6d3d1]" words={KEPT_WORDS.keyShut} />
            <Key look="bg-[#c2410c]" words={KEPT_WORDS.keyBlock} />
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label>
          {startLabel}
          <input
            name="start"
            type="datetime-local"
            required
            value={start}
            className={`${field} block`}
            onChange={(event) => {
              setSaid(null);
              setStart(event.target.value);
              // A time typed for another week brings that week into view.
              const typed = startOfField(event.target.value);
              if (typed && typed.day >= today && typed.day <= latest.day) setShown(typed.day);
            }}
          />
        </label>
        <label>
          {KEPT_WORDS.length}
          <select name="length" value={length} className={`${field} block`} onChange={(event) => (setSaid(null), setLength(Number(event.target.value)))}>
            {lengths.map((one) => (
              <option key={one.minutes} value={one.minutes}>
                {one.words}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={sending} className="rounded border border-neutral-500 px-3 py-1.5 text-sm">
          {KEPT_WORDS.keep}
        </button>
      </div>
      {/* The server's answer, where she is looking: by the button. */}
      {said && (
        <p role={"refused" in said ? "alert" : "status"} className={`mt-3 max-w-xl rounded border p-3 ${"refused" in said ? "border-red-600" : "border-neutral-400"}`} data-keep-answer={"refused" in said ? "refused" : "kept"}>
          {"refused" in said ? said.refused : said.kept}
        </p>
      )}
      {/* What is chosen, in words, and what stands in its way: said aloud too, since the calendar is for the eye. */}
      <p className={`mt-2 ${hint ? "font-semibold text-[#b91c1c]" : "text-[#57534e]"}`} role="status" data-keep-said={hint ? "hint" : begun ? "chosen" : ""}>
        {begun ? `${KEPT_WORDS.chosen(dayLong(begun.day), clockWords(begun.minute), lengths.find((one) => one.minutes === length)?.words ?? "")}${hint ? ` ${hint}` : ""}` : ""}
      </p>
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
