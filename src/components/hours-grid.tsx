"use client";

import { type CSSProperties, type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { type HoursAnswer, saveHoursAction } from "@/app/host/calendar/actions";
import type { AppCalendarCut } from "@/lib/app-door/types";
import type { HoursGridSaid } from "@/lib/booking/hours-grid-web-words";
import { addDays, CALENDAR, daysInView, dayToMoveTo, segmentsOf } from "@/lib/home/calendar";
import {
  applyChange,
  backToUsual,
  type Block,
  type BlockRef,
  type Draft,
  blocksOn,
  clockField,
  closeDate,
  edgeDragged,
  HOURS_GRID,
  type HoursToSave,
  isChanged,
  lastOwnDay,
  minutesOfField,
  ownOn,
  type SavedBlock,
  type SavedHours,
  setOf,
  snapped,
  startDraft,
  tappedBlock,
  weekdayOfDay,
  weeksThatFit,
} from "@/lib/home/hours-draft";
import { weekdaySaid } from "@/lib/home/day-names";
import { blockSaid, busySaid, dateLineWords, dayHeadSaid, everyWords, type GridSaid, listedWords, onlyWords, rangeWords } from "@/lib/home/hours-grid-words";
import { hoursLineSaid } from "@/lib/home/hours-words";
import { missingInWeek } from "@/lib/home/invite-hours";
import { type InviteHoursSaid, inviteLineSaid, inviteSendSaid } from "@/lib/home/invite-words";
import { dateLocaleOf } from "@/lib/home/languages";
import { dayOf } from "@/lib/home/rules";
import { partsOf } from "@/lib/home/say";
import { markOf } from "@/lib/home/wait-hours";
import { bookableDays, type DayPart, dayToShowFor, earliestStart, spotKey, spotWords, standsIn, stillTaken, waitSpots } from "@/lib/home/wait-spots";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";
import { BAR_ROOM } from "./bar-room";
import { CalendarBox } from "./calendar-box";
import { warm } from "./warm-ui";

/** Wide enough for seven days side by side. Narrower, three. (As the calendar of calls on the home page.) */
const WIDE = "(min-width: 720px)";
const watchWidth = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};
const HOUR = CALENDAR.hourPixels;
const HEIGHT = 24 * HOUR;
/** How tall the window of hours may be: as tall as the screen has room for, and never less than eight hours. */
const WINDOW_AT_MOST = `max(${8 * HOUR}px, calc(100dvh - 18rem))`;
const hourLines = { backgroundImage: "linear-gradient(to bottom, #e7e5e4 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px` };
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const plainButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
const field = "mt-1 block rounded border border-neutral-400 bg-transparent px-3 py-2";
const refKey = (ref: BlockRef) => (ref.kind === "usual" ? `usual:${ref.key}` : `date:${ref.day}:${ref.index}`);

type Said = { words: string; bad: boolean };
type MemberPick = { choice: "keep" | "less" | "pause"; minutes: number };
type Choices = { mark: string; members: Array<{ membershipId: string; choice: "keep" | "less" | "pause"; minutes?: number }> };
/** Her choices in the step for dates she took off (plans/191, rule 2), with what she wrote for the members she pauses. */
type DateChoices = { mark: string; members: Array<{ membershipId: string; choice: "keep" | "pause"; note?: string }> };

/**
 * "Available hours": the calendar a host sets her hours on (plans/94-available-hours-calendar.md; the founder,
 * 7 December 2026: "a visual calendar where someone can click and drag to select her available hours").
 *
 * One week with its dates, the hours down. Her open hours are blocks. Pressing on empty time and dragging paints a
 * block; a block's upper and lower edge can be dragged, and so can the block itself, up and down its day; a tap on
 * empty time (a phone) makes one hour. Every such change opens a small box for that block: its times, typed to the
 * minute, and whether it is for every week or only for that date. A new block is for every week unless she chooses
 * "Only this date" (the founder agreed, 7 December 2026). "Add hours" under the calendar opens the same box without
 * any dragging, for a keyboard and a screen reader.
 *
 * Time off is taken here too (plans/190-time-off-on-the-calendar.md; the founder, 29 December 2026): the box of a
 * block that is there starts with "Only <that date>", has "For 3 weeks" between the two choices, and its "Remove"
 * takes those hours off. There is no list of time off any more.
 *
 * A date either follows her usual week or has its own hours for the whole day. Blocks of a date's own hours are
 * drawn with a dashed edge and say "Only this date". A date she is closed on is an empty column like any other
 * (no grey: the founder). A press on a day's name opens that day: close the date, or put it back to her usual week.
 *
 * Nothing counts until she presses Save: then everything she painted is sent as one set and saved together or not
 * at all. If her usual week became shorter and her members no longer fit (or an invitation would be taken back),
 * nothing is saved and the step for her members is shown here in place of the calendar, with what she painted still
 * there behind it.
 *
 * Everything is in her calendar's time zone, never the browser's: the days and "today". What a
 * day shows and what a change does is decided in `@/lib/home/hours-draft`, which the phone app uses too; the server
 * checks the whole set again when it saves.
 *
 * `said`: everything the calendar says, in the language of the page that draws it (plans/171, part 3, piece 3m):
 * the page asks `hoursGridSaid` (src/lib/hours-grid-said.ts) and hands the answer on, because the browser holds no
 * translations. Its days, hours and months are written in that language too. What the page "Available hours" says
 * as well ("Add hours", "Members only", the labels of a block's box) is read from that page's area
 * (`said.hours`), so that each stands once.
 */
export function HoursGrid({
  timeZone,
  today,
  weekly,
  dates,
  forMembers,
  startMembers = false,
  owner,
  waiting = NOBODY_WAITS,
  taken = NOTHING_TAKEN,
  land = false,
  booking = USUAL_BOOKING,
  invite,
  save,
  then,
  boxed = false,
  said: sentences,
}: {
  /** The calendar stands in a box over a page ("Hours just for members" on Hosting): its buttons stay in sight at the box's lower edge, as in the box "Invite Sam". */
  boxed?: boolean;
  /**
   * Where a save that went through leads, when not back to this very page: the hours screen of `/start`
   * (plans/181), whose saved hours lead on to her next screen.
   */
  then?: string;
  /** What the calendar says, in the language of the page that draws it: "Available hours" and the box "Invite Sam" both hand it. */
  said: HoursGridSaid;
  /**
   * The calendar stands in the box "Invite Sam" (plans/163-add-time-then-invite.md): her hours have no room for one
   * more member. One line says how much to add to her week (`week`: what it must hold in all, in minutes), and the
   * one button, "Save and invite Sam", is grey until that much is painted. `save` then saves and invites.
   * `said`: those two lines as the page says them to its reader (plans/171, part 3, piece 3o).
   */
  invite?: { name: string; week: number; said: InviteHoursSaid };
  /** What Save sends to, in place of the save of her hours page. */
  save?: (owner: string, set: HoursToSave) => Promise<HoursAnswer>;
  /** What she is taken for from now on, each with its break (plans/162): drawn grey, and an hour under it is not one to open. */
  taken?: Array<{ startsAt: string; endsAt: string }>;
  /** She came by "… waiting for an opening" on her home page: the calendar opens at the most wanted hour she can still open. Once: the address loses its mark. */
  land?: boolean;
  /** How soon and how far ahead she can be booked: only numbers on such hours stand out. */
  booking?: { noticeMinutes: number; horizonWeeks: number };
  /** How many people wait for a time in each hour of her week, by the hour's mark (plans/149, part 2; wait-hours.ts). Only hours somebody marked. */
  waiting?: Record<number, number>;
  /** Whose calendar this is. It goes back with Save: a tab left open while someone else signed in in this browser must not save its hours to that other account. */
  owner: string;
  /** Her calendar's time zone. */
  timeZone: string;
  /** Today's date in that time zone. */
  today: string;
  weekly: SavedBlock[];
  /** The dates that have their own hours (an empty list: closed on that date). */
  dates: Array<{ day: string; hours: Block[] }>;
  /** Whether the "Members only" tick is offered: the rule is the server's (`mayKeepMemberHours`). */
  forMembers: boolean;
  /**
   * She came by "Add hours just for members" on her Hosting page: what she paints now is for members only, and a line
   * over the calendar says so. Hours are set on the calendar itself, by dragging and clicking (the founder, 7 and 14
   * December 2026): no box is opened for her.
   */
  startMembers?: boolean;
}) {
  // Until she saves: after that, what she adds is for everyone again, as always.
  const [openForMembers, setOpenForMembers] = useState(startMembers && forMembers);
  // The address loses its "members=1" as soon as the page is drawn: loading the page again starts as always.
  // The same for "waiting=1": she lands on the most wanted hour once, and a page loaded again opens as always.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    if ((startMembers && asked.has("members")) || (land && asked.has("waiting"))) window.history.replaceState(null, "", window.location.pathname);
  }, [startMembers, land]);
  // Her hours as the server sent them. The same hours sent again (the page drawn anew for another reason) are the same thing: what she painted stays.
  const stamp = JSON.stringify([weekly, dates]);
  const saved = useMemo<SavedHours>(() => {
    const [usual, own] = JSON.parse(stamp) as [SavedBlock[], Array<{ day: string; hours: Block[] }>];
    return { weekly: usual, dates: Object.fromEntries(own.map((date) => [date.day, date.hours])) };
  }, [stamp]);
  const [shown, setShown] = useState(today);
  const [said, setSaid] = useState<Said | null>(null);
  // `earlier`: her choices in the step for a shorter week, when the step for dates she took off came after it. They go back with it.
  const [asked, setAsked] = useState<{ set: HoursToSave; ask: AppCalendarCut; picks: Record<string, MemberPick>; earlier?: Choices; /** What she wrote to each member she pauses, by membership. */ notes: Record<string, string> } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  // How far the window of hours is scrolled: kept here, so it is where she left it after a save draws the calendar anew.
  const scrolledTo = useRef<number | null>(null);
  // Whether she has been brought to the most wanted hour: kept here, so a save, which draws the calendar anew, does not bring her there a second time.
  const landed = useRef(false);

  const send = (set: HoursToSave, choices?: Choices, dateChoices?: DateChoices) => {
    startTransition(async () => {
      let answer: HoursAnswer;
      try {
        answer = await (save ? save(owner, set) : saveHoursAction(owner, set, choices, dateChoices));
      } catch {
        answer = { refused: sentences.words.notSent };
      }
      if ("ask" in answer) {
        const ask = answer.ask;
        setSaid(null);
        setAsked({ set, ask, picks: Object.fromEntries(ask.members.map((member) => [member.membershipId, { choice: member.suggested, minutes: member.less?.start ?? 0 }])), earlier: ask.kind === "dates" ? choices : undefined, notes: Object.fromEntries(ask.members.flatMap((member) => (member.wrote ? [[member.membershipId, member.wrote]] : []))) });
      } else if ("saved" in answer) {
        setAsked(null);
        // Only once it is saved: a save that failed, or a step for her members she went back from, leaves what she
        // paints next for members too. (In the box "Invite Sam" it stays so: she is still in the box.)
        if (!invite) setOpenForMembers(false);
        setSaid({ words: answer.saved, bad: false });
        if (then) router.replace(then);
      } else {
        // Her choices were made on facts that have changed: back to her hours, where Save shows the step as things stand now.
        if (answer.again) setAsked(null);
        setSaid({ words: answer.refused, bad: true });
      }
    });
  };

  return (
    <div data-hours-grid>
      {asked && (
        <MemberStep
          // (The step for dates can follow the one for her usual week: drawn anew, so its heading takes the focus again.)
          key={asked.ask.kind ?? "week"}
          sentences={sentences}
          ask={asked.ask}
          picks={asked.picks}
          onPick={(membershipId, pick) => setAsked((was) => was && { ...was, picks: { ...was.picks, [membershipId]: pick } })}
          notes={asked.notes}
          onNote={(membershipId, note) => setAsked((was) => was && { ...was, notes: { ...was.notes, [membershipId]: note } })}
          pending={pending}
          said={said}
          onSave={() =>
            asked.ask.kind === "dates"
              ? send(asked.set, asked.earlier, { mark: asked.ask.mark, members: asked.ask.members.map((member) => (asked.picks[member.membershipId].choice === "pause" ? { membershipId: member.membershipId, choice: "pause" as const, note: asked.notes[member.membershipId] ?? "" } : { membershipId: member.membershipId, choice: "keep" as const })) })
              : send(asked.set, {
                  mark: asked.ask.mark,
                  members: asked.ask.members.map((member) => {
                    const pick = asked.picks[member.membershipId];
                    return { membershipId: member.membershipId, choice: pick.choice, ...(pick.choice === "less" ? { minutes: pick.minutes } : {}) };
                  }),
                })
          }
          onCancel={() => {
            setAsked(null);
            setSaid(null);
          }}
        />
      )}
      {/* Kept while the step for her members is shown, so what she painted is still there when she comes back. Drawn anew (the `key`) only when the server holds other hours: after a save. */}
      {/* While a save is on its way nothing here answers: a block painted then was not sent, and would be gone when the saved hours are drawn. */}
      <div hidden={asked !== null} inert={pending}>
        <Painter key={stamp} sentences={sentences} invite={invite} boxed={boxed || Boolean(invite)} waiting={waiting} taken={taken} land={land} landedRef={landed} booking={booking} saved={saved} timeZone={timeZone} today={today} forMembers={forMembers} startMembers={openForMembers} shown={shown} onShow={setShown} scrolledRef={scrolledTo} pending={pending} said={asked ? null : said} onTouched={() => setSaid(null)} onSave={(set) => send(set)} />
      </div>
    </div>
  );
}

