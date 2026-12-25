"use client";

import { type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { proposeTimesAction, proposeTimesNow } from "@/app/bookings/[id]/actions";
import { proposeForCallAction, proposeForCallNow } from "@/app/calls/[id]/move/actions";
import type { KeepWeek } from "@/lib/booking/kept-times";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { LIMITS } from "@/lib/booking/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { HOST_REQUESTS_WORDS } from "@/lib/home/host-requests-words";
import { say } from "@/lib/home/say";
import { addDays, CALENDAR, daysInView, dayToMoveTo, minuteOfDay, segmentsOf } from "@/lib/home/calendar";
import { HOURS_GRID, snapped } from "@/lib/home/hours-draft";
import { ENGLISH } from "@/lib/home/languages";
import { canMarkDay, cutToLimits, fieldsOf, type Marked, markedLineSaid, markLimits, PROPOSE_FORM_WORDS, type ProposeFormWords, tappedMark, withMarked } from "@/lib/home/propose-draft";
import { dayOf } from "@/lib/home/rules";
import { clockSaid, TIME_WORDS, type TimeWords } from "@/lib/home/time-words";
import { ZONE_WORDS, zoneName } from "@/lib/home/zone-list";
import { BAR_ROOM } from "./bar-room";
import { columnUnder } from "./from-start";
import { useDateLocale, usePageLanguage } from "./page-language";
import { weekStart } from "./week-start";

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
 *
 * Its sentences come in through `words`, in the reader's language (plans/171, part 3, piece 3p): the page for a
 * booked call hands in all of them. Her list of requests is moved by its own piece (3o) and still hands in none or
 * one: what is left out is said in English, as before. The days and hours the form writes itself follow the page's
 * language, and where the line of a marked time is still English, so are its day and its hours.
 */
export function ProposeTimes({
  bookingId,
  callId,
  invite,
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
  /** `bookingId` is a request that has ended, and its person is invited (plans/155, part 2). */
  invite?: boolean;
  /**
   * The form's sentences, filled in. `zone`: the plain name of the calendar's time zone. `extraLine`: the line of
   * one marked time, with its blanks. `midnight`: what the end of a day is called. `notSent`: what is said when
   * nobody can tell whether the press arrived. `noteBox` and `noteField`: the field for her own words with the
   * times, and its name for a screen reader. What is left out is English.
   */
  words?: Partial<{ included: string; zone: string; keyOpen: string; keyExtra: string; noExtra: string; noExtraTouch: string; hint: string; typedWrong: string; remove: string; send: string; extraLine: ProposeFormWords["extraLine"]; midnight: TimeWords["midnight"]; notSent: string; noteBox: string; noteField: string }>;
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
  // Every page that draws the form hands in its words (her list of requests since piece 3o). A caller that hands in
  // none gets English, and its marked times are then written the English way too.
  const pageLanguage = usePageLanguage();
  const language = words?.extraLine === undefined ? ENGLISH : pageLanguage;
  const locale = useDateLocale();
  const [marked, setMarked] = useState<Marked[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  /** Her own words with the times (plans/155, rule 23): optional, and not for a booked call that would move. */
  const [note, setNote] = useState("");
  const [sending, startSend] = useTransition();
  const [shown, setShown] = useState<string | null>(null);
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

  // The first and the last moment an added time can hold, as a day and a minute of it on her calendar's clock.
  const limits = useMemo(() => markLimits(week.earliest, latest, timeZone, minutes), [week.earliest, latest, timeZone, minutes]);
  const latestDay = limits.latestDay;
  const asked = useMemo(() => ({ day: dayOf(new Date(askedFor), timeZone), minute: minuteOfDay(new Date(askedFor), timeZone) }), [askedFor, timeZone]);
  const canMark = (day: string) => canMarkDay(day, limits);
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
    const cut = cutToLimits(one, limits);
    if (!cut) {
      setAnswer(words?.typedWrong ?? PROPOSAL_WORDS.typedWrong(minutes));
      return false;
    }
    setAnswer(null);
    setMarked((all) => withMarked(all, cut));
    return true;
  };
  const columnAt = (clientX: number): { day: string; top: number } | null => {
    const all = [...(grid.current?.querySelectorAll<HTMLElement>("[data-mark-column]") ?? [])];
    // Each day by its own edges on the screen: on a page written from the right the first day is the rightmost (plans/171, part 6, rule 4).
    const boxes = all.map((one) => one.getBoundingClientRect());
    const at = columnUnder(boxes, clientX);
    return at === -1 ? null : { day: all[at].dataset.markColumn ?? "", top: boxes[at].top };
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
    if (b - a < HOURS_GRID.stepMinutes) return tappedMark(one.day, one.pressed, minutes);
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
    put(tappedMark(at.day, minuteAt(event.clientY, at.top), minutes));
  };

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    startSend(async () => {
      try {
        // Sent: the server sends the browser to the page with the sentence, and nothing comes back here.
        const stretches = marked.map(fieldsOf);
        setAnswer((callId ? await proposeForCallNow({ id: callId, zone: timeZone, otherName: personName, stretches }) : await proposeTimesNow({ id: bookingId, from, zone: timeZone, stretches, invite, note })).refused);
      } catch (error) {
        unstable_rethrow(error);
        setAnswer(words?.notSent ?? say(HOST_REQUESTS_WORDS.proposeNotSent, { app: APP_NAME }, ENGLISH));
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
  const months = days.length ? [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ") : "";
  const dayName = (one: string) => plainDay(one).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
  // An hour and a day in words, the way the reader's language writes them. (Only what is drawn after a press: the
  // server, which does not know the browser's own way, never writes these.)
  const own = typeof navigator === "undefined" ? null : navigator.language;
  const line = { extraLine: words?.extraLine ?? PROPOSE_FORM_WORDS.extraLine };
  const time = { midnight: words?.midnight ?? TIME_WORDS.midnight };
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4] disabled:opacity-40";
  const windowAtMost = `min(${6 * HOUR}px, max(${5 * HOUR}px, calc(100dvh - 20rem)))`;

  return (
    <form ref={form} action={callId ? proposeForCallAction : proposeTimesAction} onSubmit={send} data-propose-times>
      <input type="hidden" name="id" value={callId ?? bookingId} />
      <input type="hidden" name="other" value={personName} />
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="zone" value={timeZone} />
      {invite && <input type="hidden" name="invite" value="1" />}
      {/* Read to someone who cannot see the calendar, and shown where it is not drawn (no script). With the calendar
          on show, the time zone beside the month and the key say it (the founder, 21 December 2026). */}
      <p className={drawn ? "sr-only" : "mt-5 text-[#57534e]"} data-mark-zone={timeZone}>
        {words?.included ?? PROPOSAL_WORDS.included(timeZone.replace(/_/g, " "))}
      </p>
      {drawn && (
        <div className="mt-2" aria-hidden data-mark-days={days.join(",")} data-mark-columns={columns}>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p>
              <span className="font-semibold">{months}</span>
              {/* The clock the calendar runs on, by its plain name ("Pacific Time (Los Angeles)"). */}
              <span className="block text-sm text-[#57534e]" data-mark-zone-name>
                {words?.zone ?? zoneName(ZONE_WORDS, timeZone, timeZone)}
              </span>
            </p>
            <div className="flex items-center gap-2">
              {/* The two signs point the way the days run: on a page written from the right the browser itself draws "‹" as "›", like a bracket, so nothing is turned by hand (plans/171, part 6, rule 3). */}
              <button type="button" tabIndex={-1} className={arrow} disabled={days[0] <= today} onClick={() => setShown(dayToMoveTo(first, columns, -1))} data-mark-before>
                <span>‹</span>
              </button>
              <button type="button" tabIndex={-1} className={arrow} disabled={addDays(days[0], columns) > latestDay} onClick={() => setShown(dayToMoveTo(first, columns, 1))} data-mark-after>
                <span>›</span>
              </button>
            </div>
          </div>
          {/* The key, over the calendar: its orange line also says how a time is added. */}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#57534e]" data-mark-key>
            <Key look="bg-[#bbf7d0]" words={words?.keyOpen ?? PROPOSAL_WORDS.keyOpen} />
            <Key look="bg-[#c2410c]" words={words?.keyExtra ?? PROPOSAL_WORDS.keyExtra(personName)} />
            {/* Only what can be acted on is named. Grey (busy) and faint (too soon, too far ahead) need no words (the founder, 15 December 2026). */}
          </p>
          <div className="mt-3 text-xs select-none">
            <div className={`grid overflow-hidden ${BAR_ROOM}`} style={acrossDays}>
              <div />
              {days.map((one) => (
                <div key={one} className={`border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"} ${canMark(one) ? "" : "opacity-50"}`}>
                  {dayName(one)}
                </div>
              ))}
            </div>
            <div ref={hoursWindow} className={`overflow-y-auto py-1 ${BAR_ROOM}`} style={{ maxHeight: windowAtMost }} data-mark-window>
              <div ref={grid} className="relative grid" style={acrossDays} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerDone} onPointerCancel={pointerDone} onClick={tapped} data-mark-grid>
                <div className="relative" style={{ height: HEIGHT }}>
                  {Array.from({ length: 24 }, (_, index) => (
                    <span key={index} className="absolute end-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * HOUR }}>
                      {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                    </span>
                  ))}
                </div>
                {days.map((one) => (
                  <div key={one} className={`relative border-s border-[#e7e5e4] ${canMark(one) ? "cursor-crosshair" : "opacity-50"}`} style={{ height: HEIGHT, ...hourLines }} data-mark-column={one}>
                    {/* Her open hours: part of every proposal, and not to be changed here. */}
                    {openParts
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`open${index}`} className="pointer-events-none absolute inset-x-px rounded-md bg-[#bbf7d0]" style={place(part)} data-mark-open={`${part.from}-${part.to}`} />
                      ))}
                    {shut
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`shut${index}`} className="pointer-events-none absolute inset-x-0" style={{ ...place(part), ...stripes }} data-mark-shut={`${part.from}-${part.to}`} />
                      ))}
                    {takenParts
                      .filter((part) => part.day === one)
                      .map((part, index) => (
                        <div key={`taken${index}`} className="pointer-events-none absolute inset-x-px rounded-md bg-[#a8a29e]" style={place(part)} data-mark-taken={`${part.from}-${part.to}`} />
                      ))}
                    {marked
                      .filter((part) => part.day === one)
                      .map((part) => (
                        <div key={`extra${part.from}`} className="pointer-events-none absolute inset-x-px overflow-hidden rounded-md bg-[#c2410c]/85 px-1 text-[11px] leading-[13px] font-semibold text-white" style={place(part)} data-mark-extra={`${part.from}-${part.to}`}>
                          {clockSaid(time, part.from, language, own)}
                        </div>
                      ))}
                    {fresh && fresh.day === one && <div className="pointer-events-none absolute inset-x-px rounded-md border border-dashed border-[#9a3412] bg-[#ffedd5]/80" style={place(fresh)} data-mark-fresh={`${fresh.from}-${fresh.to}`} />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* The added times in words, each with the button that takes it out again. */}
      <ul className="mt-3 space-y-1" role="status" data-mark-list>
        {marked.length === 0 ? (
          // Nothing added yet: how a time is added, with a mouse (seven days across) and with a finger (three).
          <li className="text-[#57534e]">{wide ? (words?.noExtra ?? PROPOSAL_WORDS.noExtra) : (words?.noExtraTouch ?? PROPOSAL_WORDS.noExtraTouch)}</li>
        ) : (
          marked.map((one) => (
            <li key={`${one.day}:${one.from}`} className="flex flex-wrap items-center gap-x-3" data-mark-line={`${one.day}:${one.from}-${one.to}`}>
              <span>{markedLineSaid(line, time, one, "weekdayLong", language, own)}</span>
              <button type="button" className="inline-flex min-h-11 items-center underline underline-offset-2" onClick={() => setMarked((all) => all.filter((other) => other !== one))}>
                {words?.remove ?? PROPOSAL_WORDS.remove}
              </button>
            </li>
          ))
        )}
      </ul>
      {!callId && (
        // An empty field, with no link to unfold first, as in the box of "Decline" (the founder, 21 December 2026).
        <textarea name="note" rows={2} maxLength={LIMITS.noteMax} value={note} onChange={(event) => setNote(event.target.value)} placeholder={words?.noteBox ?? HOST_REQUESTS_WORDS.noteBox} aria-label={words?.noteField ?? HOST_REQUESTS_WORDS.noteField} dir="auto" className="mt-3 block w-full max-w-xl rounded border border-neutral-400 bg-transparent p-2" data-propose-note />
      )}
      <div className="mt-3">
        <button type="submit" disabled={sending} className="min-h-11 rounded border border-neutral-500 px-4 py-1.5" data-propose-send>
          {words?.send ?? PROPOSAL_WORDS.send(personName)}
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
