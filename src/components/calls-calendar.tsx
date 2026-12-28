"use client";

import Link from "next/link";
import { Fragment, type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BAR_ROOM } from "@/components/bar-room";
import { CalendarBox } from "@/components/calendar-box";
import { callAddress, CallPhoto, CallRow, CallWords, type ListedCall } from "@/components/call-row";
import { lanePlace } from "@/components/from-start";
import { LocalTime } from "@/components/local-time";
import { useDateLocale } from "@/components/page-language";
import { type Ask, CALENDAR, EMPTY_GRID, type KeptBlock, type OwnAsk, daysInView, dayToMoveTo, firstMinuteShown, hostedTotal, hoursToDraw, inLanes, lineIn, linesIn, segmentsOf } from "@/lib/home/calendar";
import { type HomeCalendarSaid, callBlockSaid, callTitle, dayHeading, ownBlockSaid, ownLineSaid } from "@/lib/home/home-calendar-words";
import { type DatedHostSentence, type HostCalendarSaid, askBlockSaid, askSaid, askTitleSaid, earnedBlockParts, earnedCallSaid, earnedSaidName, insideHostSaid, keptLineSaid, keptSaid, reminderSaid, reminderSaidName, weekLine } from "@/lib/home/host-calendar-words";
import { HOME_WORDS, minutesSaid } from "@/lib/home/home-words";
import { dayAfter, dayOf } from "@/lib/home/rules";
import { say } from "@/lib/home/say";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { weekInfoOf, weekStartFor } from "@/lib/home/week-start";
import { removeDatedNoteAction } from "@/app/contacts/actions";
import { type Reminder, reminderMark } from "@/lib/home/check-in";
import type { DayNote } from "@/lib/people/note-rules";
import { ReminderBell, ReminderForm, ReminderShown } from "./reminder-box";
import { useReminderSaid } from "./reminder-said";
import { warm } from "./warm-ui";

const never = () => () => {};
/** Wide enough for seven days side by side. Narrower, three. */
const WIDE = "(min-width: 720px)";
const watchWidth = (changed: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
};

/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plain = (day: string) => new Date(`${day}T12:00:00Z`);
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
/** The three looks a call can have, each named in the key under the calendar. */
const lookOf = (call: ListedCall) => (call.finished ? "finished" : call.hosting ? "hosting" : "booked");
/** How many hours are in sight at least: the hours stand in a window which scrolls inside itself (plans/75-easier-to-use.md, part 8). It is taller where the screen has room. */
const HOURS_IN_SIGHT = 8;
/**
 * How tall the window of hours may be: as tall as the screen, less this much for what stands over it (the month, the
 * arrows, "Calendar / List" and the day names), and never less than the hours above. So on a laptop about twelve hours
 * are in sight, and a usual week (9 AM to 6 PM) is in sight whole and scrolls nowhere.
 */
const WINDOW_AT_MOST = `max(${HOURS_IN_SIGHT * CALENDAR.hourPixels}px, calc(100dvh - 14rem))`;
/** Every block in the hours: a call, a time asked for, her own request, a kept time. */
const BLOCKS = "[data-calendar-call],[data-calendar-ask],[data-calendar-own],[data-calendar-kept]";
/** Two presses on the same day within this long are the "two quick presses" that open a new reminder (plans/159). */
const QUICK_PRESSES_MS = 450;
/** A block is out of sight while less than this many pixels of it, one line of its words, are inside the window. */
const IN_SIGHT = 12;

/** The blocks out of sight in the window of hours: those above what is shown ("earlier") and those below it ("later"). */
function outOfSight(box: HTMLElement): { earlier: HTMLElement[]; later: HTMLElement[] } {
  const frame = box.getBoundingClientRect();
  const earlier: HTMLElement[] = [];
  const later: HTMLElement[] = [];
  for (const block of box.querySelectorAll<HTMLElement>(BLOCKS)) {
    const own = block.getBoundingClientRect();
    if (own.bottom < frame.top + IN_SIGHT) earlier.push(block);
    else if (own.top > frame.bottom - IN_SIGHT) later.push(block);
  }
  return { earlier, later };
}

/**
 * "My calendar" on the home page (plans/43-calendar-on-the-home-page.md): the days across, the
 * hours down, and a block for every call at its time. The calls this person hosts, the calls they
 * booked, and the calls that are over (with what a hosted one earned) each have their look, named
 * in words under the calendar, each only while a call of that kind is in view. A time people have
 * asked her for and she has not answered is a block in the colour of the Accept button, with bold white
 * words, "2 requests": the one thing on the calendar that waits for her. A line says what the calls she hosts in these days
 * earned and are still to bring ("scheduled"), and everything she has earned as a host (plans/95-calendar-week-line.md).
 *
 * A press on any block opens a box in the middle of the screen, over the calendar, and she stays where
 * she is (plans/93-calendar-pop-up.md; the founder, 7 December 2026: the requests page was "a different
 * page", and the row under the calendar had to be scrolled to). For a time asked for it holds the people
 * who asked, with Accept, Decline and "Propose another time", drawn on the server by the list of
 * requests' own piece and handed in ready (`askBoxes`, by the time asked for). For a call it holds what
 * its row says and one button to its page; for her own request, a note, or a kept time, the same in
 * small. The answer to a request comes back to the same days, and its sentence (`notice`) is said in the
 * box while people are left for that time, and over the days once the box has closed. `noticeKey` tells
 * one answer from the next: a box opened after an answer does not say that answer again.
 *
 * The hours stand in a window that scrolls inside itself, under the day names, which stay where they are
 * (plans/75-easier-to-use.md, part 8): one call at night no longer makes the page two screens long. The window is as
 * tall as the screen has room for (eight hours at least), and a usual week is in sight whole. It opens with the first
 * call of the days in view at the top, in every week; and when calls are out of sight, a small note at its upper or
 * lower edge says how many, "2 later", and a press on it shows them (the founder, 6 December 2026: what was lower
 * down was easy to miss). A block's words
 * are at its top, and take as many lines as the block is tall: a tall, narrow block (three things at once) says
 * them over several lines, not "10:…". The part of a call that began the day before says which day and when it
 * began: "Wed 10:15 PM Ben". (The red line for "now" of plan 43 was
 * taken out with that part, as the founder decided.)
 *
 * A request this person sent herself and that is still alive (plans/69-home-page-in-order.md,
 * choices F and F3) is a dashed block, "Request: Maria" (the founder, 16 December 2026; before: "Asked: Maria"); its box says how it stands. Such a request is
 * also in the list view. What can be done with it ("Cancel request", "Finish") is in the list "My requests" over
 * the calendar (plans/141-requests-on-the-home-page.md), which holds the requests of every day.
 *
 * A note a host wrote for a day about one customer (plans/69, decision 3 and choice G) sits in a thin row at the
 * top of its day and says only "Note: Sam": creators often show their screen. Its text, and "Remove", are in its
 * box (in the list view, under its day). A note's day is a plain day, so it is under that day in every time zone.
 *
 * A reminder of her own (plans/159-reminders-on-the-calendar.md) is a thin yellow mark with a bell in that same row:
 * "Sam", "Sam +1", or the bell alone when it is about nobody. Never her words, for the same reason. Its box has the
 * day, her words, the names and a small grey "Remove". A host makes one with two quick presses on a day that is
 * today or later (its name, or anywhere in its column that is not a block), or with the small "+" beside the
 * arrows: both open the box "Reminder" (`remind`; nobody else has either).
 *
 * A time she is keeping for one person, a time she proposed in place of a request included (plans/69, choice H), is
 * a dotted block, "Kept: Ben", so a slot she is holding never looks free. Its box leads to her calendar page, where
 * she can remove it.
 *
 * When the days in view hold nothing of all this (no call, no request either way, no kept time, no note), a short grid
 * is drawn (plans/76-empty-week-grid.md): the day names, the hours from 9 AM to 5 PM in lower rows, today's column
 * lightly shaded, and in the middle a small box, "Nothing booked this week", with the button "Find a host" (`findHost`);
 * a host who has a link to share reads only the words (her one "Share my link" is under her numbers, plans/161, part 5). The box is left out for someone
 * with a call coming on a day that is not in view (`callComing`, plans/141). It is all in sight, so it has no
 * window that scrolls; and no key under it.
 *
 * Seven days in a wide window, three in a narrow one (the calendar's own width follows the window's). The arrows are links: the day is in the
 * page's address, so the back button works and the page's own refresh stays where it is.
 *
 * The server cannot know the viewer's time zone, the first day of their week or the width of
 * their screen, so it sends the calls of the days around the day asked for and everything is laid
 * out here, once the page runs in the browser. Until then the plain list of the calls that are
 * not over is shown, so a call is never put under a wrong day.
 *
 * It draws what it is given and decides nothing about who may see what: each call arrives with
 * exactly the words and numbers for the person looking. Which block is chosen is remembered by its
 * id only, so what the box shows is always what the server sent last; and when the server no longer
 * sends it (the request was answered, the note removed), the box closes.
 *
 * `said`: the calendar's own sentences as the page says them to its reader (plans/171, piece 2d). The names of days
 * and months, the hours and every clock time follow the page's language too, and so does the day a week starts on
 * (an English page: the browser's own day, as before).
 *
 * `host`: what only a host reads here, as the page says it to her (plans/171, part 3, piece 3s; the area
 * "host-calendar"): the times people asked her for, the times she keeps, her notes, the mark of a reminder, what a
 * call earned, and the line of the week's money. A day or a clock time inside one of those sentences is written
 * in the sentence's language: the American way while the sentence still waits in English on a page of another
 * language. The people who asked for a time, with their buttons, are the list of requests' own box, drawn on the
 * server in her language; the box of a reminder says its own words (the area "reminders").
 */