/**
 * The look of her hours. Open to everyone: green (the founder, 13 December 2026). For members only: blue (the founder,
 * 14 December 2026). A date's own hours have a dashed edge in both.
 */
const LOOK = {
  open: { usual: "bg-[#bbf7d0]", own: "border border-dashed border-[#166534] bg-[#dcfce7]", lifted: "opacity-70 ring-2 ring-[#166534]", ink: "text-[#14532d]", grip: "bg-[#166534]/40", fresh: "border border-dashed border-[#166534] bg-[#bbf7d0]/60 text-[#14532d]" },
  members: { usual: "bg-[#bfdbfe]", own: "border border-dashed border-[#1e40af] bg-[#dbeafe]", lifted: "opacity-70 ring-2 ring-[#1e40af]", ink: "text-[#1e3a8a]", grip: "bg-[#1e40af]/40", fresh: "border border-dashed border-[#1e40af] bg-[#bfdbfe]/60 text-[#1e3a8a]" },
} as const;

/** What the server answered, said where she is looking: by the buttons. */
function SaidLine({ said }: { said: Said | null }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (said) line.current?.scrollIntoView({ block: "nearest" });
  }, [said]);
  if (!said) return null;
  return (
    <p ref={line} role={said.bad ? "alert" : "status"} className={`mt-3 rounded border p-3 text-sm ${said.bad ? "border-red-600" : "border-neutral-400"}`} data-hours-said={said.bad ? "refused" : "saved"}>
      {said.words}
    </p>
  );
}