export function CallsCalendar({
  said,
  host,
  calls: given,
  asks,
  askBoxes,
  own,
  notes,
  reminders,
  remind,
  kept,
  serverNow,
  day,
  nextId,
  cut,
  allTimeCents,
  allTimeText,
  currency,
  findHost,
  callComing,
  notice,
  noticeKey,
}: {
  said: HomeCalendarSaid;
  host: HostCalendarSaid;
  /** This person has a call that is not over, on whatever day: then the days in view are never said to mean "nothing booked" (plans/141). */
  callComing: boolean;
  calls: ListedCall[];
  asks: Ask[];
  /** The people who asked for each time on the calendar, drawn on the server with Accept and Decline: by the time asked for, as `asks` writes it. */
  askBoxes: Record<string, ReactNode>;
  own: OwnAsk[];
  notes: DayNote[];
  /** Her reminders of the days around the day in view (plans/159). */
  reminders: Reminder[];
  /** She can make a reminder here, and for whom the calendar was drawn: a host. Null for everybody else. */
  remind: { hostId: string } | null;
  kept: KeptBlock[];
  serverNow: string;
  day: string | null;
  /** The call whose card is shown above, if one is. */
  nextId: string | null;
  cut: boolean;
  /** Everything she has earned as a host, in cents: "All time" in the line over the calendar (plans/95-calendar-week-line.md). Nothing for someone who never hosted. Her US dollars alone (plans/182, part 12). */
  allTimeCents: number;
  /** The same already written, only for a host who earned in another money too: every money's sum, "$80.00 + A$40.00" (`allTimeHanded`). The line says it in place of the number. */
  allTimeText?: string;
  /** The money of her price today: of two moneys in the line over the days, it stands first. None for someone who is no host. */
  currency?: string | null;
  /** The full address of her own page, for a host who has a link to share; null for everybody else. */
  /** Whether the box of an empty week has the button "Find a host": not for a host with a page to share, whose box says only "Nothing booked this week". */
  findHost: boolean;
  /** What the server said about an answer given from the calendar, or about a note removed from it. */
  notice: string | null;
  /** Which answer `notice` belongs to: another one for every answer. */
  noticeKey: string | null;
}) {
  // Dates and clock times follow the language of the page (plans/171, part 2, rule 7): the browser's own way in English.
  const locale = useDateLocale();
  const { language, calendar: words } = said;
  const hostWords = host.words;
  // The heading of a reminder's box and "New reminder" are her reminders' own words (the area "reminders"), which the page says once for its parts in the browser.
  const remindWords = useReminderSaid().words;
  // How a day or a clock time is written INSIDE one of a host's sentences: the page's way, or the American way while
  // that sentence still waits in English on a page of another language, so that no label is half one language and
  // half another.
  const writtenIn = (name: DatedHostSentence) => (insideHostSaid(hostWords, name, language) === language ? locale : "en-US");
  const zone = useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  // The block that was pressed, by its id (a time asked for and a kept time with a word in front, so no two kinds can
  // share one), which answer the page had said last at that moment, and whether an answer was sent from this box since:
  // the box says only the answer to what was sent from it. (An answer still on its way when she closes one box and
  // opens another is not said in that other box.)
  const [pressed, setPressed] = useState<{ id: string; said: string | null; answered: boolean } | null>(null);
  const chosen = pressed?.id ?? null;
  const choose = (id: string | null) => setPressed(id === null ? null : { id, said: noticeKey, answered: false });
  // A press on a block: the block takes the keyboard first, so the keyboard comes back to it when the box closes. (Safari on a Mac does not give a pressed button the keyboard by itself.)
  const press = (id: string) => (event: MouseEvent<HTMLElement>) => {
    event.currentTarget.focus({ preventScroll: true });
    choose(id);
  };
  const [view, setView] = useState<"calendar" | "list">("calendar");
  // The last press on a day that was on no block: a second one on the same day, soon after, opens a new reminder.
  const lastPress = useRef<{ day: string; at: number } | null>(null);
  // An answer given from the box came back while the page had moved to its top: the sentence over the days is brought
  // into view, so she is where she was. (Not when the page is first drawn: a reload leaves the page where the browser puts it.)
  // And where the box is still open and says the answer itself, that sentence is brought into view inside the box: in
  // a long box she may be far down it, at the form she just sent.
  const noticeLine = useRef<HTMLParagraphElement>(null);
  const saidInBox = useRef<HTMLParagraphElement>(null);
  const saidBefore = useRef(noticeKey);
  useEffect(() => {
    if (saidBefore.current === noticeKey) return;
    saidBefore.current = noticeKey;
    noticeLine.current?.scrollIntoView({ block: "center" });
    saidInBox.current?.scrollIntoView({ block: "nearest" });
  }, [noticeKey]);
  // The details of the next call are in the card above, once: its row here goes without them, in the plain list, under
  // the calendar when it is tapped, and in the list view alike. (Only while the card is shown: then `nextId` is set.)
  const calls = nextId ? given.map((call) => (call.id === nextId ? { ...call, about: undefined } : call)) : given;

  if (!zone || wide === null) {
    const coming = calls.filter((call) => !call.finished);
    return (
      <>
        {/* An answer given from the calendar is said here too: before the calendar is drawn, and in a browser in which it never is. */}
        {notice && (
          <p role="status" className="mb-3 rounded border border-neutral-400 p-3 text-sm" data-calendar-notice>
            {notice}
          </p>
        )}
        <ul data-days="plain">
          {rowsInOrder(coming, own).map((row) => (row.call ? <CallRow key={row.call.id} call={row.call} timeOnly={false} said={said} /> : <OwnAskRow key={row.ask.id} ask={row.ask} timeOnly={false} words={words} />))}
        </ul>
        {/* This list is only the coming days: the page loads the calls around the day in view, not every call. It is said
            here, for the moment before the calendar is drawn, and for a browser in which it never is. */}
        <p className="mt-2 text-sm text-[#57534e]" data-days-note>
          {coming.length > 0 ? words.soonWithCalls : words.soon}
        </p>
      </>
    );
  }

  const columns = wide ? 7 : 3;
  const today = dayOf(new Date(serverNow), zone);
  const shown = day ?? today;
  // The day a week starts on (plans/171, piece 2e's rule): the browser's own on an English page and on a page in the
  // browser's language, and the custom of the page's language where the browser speaks another.
  const days = daysInView(shown, columns, weekStartFor(language, navigator.language, weekInfoOf(navigator.language)));
  const segments = segmentsOf(
    calls.map((call) => ({ call, startsAt: new Date(call.startsAt), endsAt: new Date(call.endsAt) })),
    days,
    zone,
  );
  // The times people have asked her for and she has not answered: a block each, with how many asked.
  const askSegments = segmentsOf(
    asks.map((ask) => ({ ask, startsAt: new Date(ask.startsAt), endsAt: new Date(ask.endsAt) })),
    days,
    zone,
  );
  // The requests she sent herself that are still alive: a block each.
  const ownSegments = segmentsOf(
    own.map((ask) => ({ ask, startsAt: new Date(ask.startsAt), endsAt: new Date(ask.endsAt) })),
    days,
    zone,
  );
  // The times she is keeping for one person each: a block each.
  const keptSegments = segmentsOf(
    kept.map((one) => ({ kept: one, startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })),
    days,
    zone,
  );
  // Calls, asked-for times, her own requests and her kept times together, so two that would cover each other stand side by side.
  const pieces: Array<{ day: string; from: number; to: number; call: ListedCall | null; ask: Ask | null; own: OwnAsk | null; kept: KeptBlock | null }> = [
    ...segments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: segment.call.call, ask: null, own: null, kept: null })),
    ...askSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: segment.call.ask, own: null, kept: null })),
    ...ownSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: null, own: segment.call.ask, kept: null })),
    ...keptSegments.map((segment) => ({ day: segment.day, from: segment.from, to: segment.to, call: null, ask: null, own: null, kept: segment.call.kept })),
  ];
  // Her dated notes of the days in view. A note's day is a plain day: it is matched as it is, never through a time zone.
  const notesInView = notes.filter((note) => days.includes(note.day));
  // Her reminders of the days in view, plain days too.
  const remindersInView = reminders.filter((reminder) => days.includes(reminder.day));
  // Nothing of anything the calendar shows is in these days: then the short grid is drawn (plans/76-empty-week-grid.md).
  const empty = pieces.length === 0 && notesInView.length === 0 && remindersInView.length === 0;
  const hours = empty ? EMPTY_GRID.hours : hoursToDraw(pieces);
  const hourPixels = empty ? EMPTY_GRID.hourPixels : CALENDAR.hourPixels;
  const height = (hours.to - hours.from) * hourPixels;
  // Where the window of hours opens: with the first thing of these days, by the clock, at the top (half an hour of room
  // over it), in this week as in any other. So what is out of sight when the calendar opens is below, where a note
  // names it. (The window itself stops at the first and last hour drawn.)
  const opensAtMinute = firstMinuteShown([...segments, ...askSegments, ...ownSegments, ...keptSegments].map((segment) => ({ from: segment.from, began: dayOf(segment.call.startsAt, zone) === segment.day })));
  const opensAt = Math.max(0, ((opensAtMinute - hours.from * 60) / 60) * CALENDAR.hourPixels);
  const acrossDays = { gridTemplateColumns: `2.75rem repeat(${columns}, minmax(0, 1fr))` };
  // The hours stand in the window that scrolls; the short grid of days that hold nothing stands in a plain box.
  const Hours = empty ? ShortHours : HoursWindow;
  // The first of the days in view that each call has a part in: where the list puts it.
  const firstDayOf = new Map<string, string>();
  for (const segment of [...segments].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))) if (!firstDayOf.has(segment.call.call.id)) firstDayOf.set(segment.call.call.id, segment.day);
  const inView = calls.filter((call) => firstDayOf.has(call.id));
  // The box a press opens holds what she is told about the customer also for her next call (plans/164-we-talked.md,
  // rule 6): its row in a list goes without, because the card above has it; the box is where she looks before a call.
  const chosenInView = inView.find((call) => call.id === chosen) ?? null;
  const chosenCall = chosenInView && (given.find((call) => call.id === chosenInView.id) ?? chosenInView);
  const chosenAsk = asks.find((ask) => `ask:${ask.startsAt}` === chosen) ?? null;
  const chosenKept = kept.find((time) => `kept:${time.id}` === chosen) ?? null;
  // Her own requests the same way: the first day in view each has a part in. (One with no part in these days is in "My requests", over the calendar.)
  const firstDayOfOwn = new Map<string, string>();
  for (const segment of [...ownSegments].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))) if (!firstDayOfOwn.has(segment.call.ask.id)) firstDayOfOwn.set(segment.call.ask.id, segment.day);
  const ownInView = own.filter((ask) => firstDayOfOwn.has(ask.id));
  const chosenOwn = ownInView.find((ask) => ask.id === chosen) ?? null;
  const chosenNote = notesInView.find((note) => note.id === chosen) ?? null;
  const chosenReminder = remindersInView.find((reminder) => `reminder:${reminder.id}` === chosen) ?? null;
  // The day a new reminder is being made for: the box "Reminder" is open (only ever for a host).
  const newFor = remind && chosen?.startsWith("new:") ? chosen.slice(4) : null;
  // Two quick presses on a day, today or later, that are on no block: a new reminder for that day. (A press on a
  // call or any other block is that block's own. Counted here, not by the browser's double click: on a phone two
  // quick taps would zoom, which the calendar switches off.)
  const dayPress = (one: string) => (event: MouseEvent<HTMLElement>) => {
    if (!remind || one < today || (event.target as HTMLElement).closest("button, a")) return;
    const was = lastPress.current;
    if (was && was.day === one && event.timeStamp - was.at < QUICK_PRESSES_MS) {
      lastPress.current = null;
      choose(`new:${one}`);
    } else lastPress.current = { day: one, at: event.timeStamp };
  };
  // The "+": for today when today is in view, else for the first day in view that has not passed, else for today.
  const dayForNew = days.includes(today) ? today : (days.find((one) => one > today) ?? today);
  // The key names a kind of call only when one is in view.
  const looks = new Set(inView.map(lookOf));
  // "Remove" comes back to the days that are in view now.
  const here = day ? `/?day=${day}` : "/";
  // The line over the calendar (plans/95): what the calls she hosts in these days earned and are still to bring, and
  // everything she has earned as a host. Nothing to say for someone who hosts none of them and never earned anything.
  // Each money is added up by itself (plans/182, part 12): a host with calls in two reads "$80.00 + A$40.00 earned".
  const line = weekLine(hostWords, hostedTotal(inView, currency), { days: columns, holdsToday: days.includes(today) }, allTimeText ?? allTimeCents, cut, language);
  const dayName = (one: string, long = false, written = locale) => plain(one).toLocaleDateString(written, { weekday: long ? "long" : "short", day: "numeric", ...(long ? { month: "long" } : {}), timeZone: "UTC" });
  // Made once for all the blocks: a week can hold hundreds.
  const hourAndMinute = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: zone });
  const clock = (iso: string) =>
    hourAndMinute
      .formatToParts(new Date(iso))
      .filter((part) => part.type !== "dayPeriod")
      .map((part) => part.value)
      .join("")
      .trim();
  // The words of a block, over as many lines as the block is tall; "…" only where they still do not fit. (One line: as before, cut at its end.)
  // A line is as tall as usual, or as the block has room for: the block of a 15-minute call is a little lower than a usual line.
  const inLines = (pixels: number, usualLine: number, inside: ReactNode) => {
    const linePixels = lineIn(pixels, usualLine);
    const lines = linesIn(pixels, linePixels);
    return lines === 1 ? (
      <span className="block overflow-hidden text-ellipsis" style={{ lineHeight: `${linePixels}px` }}>
        {inside}
      </span>
    ) : (
      <span className="overflow-hidden" style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, whiteSpace: "normal", overflowWrap: "anywhere", lineHeight: `${linePixels}px` }}>
        {inside}
      </span>
    );
  };
  const months = [...new Set([days[0], days[days.length - 1]].map((one) => plain(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
  // The first and the last of the days in view, "Nov 29 – Dec 5, 2026": the heading over days that hold nothing.
  const dates = `${plain(days[0]).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" })} – ${plain(days[days.length - 1]).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
  const look = (call: ListedCall) => (call.finished ? "bg-[#e7e5e4] text-[#44403c]" : call.hosting ? "bg-[#fed7aa] text-[#7c2d12]" : "bg-[#99f6e4] text-[#134e4a]");
  // The day a block starts on and its clock time, as a screen reader is told them: "Friday, November 20" and "2:00 PM".
  const startOf = (iso: string, written = locale) => ({ day: dayName(dayOf(new Date(iso), zone), true, written), time: new Date(iso).toLocaleTimeString(written, { hour: "numeric", minute: "2-digit" }) });
  const saidOf = (call: ListedCall) => {
    // What a call earned is said to its host alone: a finished call she hosted (the server sends it for no other).
    if (call.earned && call.hosting && call.finished) return earnedCallSaid(hostWords, said.row, call.earned, { ...startOf(call.startsAt, writtenIn(earnedSaidName(call.earned))), length: call.noLength ?? { minutes: call.minutes }, name: call.name }, language);
    const { day: startDay, time } = startOf(call.startsAt);
    return callBlockSaid(words, call, { day: startDay, time, length: call.noLength ?? ((inside) => minutesSaid(inside === language ? said.row : HOME_WORDS, call.minutes, inside)), name: call.name }, language);
  };
  // A dated note, opened: its day is written as the sentence over its text is.
  const noteShown = (note: DayNote) => <NoteShown note={note} head={say(hostWords.noteHead, { name: note.name, day: dayName(note.day, true, writtenIn("noteHead")) }, language)} remove={host.remove} back={here} />;
  // What the box holds: the block that was pressed, as the server sent it last. Once it is no longer sent, nothing, and
  // the box closes. (Only over the calendar: in the list a note unfolds under its day.)
  const onward = `${warm.button} inline-flex items-center`;
  const inBox: { title: string; body: ReactNode } | null =
    // A new reminder: over the calendar and over the list alike.
    // What a reminder's box holds (its form, her words, the names, "Remove") is said by the box itself, from the same words.
    newFor && remind
      ? { title: remindWords.reminder, body: <ReminderForm key={`${remind.hostId}:${newFor}`} hostId={remind.hostId} day={newFor} today={today} onSaved={() => choose(null)} /> }
      : view !== "calendar"
      ? null
      : chosenReminder
      ? { title: remindWords.reminder, body: <ReminderShown reminder={chosenReminder} dayWords={dayName(chosenReminder.day, true)} /> }
      : chosenAsk
        ? {
            title: askTitleSaid(hostWords, chosenAsk.count, language),
            body: (
              // (A form sent from inside this box is written down, whichever button sent it.)
              <div onSubmit={() => setPressed((was) => was && { ...was, answered: true })}>
                {/* An answer given from this box, while people are left for this time: said here. An earlier answer, or one given from another box, is not. */}
                {notice && pressed?.answered && pressed.said !== noticeKey && (
                  <p ref={saidInBox} role="status" className="mb-3 rounded border border-neutral-400 p-3 text-sm" data-calendar-said>
                    {notice}
                  </p>
                )}
                {askBoxes[chosenAsk.startsAt] ? (
                  // The list of requests' own box for this time. Its frame is the box around it.
                  // The people who asked, with Accept, Decline and "Propose another time": drawn on the server by the list of "Requests for calls", in her language, and handed in ready.
                  <ul className="[&>li]:rounded-none [&>li]:border-0 [&>li]:p-0">{askBoxes[chosenAsk.startsAt]}</ul>
                ) : (
                  <p className="text-sm">
                    <Link href="/host/requests" className="inline-flex min-h-11 items-center underline underline-offset-2">
                      {hostWords.answerOnPage}
                    </Link>
                  </p>
                )}
              </div>
            ),
          }
        : chosenCall
          ? {
              title: callTitle(words, chosenCall),
              body: (
                <div data-call={chosenCall.id}>
                  <div className="flex items-start gap-3">
                    <CallPhoto call={chosenCall} />
                    <CallWords call={chosenCall} timeOnly={false} page said={said} />
                  </div>
                  <p className="mt-4">
                    <Link href={callAddress(chosenCall)} className={onward}>
                      {chosenCall.finished ? words.seeDetails : said.row.openThisCall}
                    </Link>
                  </p>
                </div>
              ),
            }
          : chosenOwn
            ? {
                title: words.ownTitle,
                body: (
                  <div data-own-ask={chosenOwn.id}>
                    <p className="font-bold">
                      <LocalTime iso={chosenOwn.startsAt} /> · {chosenOwn.name}
                    </p>
                    {/* No link (plans/141): what can be done with a request is in "My requests", right over the calendar. */}
                    <p className="text-sm text-[#57534e]">{ownLineSaid(words, chosenOwn)}</p>
                  </div>
                ),
              }
            : chosenNote
              ? { title: hostWords.noteTitle, body: noteShown(chosenNote) }
              : chosenKept
                ? {
                    title: hostWords.keptTitle,
                    body: (
                      <div data-kept={chosenKept.id}>
                        <p className="font-bold">
                          <LocalTime iso={chosenKept.startsAt} /> · {chosenKept.name}
                        </p>
                        <p className="text-sm text-[#57534e]">{keptLineSaid(hostWords, Math.round((new Date(chosenKept.endsAt).getTime() - new Date(chosenKept.startsAt).getTime()) / 60_000), chosenKept.name, language)}</p>
                        <p className="mt-4">
                          <Link href="/host/calendar" className={onward}>
                            {hostWords.openHours}
                          </Link>
                        </p>
                      </div>
                    ),
                  }
                : null;
  const arrow = "inline-flex size-11 items-center justify-center rounded-full border border-[#d6d3d1] text-lg hover:bg-[#f5f5f4]";
  // Another view starts with nothing chosen: a note unfolded in the list does not open as a box over the calendar.
  const showAs = (one: "calendar" | "list") => {
    setView(one);
    choose(null);
  };
  const tab = (on: boolean) => `inline-flex min-h-11 items-center rounded-full px-4 text-sm ${on ? "bg-[#1c1917] font-semibold text-white" : "border border-[#d6d3d1]"}`;
  const noteButton = (note: DayNote, small: boolean) => (
    <button
      key={note.id}
      type="button"
      // In the calendar a press opens the note's box; in the list its text unfolds under its day, and folds again.
      {...(small ? { "aria-haspopup": "dialog" as const } : { "aria-pressed": chosen === note.id })}
      aria-label={say(hostWords.noteSaid, { name: note.name, day: dayName(note.day, true, writtenIn("noteSaid")) }, language)}
      onClick={small ? press(note.id) : () => choose(chosen === note.id ? null : note.id)}
      data-calendar-note={note.id}
      className={
        small
          ? "block w-full overflow-hidden rounded-md border border-[#a8a29e] bg-[#fafaf9] px-1 text-start text-[11px] leading-[14px] text-ellipsis whitespace-nowrap text-[#44403c] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]"
          : `inline-flex min-h-11 items-center underline underline-offset-2 ${chosen === note.id ? "font-bold" : ""}`
      }
      // The thin row sets the site's least size for a button aside, as the blocks below do; the list view has the full-size ones.
      style={small ? { minHeight: 0, minWidth: 0 } : undefined}
    >
      {say(hostWords.noteBlock, { name: firstName(note.name) }, language)}
    </button>
  );
  // A reminder of hers: the bell and whom it is about, never her words. In the calendar a thin yellow mark that opens
  // its box; in the list it unfolds under its day, as a note does.
  const reminderButton = (reminder: Reminder, small: boolean) => {
    const mark = reminderMark(reminder.people);
    const id = `reminder:${reminder.id}`;
    return (
      <button
        key={reminder.id}
        type="button"
        {...(small ? { "aria-haspopup": "dialog" as const } : { "aria-pressed": chosen === id })}
        aria-label={reminderSaid(hostWords, mark, dayName(reminder.day, true, writtenIn(reminderSaidName(mark))), language)}
        onClick={small ? press(id) : () => choose(chosen === id ? null : id)}
        data-calendar-reminder={reminder.id}
        className={
          small
            ? "flex w-full items-center gap-0.5 overflow-hidden rounded-md border border-[#fde047] bg-[#fef9c3] px-1 text-start text-[11px] leading-[14px] whitespace-nowrap text-[#713f12] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]"
            : `inline-flex min-h-11 items-center gap-1 underline underline-offset-2 ${chosen === id ? "font-bold" : ""}`
        }
        style={small ? { minHeight: 0, minWidth: 0 } : undefined}
      >
        <ReminderBell size={small ? 11 : 16} />
        <span className="overflow-hidden text-ellipsis">{mark || (small ? "" : remindWords.reminder)}</span>
      </button>
    );
  };

  return (
    <div data-calendar-days={days.join(",")} data-calendar-columns={columns}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold" aria-live="polite" data-calendar-heading>
          {/* Over days that hold nothing the heading names the first and the last day: their List view has no day names, so this is what shows that a press on an arrow did something (plans/76, choice H). */}
          {empty ? dates : months}
        </p>
        <div className="flex items-center gap-2">
          <Link href={`/?day=${dayToMoveTo(shown, columns, -1)}`} scroll={false} className={arrow} aria-label={columns === 7 ? words.weekBefore : words.threeBefore}>
            {/* The two signs point the way the days run: on a page written from the right the browser itself draws "‹" as "›", like a bracket, so nothing is turned by hand (plans/171, part 6, rule 3). */}
            <span>‹</span>
          </Link>
          <Link href="/" scroll={false} className="inline-flex min-h-11 items-center rounded-full border border-[#d6d3d1] px-4 text-sm hover:bg-[#f5f5f4]">
            {words.today}
          </Link>
          <Link href={`/?day=${dayToMoveTo(shown, columns, 1)}`} scroll={false} className={arrow} aria-label={columns === 7 ? words.weekAfter : words.threeAfter}>
            <span>›</span>
          </Link>
          {/* A new reminder, for a host (plans/159): the same box two quick presses on a day open. */}
          {remind && (
            <button type="button" onClick={() => choose(`new:${dayForNew}`)} className={arrow} aria-label={remindWords.add} aria-haspopup="dialog" data-reminder-add>
              +
            </button>
          )}
        </div>
      </div>
      {/* The line of what the calls she hosts earned and are still to bring is read by a host alone: one whole sentence for each thing it can say (the area "host-calendar"). */}
      {/* An amount that is nothing is never said (the founder, 7 December 2026): there is no sentence with "$0.00 earned". When not every call around these days could be loaded, the line says that the sums are of the ones that were. */}
      {line && (
        <p className="mt-1 text-sm text-[#57534e]" data-calendar-total>
          {line.days && <Stressed parts={line.days} />}
          {line.days && line.allTime && " · "}
          {line.allTime && <Stressed parts={line.allTime} />}
        </p>
      )}
      <div className="mt-3 flex gap-2" role="group" aria-label={words.showAs}>
        <button type="button" className={tab(view === "calendar")} aria-pressed={view === "calendar"} onClick={() => showAs("calendar")}>
          {words.calendar}
        </button>
        <button type="button" className={tab(view === "list")} aria-pressed={view === "list"} onClick={() => showAs("list")}>
          {words.list}
        </button>
      </div>
      {cut && <p className="mt-2 text-sm text-[#9a3412]">{say(words.cut, { most: CALENDAR.most }, language)}</p>}
      {/* What the server said about an answer given from the box: here, over the days, where she is looking. */}
      {notice && (
        <p ref={noticeLine} role="status" className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-calendar-notice>
          {notice}
        </p>
      )}

      {view === "calendar" && (
        <>
          {/* (For a host, two quick taps on a day make a reminder: they never zoom the page or select its words here.) */}
          <div className={`mt-3 text-xs ${remind ? "touch-manipulation select-none" : ""}`} data-calendar-grid>
            {/* The day names, and her notes, stay where they are while the hours scroll under them. Both boxes keep the same
                room for a scroll bar (`BAR_ROOM`), whether one is drawn or not, so every name stands exactly over its day. */}
            <div className={`grid overflow-hidden ${BAR_ROOM}`} style={acrossDays}>
              <div />
              {days.map((one) => (
                <div key={one} className={`border-b border-[#d6d3d1] px-0.5 pb-1 text-center ${one === today ? "font-bold text-[#9a3412]" : "text-[#57534e]"}`} onClick={dayPress(one)} data-calendar-day={one}>
                  {dayName(one)}
                </div>
              ))}
              {/* Her reminders and her notes for these days: a thin row over the hours, only when there is one. */}
              {(notesInView.length > 0 || remindersInView.length > 0) && (
                <>
                  <div />
                  {days.map((one) => (
                    <div key={one} className="flex min-w-0 flex-col gap-0.5 border-s border-[#e7e5e4] px-px py-1" onClick={dayPress(one)} data-calendar-notes={one}>
                      {remindersInView.filter((reminder) => reminder.day === one).map((reminder) => reminderButton(reminder, true))}
                      {notesInView.filter((note) => note.day === one).map((note) => noteButton(note, true))}
                    </div>
                  ))}
                </>
              )}
            </div>
            {/* Drawn anew for other days (the `key`), so the window opens anew for them. The short grid of days that hold nothing is all in sight and has no window. */}
            <Hours key={days.join(",")} opensAt={opensAt} from={hours.from} to={hours.to} words={words} language={language}>
              <div className="relative grid" style={acrossDays}>
                <div className="relative" style={{ height }} aria-hidden>
                  {Array.from({ length: hours.to - hours.from }, (_, index) => (
                    <span key={index} className="absolute end-1.5 -translate-y-1/2 text-[11px] text-[#78716c]" style={{ top: index * hourPixels }}>
                      {index === 0 ? "" : new Date(Date.UTC(2020, 0, 1, hours.from + index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                    </span>
                  ))}
                </div>
                {days.map((one) => (
                  <div
                    key={one}
                    className="relative border-s border-[#e7e5e4]"
                    // In the short grid today's column is lightly shaded: it says which day is today.
                    style={{ height, ...hourLines(hourPixels), ...(empty && one === today ? { backgroundColor: "#fff7ed" } : {}) }}
                    onClick={dayPress(one)}
                    data-calendar-column={one}
                  >
                    {inLanes(pieces.filter((piece) => piece.day === one)).map((segment) => {
                      const top = ((segment.from - hours.from * 60) / 60) * CALENDAR.hourPixels;
                      const tall = (Math.max(segment.to - segment.from, CALENDAR.leastMinutes) / 60) * CALENDAR.hourPixels;
                      // Three or more side by side: less room is left at the sides, so "10:15" stays whole in a block a third of the day wide.
                      const sides = segment.lanes > 2 ? "px-0.5 tracking-tight" : "px-1";
                      // (Its share of the day counts from the side the day starts on: the right on a page written from the right, plans/171, part 6, rule 4.)
                      const place = { minHeight: 0, minWidth: 0, top, height: tall - 1, ...lanePlace(segment.lane, segment.lanes) };
                      if (segment.ask) {
                        const ask = segment.ask;
                        const count = askBlockSaid(hostWords, ask.count, language);
                        return (
                          // A time people asked for: the one block that waits for her, in the colour of the Accept button, with bold white words. A press opens the people who asked, with Accept and Decline.
                          <button
                            key={`ask-${ask.startsAt}-${one}`}
                            type="button"
                            aria-haspopup="dialog"
                            // The day it starts on, also for the part of it that is drawn in the day after.
                            aria-label={askSaid(hostWords, { ...startOf(ask.startsAt, writtenIn("askSaid")), count: ask.count }, language)}
                            onClick={press(`ask:${ask.startsAt}`)}
                            data-calendar-ask={ask.count}
                            data-ask-at={ask.startsAt}
                            className={`absolute flex flex-col justify-start overflow-hidden rounded-md bg-[#c2410c] ${sides} text-start text-[11px] leading-[14px] font-bold whitespace-nowrap text-white hover:bg-[#9a3412] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]`}
                            style={place}
                          >
                            {inLines(tall - 1, 14, count)}
                          </button>
                        );
                      }
                      if (segment.kept) {
                        const time = segment.kept;
                        return (
                          // A time she is keeping for one person: a dotted block. Its box leads to her calendar page, where she can remove it.
                          <button
                            key={`kept-${time.id}-${one}`}
                            type="button"
                            aria-haspopup="dialog"
                            aria-label={keptSaid(hostWords, { ...startOf(time.startsAt, writtenIn("keptSaid")), name: time.name }, language)}
                            onClick={press(`kept:${time.id}`)}
                            data-calendar-kept={time.id}
                            className={`absolute flex flex-col justify-start overflow-hidden rounded-md border border-dotted border-[#9a3412] bg-[#fff7ed] ${sides} text-start text-[11px] leading-[12px] whitespace-nowrap text-[#7c2d12] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]`}
                            style={place}
                          >
                            {inLines(tall - 3, 12, say(hostWords.keptBlock, { name: firstName(time.name) }, language))}
                          </button>
                        );
                      }
                      if (segment.own) {
                        const ask = segment.own;
                        return (
                          // A request she sent herself: a dashed block. Its box says how it stands, and has the link to it.
                          <button
                            key={`own-${ask.id}-${one}`}
                            type="button"
                            aria-label={ownBlockSaid(words, ask, { ...startOf(ask.startsAt), name: ask.name }, language)}
                            aria-haspopup="dialog"
                            onClick={press(ask.id)}
                            data-calendar-own={ask.id}
                            // (A button puts its words in its middle by itself: `flex-col justify-start` keeps them at the top, as in the blocks that are links.)
                            className={`absolute flex flex-col justify-start overflow-hidden rounded-md border border-dashed border-[#0f766e] bg-white ${sides} text-start text-[11px] leading-[12px] whitespace-nowrap text-[#134e4a] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917]`}
                            style={place}
                          >
                            {inLines(tall - 3, 12, say(words.ownBlock, { name: firstName(ask.name) }, language))}
                          </button>
                        );
                      }
                      const call = segment.call!;
                      return (
                        <button
                          key={`${call.id}-${one}`}
                          type="button"
                          aria-label={saidOf(call)}
                          aria-haspopup="dialog"
                          onClick={press(call.id)}
                          data-calendar-call={call.id}
                          data-calendar-look={lookOf(call)}
                          className={`absolute flex flex-col justify-start overflow-hidden rounded-md ${sides} text-start text-[11px] leading-[14px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1c1917] ${look(call)}`}
                          // A block is as tall as its call is long and as wide as its share of the day, so the site's least
                          // size for a button is set aside (in `place`): the list beside the calendar has the full-size rows.
                          style={place}
                        >
                          {inLines(
                            tall - 1,
                            14,
                            // A finished call she hosted says what it earned, first, so it is what stays when the block is narrow.
                            call.earned ? (
                              <Stressed parts={earnedBlockParts(hostWords, call.earned, firstName(call.name), language)} />
                            ) : dayOf(new Date(call.startsAt), zone) === one ? (
                              <>
                                {clock(call.startsAt)} {firstName(call.name)}
                              </>
                            ) : (
                              // The part of a call that began the day before: which day and when it began, "Wed 10:15 PM Ben".
                              // (With a plain space before "PM": Safari and Firefox write one there at which a line cannot end.)
                              <>
                                {plain(dayOf(new Date(call.startsAt), zone)).toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })} {hourAndMinute.format(new Date(call.startsAt)).replace(/[\u202f\u00a0]/g, " ")} {firstName(call.name)}
                              </>
                            ),
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
                {/* The box in the middle of the short grid, over the hours and beside their names. (Placed by itself, so it takes no cell of the grid.) */}
                {/* Only for someone with no call coming at all (plans/141): with a call on a day that is not in view, "Nothing booked this week" would not be true, and the short grid is drawn without it. */}
                {empty && !callComing && (
                  // (Only the box itself takes a press: the days beside it stay pressable, for a new reminder.)
                  <div className="pointer-events-none absolute inset-y-0 end-0 start-11 flex items-center justify-center px-2">
                    <div className="pointer-events-auto max-w-full rounded-lg border border-[#d6d3d1] bg-white px-4 py-3 text-center text-sm shadow-sm" data-calendar-empty>
                      <p className="font-semibold">{words.nothingBooked}</p>
                      {findHost && (
                        <p className="mt-2">
                          <Link href="/search" className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-3 text-sm">
                            {said.findHost}
                          </Link>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Hours>
          </div>
          {!empty && (
            <>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#57534e]" data-calendar-key>
                {looks.has("hosting") && <Key look="bg-[#fed7aa]" words={words.keyHost} />}
                {looks.has("booked") && <Key look="bg-[#99f6e4]" words={words.keyBooked} />}
                {looks.has("finished") && <Key look="bg-[#e7e5e4]" words={words.finished} />}
                {/* (The two looks only a host has: a time people asked her for, and a time she keeps.) */}
                {askSegments.length > 0 && <Key look="bg-[#c2410c]" words={hostWords.keyAsk} />}
                {ownSegments.length > 0 && <Key look="border border-dashed border-[#0f766e] bg-white" words={words.keyOwn} />}
                {keptSegments.length > 0 && <Key look="border border-dotted border-[#9a3412] bg-[#fff7ed]" words={hostWords.keyKept} />}
              </p>
            </>
          )}
        </>
      )}
      {view === "list" && (
        <div className="mt-3" data-calendar-list>
          {inView.length === 0 && ownInView.length === 0 && notesInView.length === 0 && remindersInView.length === 0 && <p className="text-sm text-[#57534e]">{words.noCalls}</p>}
          {days.map((one) => {
            // A call that began the day before the first day in view is listed under that first day, with its own date.
            const starting = inView.filter((call) => firstDayOf.get(call.id) === one);
            const asked = ownInView.filter((ask) => firstDayOfOwn.get(ask.id) === one);
            const noted = notesInView.filter((note) => note.day === one);
            const reminded = remindersInView.filter((reminder) => reminder.day === one);
            if (starting.length === 0 && asked.length === 0 && noted.length === 0 && reminded.length === 0) return null;
            return (
              <section key={one} className="mt-4 first:mt-0">
                <h3 className="text-sm font-bold text-[#9a3412]">{dayHeading(words, one, today, dayAfter(today), dayName(one, true))}</h3>
                {/* Her reminders for the day, folded as in the calendar: her words appear when she taps one. */}
                {reminded.length > 0 && (
                  <div data-calendar-reminders={one}>
                    <p className="flex flex-wrap gap-x-4">{reminded.map((reminder) => reminderButton(reminder, false))}</p>
                    {chosenReminder && chosenReminder.day === one && <ReminderShown reminder={chosenReminder} dayWords={dayName(one, true)} />}
                  </div>
                )}
                {/* Her notes for the day, folded as in the calendar: the text appears when she taps one. */}
                {noted.length > 0 && (
                  <div data-calendar-notes={one}>
                    <p className="flex flex-wrap gap-x-4">{noted.map((note) => noteButton(note, false))}</p>
                    {chosenNote && chosenNote.day === one && noteShown(chosenNote)}
                  </div>
                )}
                <ul>
                  {rowsInOrder(starting, asked).map((row) =>
                    row.call ? (
                      <CallRow key={row.call.id} call={row.call} timeOnly={dayOf(new Date(row.call.startsAt), zone) === one} said={said} />
                    ) : (
                      <OwnAskRow key={row.ask.id} ask={row.ask} timeOnly={dayOf(new Date(row.ask.startsAt), zone) === one} words={words} />
                    ),
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {/* (A request of hers on a day that is not in view is in "My requests", over the calendar: plans/141.) */}
      <CalendarBox chosen={inBox ? (chosen ?? "") : ""} title={inBox?.title ?? ""} close={words.close} onClose={() => choose(null)}>
        {inBox?.body}
      </CalendarBox>
    </div>
  );
}

/** A sentence drawn in its parts: the stressed words in bold, wherever in the sentence a language puts them. (None of the calendar's sentences holds a moment.) */
function Stressed({ parts }: { parts: SentencePart[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? <Fragment key={at}>{part}</Fragment> : "bold" in part ? <strong key={at}>{part.bold}</strong> : null))}</>;
}

/** Calls and her own requests as one list of rows, by start time. (Both carry their start as the server wrote it, so the words compare as the moments do.) */
function rowsInOrder(calls: ListedCall[], asks: OwnAsk[]): Array<{ at: string; call: ListedCall; ask: null } | { at: string; call: null; ask: OwnAsk }> {
  return [...calls.map((call) => ({ at: call.startsAt, call, ask: null })), ...asks.map((ask) => ({ at: ask.startsAt, call: null, ask }))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** A request this person sent herself, as a row: when, whom she asked, how it stands, and the link to its page. */
function OwnAskRow({ ask, timeOnly, words }: { ask: OwnAsk; timeOnly: boolean; words: HomeCalendarSaid["calendar"] }) {
  const locale = useDateLocale();
  return (
    <li className="flex items-center gap-3 border-t border-[#e7e5e4] py-3 first:border-t-0" data-own-ask={ask.id}>
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-base font-bold">
          {timeOnly ? (
            <time dateTime={ask.startsAt}>{new Date(ask.startsAt).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</time>
          ) : (
            <LocalTime iso={ask.startsAt} />
          )}{" "}
          · {ask.name}
        </p>
        <p className="text-[#57534e]">{ownLineSaid(words, ask)}</p>
      </div>
    </li>
  );
}

/** A dated note, opened: whom it is about and its day (`head`: "Note about Sam Lee · Friday, November 20"), its text, and "Remove". Only its own host is ever sent one. */
function NoteShown({ note, head, remove, back }: { note: DayNote; head: string; remove: string; back: string }) {
  return (
    <div className="py-3 text-sm" data-note-shown={note.id}>
      <p className="text-base font-bold">{head}</p>
      <p className="mt-1 whitespace-pre-wrap" dir="auto">{note.text}</p>
      <form action={removeDatedNoteAction} className="mt-2">
        <input type="hidden" name="id" value={note.id} />
        <input type="hidden" name="back" value={back} />
        <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
          {remove}
        </button>
      </form>
    </div>
  );
}

/**
 * The hours, in a window that scrolls inside itself (plans/75-easier-to-use.md, part 8): as tall as the hours drawn, and
 * no taller than the screen has room for (`WINDOW_AT_MOST`). Where it opens
 * is settled once, when it is first drawn: the page reads the server again by itself, and that must never move what she
 * has scrolled to. When that reading brings something earlier than the first hour drawn (a request for 7 AM, say), hours
 * are added on top: the window then moves by as much, so the hour she is looking at stays under her eyes. The same when
 * the earliest thing goes and hours are taken off the top. How far she has scrolled is remembered here (`at`), as last
 * heard from the window: once hours are taken off, the browser has already pulled the window's own number back to what
 * still fits, and counting on from that would land an hour or two too high. `from` and `to` are the hours inside, also
 * written on the window, "9-18", for the check scripts.
 *
 * When blocks are out of sight, a small note at the window's upper edge says how many are earlier, and one at its lower
 * edge how many are later (the founder, 6 December 2026). They are counted from what the browser has drawn, whenever the
 * window is scrolled, changes its size, or is given other blocks. A press on a note brings the nearest of them into the
 * window, an hour inside it, so that as many of the others as fit come with it.
 */
function HoursWindow({ opensAt, from, to, words, language, children }: { opensAt: number; from: number; to: number; words: HomeCalendarSaid["calendar"]; language: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [first] = useState(opensAt);
  const at = useRef(0);
  const [hidden, setHidden] = useState({ earlier: 0, later: 0 });
  useEffect(() => {
    const own = box.current;
    if (!own) return;
    const count = () => {
      const now = outOfSight(own);
      setHidden((was) => (was.earlier === now.earlier.length && was.later === now.later.length ? was : { earlier: now.earlier.length, later: now.later.length }));
    };
    // Its size (a first time at once, then with the screen's), its blocks (the page's own refresh), and how far it is scrolled.
    const size = new ResizeObserver(count);
    size.observe(own);
    const blocks = new MutationObserver(count);
    blocks.observe(own, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    own.addEventListener("scroll", count, { passive: true });
    return () => {
      size.disconnect();
      blocks.disconnect();
      own.removeEventListener("scroll", count);
    };
  }, []);
  const show = (which: "earlier" | "later") => {
    const own = box.current;
    if (!own) return;
    const found = outOfSight(own)[which].map((block) => ({ block, place: block.getBoundingClientRect() }));
    if (found.length === 0) return;
    const frame = own.getBoundingClientRect();
    const nearest = found.reduce((best, one) => ((which === "later" ? one.place.top < best.place.top : one.place.bottom > best.place.bottom) ? one : best));
    // The nearest later block comes to an hour under the upper edge; the nearest earlier one ends an hour over the lower edge. Where the page is
    // scrolled so that this edge of the window is off the screen, the screen's own edge stands in for it: the block must land where she can see it.
    const top = Math.max(frame.top, 0);
    const bottom = Math.min(frame.bottom, window.innerHeight);
    // An hour inside, or half of what she can see of the window where that is less than two hours.
    const inside = Math.min(CALENDAR.hourPixels, Math.max(0, (bottom - top) / 2));
    const by = which === "later" ? nearest.place.top - top - inside : nearest.place.bottom - bottom + inside;
    own.scrollTo({ top: own.scrollTop + by, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    // The note goes once nothing is left to count, and what the keyboard holds must not go with it: the block brought in holds it from here, and a screen reader says which one it is.
    nearest.block.focus({ preventScroll: true });
  };
  // A small pill over the window's edge. The site's least size for a button is set aside: a full-size one would cover an hour of the calendar.
  // (`left-1/2` with its half step back: the middle, which is the middle in every language. plans/171, part 6, rule 2.)
  const note = "absolute left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#a8a29e] bg-white px-3 py-1 text-xs font-semibold text-[#1c1917] shadow-sm hover:bg-[#fff7ed]";
  useLayoutEffect(() => {
    if (!box.current) return;
    box.current.scrollTop = first;
    at.current = box.current.scrollTop;
  }, [first]);
  const drawnFrom = useRef(from);
  useLayoutEffect(() => {
    if (box.current && drawnFrom.current !== from) box.current.scrollTop = at.current + (drawnFrom.current - from) * CALENDAR.hourPixels;
    drawnFrom.current = from;
  }, [from]);
  return (
    <div className="relative">
      <div ref={box} className={`scroll-py-1 overflow-y-auto py-1 ${BAR_ROOM}`} style={{ maxHeight: WINDOW_AT_MOST }} onScroll={(event) => (at.current = event.currentTarget.scrollTop)} data-calendar-window data-calendar-hours={`${from}-${to}`}>
        {children}
      </div>
      {hidden.earlier > 0 && (
        <button type="button" onClick={() => show("earlier")} className={`${note} top-2`} style={{ minHeight: 0, minWidth: 0 }} aria-label={say(words.earlierSaid, { count: hidden.earlier }, language)} data-calendar-earlier={hidden.earlier}>
          <span aria-hidden>↑</span> {say(words.earlier, { count: hidden.earlier }, language)}
        </button>
      )}
      {hidden.later > 0 && (
        <button type="button" onClick={() => show("later")} className={`${note} bottom-2`} style={{ minHeight: 0, minWidth: 0 }} aria-label={say(words.laterSaid, { count: hidden.later }, language)} data-calendar-later={hidden.later}>
          <span aria-hidden>↓</span> {say(words.later, { count: hidden.later }, language)}
        </button>
      )}
    </div>
  );
}

/** The short grid of days that hold nothing (plans/76-empty-week-grid.md): all in sight, so nothing scrolls. It keeps the same room at its far side as the day names, and says its hours as the window does. */
function ShortHours({ from, to, children }: { opensAt: number; from: number; to: number; words: HomeCalendarSaid["calendar"]; language: string; children: ReactNode }) {
  return (
    <div className={`overflow-hidden ${BAR_ROOM}`} data-calendar-hours={`${from}-${to}`}>
      {children}
    </div>
  );
}

/** A line across the day at every hour, for hours so many pixels tall. */
const hourLines = (hourPixels: number) => ({ backgroundImage: "linear-gradient(to bottom, #e7e5e4 1px, transparent 1px)", backgroundSize: `100% ${hourPixels}px` });

function Key({ look, words }: { look: string; words: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`inline-block size-3 rounded-sm ${look}`} />
      {words}
    </span>
  );
}