/** The box of one block, while it is open: what its fields hold. `ref` null is a block that does not exist yet. */
/** (`scope` "weeks": the date and the same weekday of the weeks after it, `weeks` dates in all, as she typed the number.) */
type BoxState = { day: string; ref: BlockRef | null; from: string; to: string; membersOnly: boolean; scope: "usual" | "date" | "weeks"; weeks: string; weekdays: number[]; pickDay: boolean; problem: string | null };
/** What "For … weeks" starts with (plans/190). */
const WEEKS_AT_FIRST = 3;
/** What is being dragged: a new block painted on empty time, or an edge of a block, or the block itself. */
/** (`pointer`: the finger or mouse that began the drag. Only it moves and ends it.) */
type Paint = { kind: "paint"; pointer: number; day: string; anchor: number; at: number; fromY: number; moved: boolean };
type Pull = { kind: "start" | "end" | "move"; pointer: number; day: string; ref: BlockRef; block: Block; startMinute: number; endMinute: number; grab: number; fromY: number; moved: boolean };

const NOBODY_WAITS: Record<number, number> = {};
const NOTHING_TAKEN: Array<{ startsAt: string; endsAt: string }> = [];
/** For a page that does not say: the shortest notice, and four weeks ahead (what a new calendar starts with). */
const USUAL_BOOKING = { noticeMinutes: 10, horizonWeeks: 4 };
const moments = (list: Array<{ startsAt: string; endsAt: string }>) => list.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));

function Painter({
  sentences,
  invite,
  boxed,
  waiting,
  taken,
  land,
  landedRef,
  booking,
  saved,
  timeZone,
  today,
  forMembers,
  startMembers,
  shown,
  onShow,
  scrolledRef,
  pending,
  said,
  onTouched,
  onSave,
}: {
  /** What the calendar says, as the page handed it. */
  sentences: HoursGridSaid;
  invite?: { name: string; week: number; said: InviteHoursSaid };
  /** The calendar stands in a box over a page: its buttons stay in sight at the box's lower edge. */
  boxed: boolean;
  waiting: Record<number, number>;
  taken: Array<{ startsAt: string; endsAt: string }>;
  land: boolean;
  landedRef: RefObject<boolean>;
  booking: { noticeMinutes: number; horizonWeeks: number };
  saved: SavedHours;
  timeZone: string;
  today: string;
  forMembers: boolean;
  startMembers: boolean;
  shown: string;
  onShow: (day: string) => void;
  /** How far the window of hours is scrolled, kept by the piece above. */
  scrolledRef: RefObject<number | null>;
  pending: boolean;
  said: Said | null;
  onTouched: () => void;
  onSave: (set: HoursToSave) => void;
}) {
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  // Days and hours follow the language of the page (plans/171, part 2, rule 7). Where that is the browser's own
  // language they are written the browser's own way; the browser is only known once the calendar is drawn.
  const own = wide === null ? null : navigator.language;
  const inWords = useMemo<GridSaid>(() => ({ words: sentences.words, time: sentences.time, language: sentences.language, own }), [sentences, own]);
  const locale = dateLocaleOf(sentences.language, own);
  const [draft, setDraft] = useState(() => startDraft(saved));
  const [box, setBox] = useState<BoxState | null>(null);
  const [dayBox, setDayBox] = useState<string | null>(null);
  const [drag, setDrag] = useState<Paint | Pull | null>(null);
  const hoursWindow = useRef<HTMLDivElement>(null);
  // A mouse paints by dragging; a finger taps. And the press that ends a drag on a block must not open its box a second time.
  const lastPointer = useRef("mouse");
  const swallowClick = useRef(false);
  const changed = isChanged(saved, draft);
  // In the box "Invite Sam": how much is still to add to her usual week, as she has painted it (plans/163).
  const missing = invite ? missingInWeek(invite.week, draft.weekly) : 0;

  // Leaving with changes that are not saved asks first: closing or reloading the page (the browser's own question), a link inside Connect, and "Sign out" (marked `data-leaves`).
  // Not the magnifying glass of the top bar (marked `data-stays`): it opens its search box on this page.
  const leaveQuestion = sentences.words.leave;
  useEffect(() => {
    if (!changed) return;
    const closing = (event: BeforeUnloadEvent) => event.preventDefault();
    const leaving = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]:not([data-stays]), [data-leaves]") : null;
      if (!link || link.getAttribute("target") === "_blank" || event.defaultPrevented) return;
      // A link opened in a new tab or window leaves this page where it is.
      if (link.matches("a[href]") && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
      if (!window.confirm(leaveQuestion)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", closing);
    document.addEventListener("click", leaving, true);
    return () => {
      window.removeEventListener("beforeunload", closing);
      document.removeEventListener("click", leaving, true);
    };
  }, [changed, leaveQuestion]);

  // ---- The people who wait (plans/162): which numbers stand out. Worked out on what she has painted, so a number she
  // has just opened an hour for is no longer one to press; and with the clock, read again every minute.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const tick = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(tick);
  }, []);
  const partOf = (one: DayPart): DayPart => ({ day: one.day, from: one.from, to: one.to });
  /** Everything by the clock of that moment: the days she can be booked on begin with the date it is now on her calendar (a page left open over midnight), and a stretch that is over is in nobody's way. */
  const spotsAt = (painted: Draft, at: number) => {
    const lookDays = bookableDays(dayOf(new Date(at), timeZone), booking.horizonWeeks);
    return waitSpots({
      waiting,
      days: lookDays,
      earliest: earliestStart(at, booking.noticeMinutes, timeZone),
      blocksOn: (day) => blocksOn(saved, painted, day).blocks,
      taken: segmentsOf(stillTaken(moments(taken), at), lookDays, timeZone).map(partOf),
    });
  };
  const spots = spotsAt(draft, clock);
  // She came from her home page: once, the calendar shows the date of the first number that stands out, with its hour
  // in sight. (Before the effect below, which scrolls the window of hours to where this says.)
  const landOn = spots.first;
  useLayoutEffect(() => {
    if (!land || landedRef.current || wide === null) return;
    landedRef.current = true;
    if (!landOn) return;
    onShow(dayToShowFor(landOn.day, wide ? 7 : 3, today));
    scrolledRef.current = Math.max(0, (landOn.hour - 1) * HOUR);
    hoursWindow.current?.scrollIntoView({ block: "nearest" });
  }, [land, landedRef, wide, landOn, onShow, today, scrolledRef]);
  // A block made by pressing a number takes the keyboard once it is drawn: the number she pressed is no button any more.
  const fromSpot = useRef(false);
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    const selector = focusNext.current;
    focusNext.current = null;
    if (selector) hoursWindow.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [draft]);

  // Where the window of hours opens: at 8 in the morning, or half an hour before her earliest hours when those are earlier; after a save, where she left it.
  const drawn = wide !== null;
  const opensAt = Math.max(0, ((Math.min(HOURS_GRID.opensAtHour * 60, ...saved.weekly.map((block) => block.startMinute - 30)) / 60) * HOUR));
  useLayoutEffect(() => {
    if (drawn && hoursWindow.current) hoursWindow.current.scrollTop = scrolledRef.current ?? opensAt;
  }, [drawn, opensAt, scrolledRef]);

  const usualLines = [...saved.weekly].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  if (wide === null) {
    // Before the calendar is drawn, and in a browser in which it never is: her hours as plain lines.
    return (
      <div className="mt-4 text-sm" data-hours-plain>
        <p className="text-[#57534e]">{sentences.words.needsScripts}</p>
        {usualLines.length > 0 && (
          <>
            <h3 className="mt-3 font-semibold">{sentences.words.usualTitle}</h3>
            <ul className="mt-1 space-y-1">
              {usualLines.map((block) => (
                <li key={block.id}>
                  {hoursLineSaid(sentences.hours, sentences.time, block, sentences.language, own)}
                  {block.membersOnly && <span className="ms-2 rounded border border-neutral-400 px-1.5 py-0.5 text-xs">{sentences.hours.membersOnly}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
        {Object.keys(saved.dates).some((day) => day >= today) && (
          <>
            <h3 className="mt-3 font-semibold">{sentences.words.ownTitle}</h3>
            <ul className="mt-1 space-y-1">
              {Object.keys(saved.dates)
                .filter((day) => day >= today)
                .sort()
                .map((day) => (
                  <li key={day}>{dateLineWords(day, saved.dates[day], sentences.list, inWords)}</li>
                ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  const columns = wide ? 7 : 3;
  // Three days never begin before today (a week does: it is shown whole). So a narrower window, coming from a week, is not left on days that have passed.
  const first = columns === 3 && shown < today ? today : shown;
  // A week starts where the page's language starts it (plans/171, piece 2a): in English, and where the browser speaks the page's language, on the browser's own first day.
  const days = daysInView(first, columns, weekStartFor(sentences.language, navigator.language, weekInfoOf(navigator.language)));
  const last = lastOwnDay(today);
  const canChange = (day: string) => day >= today;
  // What she is taken for, on the days in view: only what is not over yet is known here, so a call earlier this week has no block.
  const takenParts = segmentsOf(stillTaken(moments(taken), clock), days, timeZone);
  const acrossDays = { gridTemplateColumns: `2.75rem repeat(${columns}, minmax(0, 1fr))` };
  const months = [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
  const dayName = (one: string) => plainDay(one).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4] disabled:opacity-40";

  /** Whether a change on this day can only be for the date ("date"), only for every week ("usual"), or is hers to choose (null). */
  const fixedScope = (day: string, ref: BlockRef | null): "usual" | "date" | null => (ref?.kind === "date" || ownOn(saved, draft, day) !== null ? "date" : day > last ? "usual" : null);
  /**
   * What the box starts with where the choice is hers. New hours are for every week (a pressed number, `wanted`,
   * starts with "only this date"). A block that is there starts with only that date, so that "Remove" takes one
   * date off (plans/190; the founder, 29 December 2026). Two blocks still start with every week: one she painted
   * and has not saved yet, which she is still setting, and any block in the box "Invite Sam", where only her usual
   * week counts.
   */
  const startScope = (ref: BlockRef | null, wanted?: "usual" | "date"): "usual" | "date" => {
    if (wanted) return wanted;
    if (!ref || invite) return "usual";
    return ref.kind === "usual" && draft.weekly.find((one) => one.key === ref.key)?.id === null ? "usual" : "date";
  };
  const openBox = (day: string, ref: BlockRef | null, block: Block, pickDay = false, wanted?: "usual" | "date") => {
    onTouched();
    setDayBox(null);
    fromSpot.current = false;
    setBox({ day, ref, from: clockField(block.startMinute), to: clockField(block.endMinute), membersOnly: block.membersOnly, scope: fixedScope(day, ref) ?? startScope(ref, wanted), weeks: String(Math.max(2, Math.min(WEEKS_AT_FIRST, weeksThatFit(day, last)))), weekdays: [weekdayOfDay(day)], pickDay, problem: null });
  };
  /** How many weeks "For … weeks" can be on the box's date, and the number she typed brought inside that. */
  const weeksFit = box ? weeksThatFit(box.day, last) : 0;
  const weeksOf = (typed: string) => Math.min(weeksFit, Math.max(2, Math.round(Number(typed)) || 2));
  const closeBoxes = () => {
    fromSpot.current = false;
    setBox(null);
    setDayBox(null);
  };
  /**
   * A press on a number that stands out: the box for that whole hour on that date, "only this date" chosen (plans/162).
   * Looked at once more with the clock of this moment: a page left open may show a number whose hour has begun.
   */
  const pressSpot = (day: string, hour: number) => () => {
    const at = Date.now();
    if (!spotsAt(draft, at).filled.has(spotKey(day, hour))) return setClock(at);
    openBox(day, null, { startMinute: hour * 60, endMinute: (hour + 1) * 60, membersOnly: startMembers }, false, "date");
    fromSpot.current = true;
  };
  /** The times the open box holds, when they are a block: drawn on the calendar while she decides. */
  const boxTimes = (() => {
    if (!box) return null;
    const startMinute = minutesOfField(box.from);
    const endMinute = minutesOfField(box.to, true);
    return startMinute !== null && endMinute !== null && endMinute > startMinute ? { startMinute, endMinute } : null;
  })();
  const change = (block: Block | null) => {
    if (!box) return;
    const result = applyChange(saved, draft, { day: box.day, ref: box.ref, block, scope: box.scope === "weeks" ? "date" : box.scope, ...(box.scope === "weeks" ? { weeks: weeksOf(box.weeks) } : {}), ...(box.ref === null && box.scope === "usual" ? { weekdays: box.weekdays } : {}) }, inWords);
    if ("problem" in result) return setBox({ ...box, problem: result.problem });
    const made = fromSpot.current && block ? `[data-hours-column="${box.day}"] [data-hours-block="${block.startMinute}-${block.endMinute}"] button` : null;
    setDraft(result.draft);
    closeBoxes();
    focusNext.current = made;
  };
  const done = (event: FormEvent) => {
    event.preventDefault();
    if (!box) return;
    const startMinute = minutesOfField(box.from);
    const endMinute = minutesOfField(box.to, true);
    if (startMinute === null || endMinute === null) return setBox({ ...box, problem: sentences.words.bothTimes });
    change({ startMinute, endMinute, membersOnly: box.membersOnly });
  };

  // ---- Dragging. Where the pointer is, in minutes of the day of the column it started in.
  const minuteAt = (event: { clientY: number; currentTarget: Element }) => {
    const column = event.currentTarget.closest("[data-hours-column]");
    return column ? ((event.clientY - column.getBoundingClientRect().top) / HOUR) * 60 : 0;
  };
  const step = HOURS_GRID.stepMinutes;
  const dragCancelled = (event: ReactPointerEvent<HTMLElement>) => {
    if (drag?.pointer === event.pointerId) setDrag(null);
  };
  /** The block's own button takes the focus before its box opens, so the focus comes back to it when the box closes. (A browser does not always focus what is clicked, and an edge cannot hold the focus.) */
  const focusBlock = (from: Element) => from.closest("[data-hours-block]")?.querySelector("button")?.focus({ preventScroll: true });
  const pulledTo = (pull: Pull, event: ReactPointerEvent<HTMLElement>): Pull => {
    const at = minuteAt(event);
    const moved = pull.moved || Math.abs(event.clientY - pull.fromY) > 4;
    if (pull.kind !== "move") return { ...pull, moved, ...edgeDragged(pull.block, pull.kind, at) };
    if (!moved) return pull;
    const length = pull.block.endMinute - pull.block.startMinute;
    // The block keeps its length, and its own minutes when it is not moved at all: only what she drags snaps.
    const startMinute = Math.min(1440 - length, Math.max(0, pull.block.startMinute + Math.round((at - pull.grab - pull.block.startMinute) / step) * step));
    return { ...pull, moved, startMinute, endMinute: startMinute + length };
  };
  const pull = (kind: Pull["kind"], day: string, ref: BlockRef, block: Block) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      lastPointer.current = event.pointerType;
      // The block itself is dragged with a mouse only: under a finger, a drag scrolls the page. Its edges have handles for both.
      if (drag || event.button !== 0 || (kind === "move" && event.pointerType !== "mouse")) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ kind, pointer: event.pointerId, day, ref, block, startMinute: block.startMinute, endMinute: block.endMinute, grab: minuteAt(event) - block.startMinute, fromY: event.clientY, moved: false });
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag && drag.kind !== "paint" && drag.pointer === event.pointerId) setDrag(pulledTo(drag, event));
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      if (!drag || drag.kind === "paint" || drag.pointer !== event.pointerId) return;
      const end = pulledTo(drag, event);
      setDrag(null);
      if (!end.moved) return;
      swallowClick.current = true;
      window.setTimeout(() => (swallowClick.current = false), 100);
      if (end.startMinute === end.block.startMinute && end.endMinute === end.block.endMinute) return;
      focusBlock(event.currentTarget);
      openBox(day, ref, { ...end.block, startMinute: end.startMinute, endMinute: end.endMinute });
    },
    onPointerCancel: dragCancelled,
  });
  /**
   * A press on a block, or on one of its edges, with no drag: its box. (An edge too: under a finger, a block of a
   * quarter of an hour is all edge. And on the click, not when the finger lifts: the click of a tap comes after, and
   * would land beside the box that had just opened, and close it.)
   */
  const pressed = (day: string, ref: BlockRef, block: Block) => (event: ReactMouseEvent<HTMLElement>) => {
    if (swallowClick.current) return void (swallowClick.current = false);
    focusBlock(event.currentTarget);
    openBox(day, ref, block);
  };
  const paintedBlock = (paint: Paint) => {
    const from = Math.min(paint.anchor, paint.at);
    const to = Math.max(paint.anchor, paint.at);
    // A press with no drag to speak of is a tap: one hour. (Told by how far the pointer went, not by the minutes: a press that stays where it is can lie on either side of a quarter of an hour.)
    return !paint.moved || to - from < step ? tappedBlock(paint.anchor) : { startMinute: from, endMinute: to };
  };
  const paintedTo = (paint: Paint, event: ReactPointerEvent<HTMLElement>): Paint => ({ ...paint, at: snapped(minuteAt(event)), moved: paint.moved || Math.abs(event.clientY - paint.fromY) > 4 });
  const paint = (day: string) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      lastPointer.current = event.pointerType;
      if (drag || event.pointerType !== "mouse" || event.button !== 0 || event.target !== event.currentTarget) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const anchor = tappedBlock(minuteAt(event)).startMinute;
      setDrag({ kind: "paint", pointer: event.pointerId, day, anchor, at: anchor, fromY: event.clientY, moved: false });
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag?.kind === "paint" && drag.pointer === event.pointerId) setDrag(paintedTo(drag, event));
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag?.kind !== "paint" || drag.pointer !== event.pointerId) return;
      setDrag(null);
      openBox(day, null, { ...paintedBlock(paintedTo(drag, event)), membersOnly: startMembers });
    },
    onPointerCancel: dragCancelled,
    // A finger (or a pen) taps: one hour where it tapped. A mouse has painted already.
    onClick: (event: ReactMouseEvent<HTMLElement>) => {
      if (lastPointer.current === "mouse" || event.target !== event.currentTarget) return;
      openBox(day, null, { ...tappedBlock(minuteAt(event)), membersOnly: startMembers });
    },
  });

  const place = (block: { startMinute: number; endMinute: number }) => ({ top: (block.startMinute / 60) * HOUR, height: Math.max(((block.endMinute - block.startMinute) / 60) * HOUR - 1, 6) });
  const firstToChange = days.find(canChange) ?? today;
  const boxDay = box?.day ?? "";
  const boxFixed = box ? fixedScope(box.day, box.ref) : null;
  const dayShown = dayBox ? blocksOn(saved, draft, dayBox) : null;
  /** "Only Friday, January 1": the first choice of a block that is there, the last of new hours. */
  const onlyChoice = box && (
    <label className="flex min-h-11 items-center gap-2">
      <input type="radio" name="scope" value="date" checked={box.scope === "date"} onChange={() => setBox({ ...box, scope: "date", problem: null })} />
      {onlyWords(box.day, inWords)}
    </label>
  );

  return (
    <div data-hours-days={days.join(",")} data-hours-columns={columns}>
      {invite ? (
        // The box "Invite Sam" says one thing over the calendar: what to add. It counts down as she paints, and goes when it is enough.
        missing > 0 && (
          <p className="mt-2 font-semibold" role="status" data-invite-hours-line={missing}>
            {inviteLineSaid(invite.said.words, invite.said.time, invite.name, missing, invite.said.language)}
          </p>
        )
      ) : (
        <>
          {/* (No sentence names her time zone: it stands right above the calendar, to choose. The founder, 30 December 2026.) */}
          {/* How hours are set: only for a host who has no hours saved yet. Once she has saved some she knows, and the line is gone (the founder, 31 December 2026). One sentence for a mouse, another for a screen that is touched. */}
          {saved.weekly.length === 0 && Object.keys(saved.dates).length === 0 && (
            <p className="mt-1 text-sm text-[#57534e]" data-hours-how>
              <span className="[@media(pointer:coarse)]:hidden">{sentences.words.how}</span>
              <span className="hidden [@media(pointer:coarse)]:inline">{sentences.words.howTouch}</span>
            </p>
          )}
        </>
      )}
      {/* She came to add hours for her members: what she paints now is theirs, in their colour. */}
      {startMembers && (
        <p className="mt-2 rounded-md bg-[#dbeafe] px-3 py-2 text-sm font-semibold text-[#1e3a8a]" role="status" data-hours-members-now>
          {sentences.words.membersNow}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold" aria-live="polite" data-hours-heading>
          {months}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" className={arrow} aria-label={columns === 7 ? sentences.weekBefore : sentences.threeBefore} disabled={days[0] <= today} onClick={() => onShow(dayToMoveTo(first, columns, -1))} data-hours-before>
            {/* The two signs point the way the days run: on a page written from the right the browser itself draws "‹" as "›", like a bracket, so nothing is turned by hand (plans/171, part 6, rule 3). */}
            <span>‹</span>
          </button>
          <button type="button" className="inline-flex min-h-11 items-center rounded-full border border-[#d6d3d1] px-4 text-sm hover:bg-[#f5f5f4]" onClick={() => onShow(today)} data-hours-today>
            {columns === 7 ? sentences.words.thisWeek : sentences.today}
          </button>
          <button type="button" className={arrow} aria-label={columns === 7 ? sentences.weekAfter : sentences.threeAfter} disabled={addDays(days[0], columns) > last} onClick={() => onShow(dayToMoveTo(first, columns, 1))} data-hours-after>
            <span>›</span>
          </button>
        </div>
      </div>

      <div className="mt-3 text-xs select-none" data-hours-calendar>
        {/* The day names stay where they are while the hours scroll under them. Both boxes keep the same room for a scroll bar (`BAR_ROOM`), so every name stands exactly over its day. */}
        <div className={`grid overflow-hidden ${BAR_ROOM}`} style={acrossDays}>
          <div />
          {days.map((one) => {
            const { own, blocks } = blocksOn(saved, draft, one);
            const head = (
              <>
                <span className="block">{dayName(one)}</span>
                {/* A date with its own hours says so under its name, always in sight. A date she is closed on says nothing: its column is empty (plans/190). */}
                <span className="block h-3.5 text-[10px] leading-[14px] font-normal text-[#57534e]">{own && blocks.length > 0 ? sentences.words.ownShort : ""}</span>
              </>
            );
            const look = `border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"}`;
            return canChange(one) ? (
              <button
                key={one}
                type="button"
                aria-haspopup="dialog"
                aria-label={dayHeadSaid(one, own ? (blocks.length === 0 ? "closed" : "own") : null, inWords)}
                className={`${look} rounded-t-md hover:bg-[#f5f5f4] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1c1917]`}
                style={{ minHeight: 0, minWidth: 0 }}
                onClick={() => {
                  onTouched();
                  setBox(null);
                  setDayBox(one);
                }}
                data-hours-day={one}
              >
                {head}
              </button>
            ) : (
              <div key={one} className={`${look} opacity-50`} data-hours-day={one}>
                {head}
              </div>
            );
          })}
        </div>
        <div ref={hoursWindow} className={`overflow-y-auto py-1 ${BAR_ROOM}`} style={{ maxHeight: WINDOW_AT_MOST }} onScroll={(event) => (scrolledRef.current = event.currentTarget.scrollTop)} data-hours-window>
          <div className="relative grid" style={acrossDays}>
            <div className="relative" style={{ height: HEIGHT }} aria-hidden>
              {Array.from({ length: 24 }, (_, index) => (
                <span key={index} className="absolute end-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * HOUR }}>
                  {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                </span>
              ))}
            </div>
            {days.map((one) => {
              const mine = canChange(one);
              const { own, blocks } = blocksOn(saved, draft, one);
              const painting = drag?.kind === "paint" && drag.day === one ? paintedBlock(drag) : box && box.ref === null && box.day === one ? boxTimes : null;
              return (
                <div
                  key={one}
                  className={`relative border-s border-[#e7e5e4] ${mine ? "cursor-crosshair" : "opacity-50"}`}
                  style={{ height: HEIGHT, ...hourLines }}
                  data-hours-column={one}
                  data-hours-own={own ? (blocks.length === 0 ? "closed" : "own") : undefined}
                  {...(mine ? paint(one) : {})}
                >
                  {blocks.map((block) => {
                    const key = refKey(block.ref);
                    const pulled = drag && drag.kind !== "paint" && drag.day === one && refKey(drag.ref) === key ? drag : null;
                    const inBox = box && box.ref && box.day === one && refKey(box.ref) === key ? boxTimes : null;
                    const at = pulled ?? inBox ?? block;
                    // While its box is open, a block is drawn as the box stands: also who can book it.
                    const members = inBox && box ? box.membersOnly : block.membersOnly;
                    const label = blockSaid(one, at, { own, members }, weekdayOfDay(one), inWords);
                    const tone = members ? LOOK.members : LOOK.open;
                    const look = `${own ? tone.own : tone.usual} ${pulled || inBox ? tone.lifted : ""} ${tone.ink}`;
                    const inside = (
                      <>
                        {/* Over two lines where the day is narrow: a block is at least a quarter of an hour tall, an hour has room for both. */}
                        <span className="block">{rangeWords(at, inWords)}</span>
                        {(own || members) && <span className="block overflow-hidden text-[10px] text-ellipsis whitespace-nowrap">{own && members ? sentences.words.onlyMembersMark : own ? sentences.words.onlyMark : sentences.words.membersMark}</span>}
                      </>
                    );
                    const frame = "flex h-full w-full flex-col justify-start overflow-hidden rounded-md px-1 text-start text-[11px] leading-[13px]";
                    return (
                      <div key={key} className="absolute inset-x-px" style={place(at)} data-hours-block={`${at.startMinute}-${at.endMinute}`} data-hours-kind={own ? "date" : "usual"} data-hours-members={members ? "" : undefined}>
                        {mine ? (
                          <>
                            <button
                              type="button"
                              aria-haspopup="dialog"
                              aria-label={label}
                              className={`${frame} ${look} cursor-grab focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]`}
                              // As tall as its hours are long: the site's least size for a button is set aside, as on the calendar of calls.
                              style={{ minHeight: 0, minWidth: 0 }}
                              onClick={pressed(one, block.ref, block)}
                              {...pull("move", one, block.ref, block)}
                            >
                              {inside}
                            </button>
                            {/* The two edges: a strip to drag, over the block's edge. Under a finger it does not scroll the page. */}
                            <span aria-hidden className="absolute inset-x-0 -top-1 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:-top-2 [@media(pointer:coarse)]:h-4" data-hours-handle="start" onClick={pressed(one, block.ref, block)} {...pull("start", one, block.ref, block)}>
                              <span className={`mx-auto mt-1.5 block h-0.5 w-5 rounded-full ${tone.grip} [@media(pointer:coarse)]:mt-2.5`} />
                            </span>
                            <span aria-hidden className="absolute inset-x-0 -bottom-1 h-2 cursor-ns-resize touch-none [@media(pointer:coarse)]:-bottom-2 [@media(pointer:coarse)]:h-4" data-hours-handle="end" onClick={pressed(one, block.ref, block)} {...pull("end", one, block.ref, block)}>
                              <span className={`mx-auto mt-0.5 block h-0.5 w-5 rounded-full ${tone.grip} [@media(pointer:coarse)]:mt-1`} />
                            </span>
                          </>
                        ) : (
                          <div className={`${frame} ${look}`}>{inside}</div>
                        )}
                      </div>
                    );
                  })}
                  {/* What she is taken for (plans/162): grey over whatever lies under it, a little in from the day's start side so the
                      edge of her open hours stays in sight. The grey only darkens what is under it, so the words and the
                      handles of a block stay readable. It takes no press: the hours under a call can still be changed. */}
                  {takenParts
                    .filter((part) => part.day === one)
                    .map((part, index) => (
                      <div key={`taken-${index}`} className="pointer-events-none absolute end-px start-2.5 rounded-sm bg-[#a8a29e] mix-blend-multiply" style={place({ startMinute: part.from, endMinute: part.to })} data-hours-taken={`${part.from}-${part.to}`}>
                        <span className="sr-only">{busySaid({ startMinute: part.from, endMinute: part.to }, inWords)}</span>
                      </div>
                    ))}
                  {/* How many people asked to be told when a time opens in this hour (plans/149, part 2; plans/162): a small
                      number in the hour's lower corner, clear of the words of a block. People mark hours of the week, so it
                      stands on every day shown, also one that has passed. A number that stands out (filled) is an hour she
                      can still open with nobody waiting for more: a button, small and clear of the edges of the blocks beside
                      it, that opens the box for that hour. Every other number has a thin edge and takes no press: what is
                      under it is painted as always. */}
                  {Array.from({ length: 24 }, (_, hour) => ({ hour, people: waiting[markOf(weekdayOfDay(one), hour)] ?? 0 }))
                    .filter(({ people }) => people > 0)
                    .map(({ hour, people }) =>
                      mine && spots.filled.has(spotKey(one, hour)) ? (
                        <button
                          key={`waiting-${hour}`}
                          type="button"
                          aria-haspopup="dialog"
                          aria-label={spotWords(one, hour, people, "add", inWords)}
                          className="absolute end-0.5 z-10 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#1c1917] px-1.5 text-[11px] leading-none font-semibold text-white hover:bg-[#44403c] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917] [@media(pointer:coarse)]:-translate-y-1"
                          style={{ top: (hour + 1) * HOUR - 28, height: 24, minHeight: 0, minWidth: 24 }}
                          onClick={pressSpot(one, hour)}
                          data-hours-waiting={`${hour}:${people}`}
                          data-hours-spot="filled"
                        >
                          {people}
                        </button>
                      ) : (
                        <span key={`waiting-${hour}`} className="pointer-events-none absolute end-0.5 z-10 rounded-full border border-[#1c1917] bg-white px-1 text-[10px] leading-[14px] font-semibold text-[#1c1917]" style={{ top: (hour + 1) * HOUR - 19 }} data-hours-waiting={`${hour}:${people}`} data-hours-spot="plain">
                          <span aria-hidden>{people}</span>
                          {/* Read out with its date and hour, and with what stands there already: the bare number says nothing to someone who does not see where it stands. */}
                          <span className="sr-only">
                            {spotWords(
                              one,
                              hour,
                              people,
                              standsIn(hour, { blocks, taken: takenParts.filter((part) => part.day === one) }),
                              inWords,
                            )}
                          </span>
                        </span>
                      ),
                    )}
                  {/* A block that does not exist yet: being painted, or waiting in its box. */}
                  {painting && (
                    <div className={`pointer-events-none absolute inset-x-px rounded-md px-1 text-[11px] leading-[13px] ${(drag?.kind === "paint" ? startMembers : box?.membersOnly) ? LOOK.members.fresh : LOOK.open.fresh}`} style={place(painting)} data-hours-new={`${painting.startMinute}-${painting.endMinute}`} data-hours-members={(drag?.kind === "paint" ? startMembers : box?.membersOnly) ? "" : undefined}>
                      {rangeWords(painting, inWords)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534e]" data-hours-key>
        <Key look={`rounded-sm ${LOOK.open.usual}`} words={sentences.words.keyUsual} />
        <Key look={`rounded-sm ${LOOK.open.own}`} words={sentences.words.onlyMark} />
        {forMembers && <Key look={`rounded-sm ${LOOK.members.usual}`} words={sentences.hours.membersOnly} />}
        {taken.length > 0 && <Key look="rounded-sm bg-[#a8a29e]" words={sentences.words.busy} />}
        {Object.keys(waiting).length > 0 && <Key look="rounded-full bg-[#1c1917]" words={sentences.words.keyWaiting} />}
      </p>

      {/* In the box "Invite Sam" the buttons stay in sight at the box's lower edge while the calendar scrolls under them. */}
      <div className={`mt-4 flex flex-wrap items-center gap-3 ${boxed ? "sticky bottom-0 z-20 -mx-5 border-t border-stone-200 bg-white px-5 py-3" : ""}`}>
        {/* In the box "Invite Sam" the one button saves and invites: always there, grey until she has painted enough. */}
        {invite && (
          <button type="button" className={`${warm.button} disabled:opacity-40`} disabled={pending || missing > 0} onClick={() => onSave(setOf(saved, draft))} data-invite-hours-send>
            {pending ? sentences.saving : inviteSendSaid(invite.said.words, invite.name, invite.said.language)}
          </button>
        )}
        <button type="button" className={plainButton} onClick={() => openBox(firstToChange, null, { startMinute: 540, endMinute: 600, membersOnly: startMembers }, true)} data-hours-add>
          {sentences.hours.addHours}
        </button>
        {changed && (
          <>
            {!invite && (
              <button type="button" className={warm.button} disabled={pending} onClick={() => onSave(setOf(saved, draft))} data-hours-save>
                {pending ? sentences.saving : sentences.words.save}
              </button>
            )}
            <button
              type="button"
              className={plainButton}
              disabled={pending}
              onClick={() => {
                onTouched();
                setDraft(startDraft(saved));
              }}
              data-hours-undo
            >
              {sentences.cancel}
            </button>
          </>
        )}
      </div>
      {/* No sentence in sight (the founder, 22 December 2026): "Save changes" and "Cancel" are only there while something is not saved. Someone who cannot see them appear is still told. */}
      {/* (The line itself is always there and only its words come and go: a line that appears with its words already in it is not read out everywhere.) */}
      <p className="sr-only" role="status">
        {changed && !invite && <span data-hours-unsaved>{sentences.words.unsaved}</span>}
      </p>
      <SaidLine said={said} />

      {/* (The box is the home calendar's too: its X is named by that calendar's own word.) */}
      <CalendarBox chosen={box ? `block:${boxDay}` : dayBox ? `day:${dayBox}` : ""} title={box ? (box.ref ? sentences.hours.change : sentences.words.newTitle) : dayBox ? dayHeadSaid(dayBox, null, inWords) : ""} close={sentences.close} onClose={closeBoxes}>
        {box && (
          <form onSubmit={done} className="text-sm" data-hours-box={box.ref ? "change" : "new"}>
            {box.pickDay ? (
              <label className="block">
                {sentences.hours.day}
                <select name="day" value={box.day} className={field} onChange={(event) => setBox({ ...box, day: event.target.value, scope: fixedScope(event.target.value, null) ?? "usual", weekdays: [weekdayOfDay(event.target.value)], problem: null })}>
                  {days.filter(canChange).map((one) => (
                    <option key={one} value={one}>
                      {dayHeadSaid(one, null, inWords)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="font-semibold">{dayHeadSaid(box.day, null, inWords)}</p>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label>
                {sentences.hours.from}
                <input name="from" type="time" required value={box.from} className={field} onChange={(event) => setBox({ ...box, from: event.target.value, problem: null })} />
              </label>
              <label>
                {sentences.hours.to}
                <input name="to" type="time" required value={box.to} className={field} onChange={(event) => setBox({ ...box, to: event.target.value, problem: null })} />
              </label>
            </div>
            <p className="mt-1 opacity-70">{sentences.hours.midnight}</p>
            {boxFixed === null ? (
              <fieldset className="mt-3">
                <legend className="font-semibold">{sentences.words.repeat}</legend>
                {/* A block that is there: only this date stands first and is chosen first, then some weeks, then every week (plans/190). */}
                {box.ref && onlyChoice}
                {box.ref && weeksFit >= 2 && (
                  <label className="flex min-h-11 flex-wrap items-center gap-2" data-hours-weeks>
                    <input type="radio" name="scope" value="weeks" checked={box.scope === "weeks"} onChange={() => setBox({ ...box, scope: "weeks", problem: null })} />
                    {/* "For [3] weeks": the sentence is cut where its number stands, so another language can put the number elsewhere. */}
                    {partsOf(sentences.words.forWeeks).map((part, index) =>
                      typeof part === "string" ? (
                        <span key={index}>{part.trim()}</span>
                      ) : (
                        <input
                          key={index}
                          // Plain digits, brought between 2 and what fits when she leaves the field: a number field's own limits would hold "Done" back also while another choice is chosen.
                          type="text"
                          name="weeks"
                          inputMode="numeric"
                          maxLength={3}
                          aria-label={sentences.words.weeksNumber}
                          value={box.weeks}
                          className="w-18 rounded border border-neutral-400 bg-transparent px-3 py-2"
                          // A press in the field or a typed number chooses "For … weeks"; walking through the field with the Tab key does not.
                          onClick={() => box.scope !== "weeks" && setBox({ ...box, scope: "weeks", problem: null })}
                          onChange={(event) => setBox({ ...box, scope: "weeks", weeks: event.target.value.replace(/\D/g, ""), problem: null })}
                          onBlur={() => setBox((was) => was && { ...was, weeks: String(weeksOf(was.weeks)) })}
                        />
                      ),
                    )}
                  </label>
                )}
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="scope" value="usual" checked={box.scope === "usual"} onChange={() => setBox({ ...box, scope: "usual", problem: null })} />
                  {box.ref ? everyWords(weekdayOfDay(box.day), inWords) : sentences.words.everyWeek}
                </label>
                {/* A new block for every week: the same hours on several days in one go, a tick for each day (plans/75-easier-to-use.md, Part 5a). */}
                {box.ref === null && box.scope === "usual" && (
                  <fieldset className="ms-6 flex flex-wrap gap-x-4">
                    <legend className="sr-only">{sentences.words.alsoOn}</legend>
                    {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                      <label key={weekday} className="flex min-h-11 items-center gap-2">
                        <input
                          type="checkbox"
                          name="weekday"
                          value={weekday}
                          aria-label={weekdaySaid(weekday, "long", sentences.language)}
                          checked={box.weekdays.includes(weekday)}
                          onChange={(event) => setBox({ ...box, weekdays: event.target.checked ? [...box.weekdays, weekday] : box.weekdays.filter((one) => one !== weekday), problem: null })}
                        />
                        {weekdaySaid(weekday, "short", sentences.language)}
                      </label>
                    ))}
                  </fieldset>
                )}
                {!box.ref && onlyChoice}
              </fieldset>
            ) : (
              <p className="mt-3 opacity-80">{boxFixed === "date" ? sentences.words.ownNote : sentences.words.farNote}</p>
            )}
            {/* Who can book these hours: one of two, so radio buttons (the founder, 14 December 2026). What "Members only" means is said once it is chosen. */}
            {forMembers && (
              <fieldset className="mt-3" data-hours-who>
                <legend className="font-semibold">{sentences.words.whoTitle}</legend>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="membersOnly" value="0" checked={!box.membersOnly} onChange={() => setBox({ ...box, membersOnly: false, problem: null })} />
                  {sentences.words.everyone}
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="membersOnly" value="1" checked={box.membersOnly} onChange={() => setBox({ ...box, membersOnly: true, problem: null })} />
                  {sentences.hours.membersOnly}
                </label>
                {/* (Only for every week: hours for one date do not count toward the room she has for members, so the sentence would not be true there.) */}
                {box.membersOnly && box.scope === "usual" && <p className="opacity-70">{sentences.membersHint}</p>}
              </fieldset>
            )}
            {box.problem && (
              <p role="alert" className="mt-3 rounded border border-red-600 p-3" data-hours-problem>
                {box.problem}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="submit" className={warm.button} data-hours-done>
                {sentences.words.done}
              </button>
              {box.ref && (
                <button type="button" className={plainButton} onClick={() => change(null)} data-hours-remove>
                  {sentences.remove}
                </button>
              )}
            </div>
          </form>
        )}
        {!box && dayBox && dayShown && (
          <div className="text-sm" data-hours-day-box={dayBox}>
            <p>{dayShown.own ? (dayShown.blocks.length === 0 ? sentences.words.isClosed : sentences.words.hasOwn) : sentences.words.followsUsual}</p>
            {dayShown.blocks.length > 0 && (
              <ul className="mt-2 list-disc ps-5">
                {dayShown.blocks.map((block) => (
                  <li key={refKey(block.ref)}>{listedWords(block, inWords)}</li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={plainButton} onClick={() => openBox(dayBox, null, { startMinute: 540, endMinute: 600, membersOnly: startMembers })} data-hours-day-add>
                {sentences.hours.addHours}
              </button>
              {dayShown.own && (
                <button
                  type="button"
                  className={plainButton}
                  onClick={() => {
                    setDraft(backToUsual(saved, draft, dayBox));
                    closeBoxes();
                  }}
                  data-hours-usual
                >
                  {sentences.words.backToUsual}
                </button>
              )}
              {dayBox <= last && dayShown.blocks.length > 0 && (
                <button
                  type="button"
                  className={plainButton}
                  onClick={() => {
                    setDraft(closeDate(saved, draft, dayBox));
                    closeBoxes();
                  }}
                  data-hours-close-date
                >
                  {sentences.words.closeDate}
                </button>
              )}
            </div>
          </div>
        )}
      </CalendarBox>
    </div>
  );
}

function Key({ look, words, style }: { look: string; words: string; style?: CSSProperties }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`inline-block size-3 ${look}`} style={style} />
      {words}
    </span>
  );
}

/**
 * The step in which she chooses for her members, when the usual week she is saving is shorter and they no longer
 * fit, or an invitation would be taken back. Nothing has been saved when it is shown. Every sentence comes from the
 * server as finished words (`cutAnswer`), the same the phone app is sent; her choices go back with the set she
 * painted and the mark of what she was shown.
 *
 * Those sentences (`ask`) are the step's own, in the reader's language (plans/171, part 3, piece 3n), what a screen
 * reader says of the list of smaller times among them. The calendar's one here, "Saving…", comes from `sentences`.
 *
 * The step for dates she took off (plans/191, rule 2; `ask.kind` "dates") is drawn with the same parts: the lines say
 * how many hours to add between which dates, "Back to calendar" stands right under them (what she painted is still
 * there), each member has "Keep" and "Pause on January 10", and the box of a member she pauses holds a field for her
 * message to that member (it goes when she picks "Keep"; what she typed is still there if she picks "Pause" again).
 */
function MemberStep({
  sentences,
  ask,
  picks,
  onPick,
  notes,
  onNote,
  pending,
  said,
  onSave,
  onCancel,
}: {
  sentences: HoursGridSaid;
  ask: AppCalendarCut;
  picks: Record<string, MemberPick>;
  onPick: (membershipId: string, pick: MemberPick) => void;
  notes: Record<string, string>;
  onNote: (membershipId: string, note: string) => void;
  pending: boolean;
  said: Said | null;
  onSave: () => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // It takes the calendar's place: its heading takes the keyboard, and is brought into sight.
  useEffect(() => heading.current?.focus(), []);
  const dates = ask.kind === "dates";
  const back = (
    <button type="button" className={dates ? "mt-4 inline-flex min-h-11 items-center rounded border border-neutral-400 px-4 font-medium" : "inline-flex min-h-11 items-center underline underline-offset-2"} disabled={pending} onClick={onCancel} data-hours-cut-cancel>
      {ask.cancel}
    </button>
  );
  return (
    <section className="mt-4 rounded border border-neutral-400 p-4 text-sm" data-hours-cut={dates ? "dates" : "week"}>
      <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
        {ask.title}
      </h2>
      <p className="mt-3">{ask.change}</p>
      <ul className="mt-3 list-disc space-y-2 ps-5">
        {ask.lines.map((line, index) => (
          <li key={index}>{(index === 0 && !ask.plain) || dates ? <strong>{line}</strong> : line}</li>
        ))}
      </ul>
      {/* Told first that she can add hours, and how many: the way back to her calendar stands before the choices. */}
      {dates && back}
      {/* Every member still fits: nothing to choose, and each is sent back as kept. */}
      {!ask.plain && <h3 className="mt-5 font-semibold">{ask.heading}</h3>}
      {!ask.plain && ask.intro !== "" && <p className="mt-1 opacity-70">{ask.intro}</p>}
      {ask.plain ? null : ask.none ? (
        <p className="mt-3">{ask.none}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {ask.members.map((member) => {
            const pick = picks[member.membershipId];
            const name = `choice:${member.membershipId}`;
            return (
              <li key={member.membershipId} className="rounded border border-neutral-400 p-3" data-hours-member={member.membershipId}>
                <p className="font-medium" id={`member-words:${member.membershipId}`}>
                  {member.words}
                </p>
                {member.notes.map((note) => (
                  <p key={note} className="mt-1 opacity-80">
                    {note}
                  </p>
                ))}
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <label className="flex min-h-11 items-center gap-2">
                    <input type="radio" name={name} value="keep" disabled={pending} checked={pick.choice === "keep"} onChange={() => onPick(member.membershipId, { ...pick, choice: "keep" })} /> {member.keep}
                  </label>
                  {member.less && (
                    <label className="flex min-h-11 flex-wrap items-center gap-2">
                      <input type="radio" name={name} value="less" disabled={pending} checked={pick.choice === "less"} onChange={() => onPick(member.membershipId, { ...pick, choice: "less" })} /> {member.less.label}
                      <select value={pick.minutes} disabled={pending} aria-label={member.less.named} className="rounded border border-neutral-400 bg-transparent px-2 py-1" onChange={(event) => onPick(member.membershipId, { choice: "less", minutes: Number(event.target.value) })}>
                        {member.less.choices.map((choice) => (
                          <option key={choice.value} value={choice.value}>
                            {choice.words}
                          </option>
                        ))}
                      </select>
                      {member.less.tail}
                    </label>
                  )}
                  <label className="flex min-h-11 items-center gap-2">
                    <input type="radio" name={name} value="pause" disabled={pending} checked={pick.choice === "pause"} onChange={() => onPick(member.membershipId, { ...pick, choice: "pause" })} /> {member.pause}
                  </label>
                </div>
                {ask.message && pick.choice === "pause" && (
                  <label className="mt-2 block">
                    <span className="font-medium">{ask.message.label}</span>
                    <textarea rows={2} dir="auto" className="mt-1 block w-full rounded border border-neutral-400 bg-transparent px-3 py-2" maxLength={ask.message.most} value={notes[member.membershipId] ?? ""} disabled={pending} onChange={(event) => onNote(member.membershipId, event.target.value)} aria-describedby={`member-words:${member.membershipId}`} data-hours-cut-note={member.membershipId} />
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!ask.plain && ask.after.length > 0 && (
        <ul className="mt-4 list-disc space-y-1 ps-5 opacity-80">
          {ask.after.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <SaidLine said={said} />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="rounded bg-blue-600 px-4 py-2 font-medium text-white" disabled={pending} onClick={onSave} data-hours-cut-save>
          {pending ? sentences.saving : ask.save}
        </button>
        {!dates && back}
      </div>
    </section>
  );
}
