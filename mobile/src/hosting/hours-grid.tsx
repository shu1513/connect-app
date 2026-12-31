import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { AppCalendar } from "../../../src/lib/app-door/types";
import { addDays, CALENDAR, daysInView, dayToMoveTo, segmentsOf } from "../../../src/lib/home/calendar";
import {
  applyChange,
  backToUsual,
  type Block,
  type BlockRef,
  blocksOn,
  clockField,
  closeDate,
  type Draft,
  edgeDragged,
  isChanged,
  lastOwnDay,
  minutesOfField,
  ownOn,
  type SavedHours,
  startDraft,
  tappedBlock,
  weekdayOfDay,
  weeksThatFit,
} from "../../../src/lib/home/hours-draft";
import { weekdaySaid } from "../../../src/lib/home/day-names";
import { blockSaid, busySaid, dayHeadSaid, everyWords, forWeeksParts, forWeeksSaid, type GridSaid, listedWords, lockedSaid, onlyWords, rangeWords } from "../../../src/lib/home/hours-grid-words";
import { dayOf } from "../../../src/lib/home/rules";
import { markOf } from "../../../src/lib/home/wait-hours";
import { bookableDays, type DayPart, dayToShowFor, earliestStart, spotKey, spotWords, standsIn, stillTaken, waitSpots } from "../../../src/lib/home/wait-spots";
import { CalendarBox } from "@/home/calendar-box";
import { ownTagNow } from "@/lib/date-locale";
import { useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { arrowSigns, slopFrom } from "@/lib/turn-rules";
import { Button, Notice, TextLink, Tick, TickNumber, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { WhenField } from "@/ui/when";

const HOUR = CALENDAR.hourPixels;
/** The look of her hours, the same in light and dark, as on the website: light green blocks, dark green words (green since 13 December 2026, the founder: open hours are green). A date's own hours have a dashed edge. */
const USUAL = { fill: "#bbf7d0", ink: "#14532d" } as const;
const OWN = { fill: "#dcfce7", ink: "#14532d", line: "#166534" } as const;
/** Hours for members only are blue (the founder, 14 December 2026), as on the website; a date's own hours keep the dashed edge. */
const MEMBERS = { fill: "#bfdbfe", ownFill: "#dbeafe", ink: "#1e3a8a", line: "#1e40af" } as const;
/** What she is taken for (plans/162, part 2): a grey with no words on it, that lets what is under it show through. */
const TAKEN = "rgba(68,64,60,0.5)";
/** About what the landing loses of the screen's height, in points: the bar on top, the day names and the row of tabs. The hours that fit under that stay in sight with the day names. */
const LAND_AROUND = 220;
const NO_SPOTS: ReturnType<typeof waitSpots> = { filled: new Set<string>(), first: null };
const moments = (list: readonly { startsAt: string; endsAt: string }[]) => list.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));
const partOf = (one: DayPart): DayPart => ({ day: one.day, from: one.from, to: one.to });
/** The hours drawn when none of hers are earlier or later: 7 in the morning to 10 at night. "Show the whole day" draws all 24. */
const DAYTIME = { from: 7, to: 22 } as const;
/** How far a finger may move on an edge and still be a tap, in points. */
const TAP = 4;
/** How tall the strip over a block's edge is that a finger drags: half of it lies over the block, half outside. */
const EDGE = 20;
const GRID_TEXT = 1.3;

const refKey = (ref: BlockRef) => (ref.kind === "usual" ? `usual:${ref.key}` : `date:${ref.day}:${ref.index}`);
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
/** (`locale`: how the language in effect writes a date, `useDateLocale`: the phone's own way in English and in the phone's own language.) */
const dayName = (day: string, locale: string | undefined) => plainDay(day).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
const monthsOf = (days: string[], locale: string | undefined) => [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");

/** The box of one block, while it is open: what its fields hold. `ref` null is a block that does not exist yet. */
/** (`scope` "weeks": the date and the same weekday of the weeks after it, `weeks` dates in all, as she typed the number; plans/190.) */
type BoxState = { day: string; ref: BlockRef | null; from: string; to: string; membersOnly: boolean; scope: "usual" | "date" | "weeks"; weeks: string; weekdays: number[]; pickDay: boolean; problem: string | null; locked: boolean };
/** What "For … weeks" starts with. */
const WEEKS_AT_FIRST = 3;

/**
 * One edge of a block, for a finger: a strip to drag up and down. While it is dragged the page does not scroll. It
 * says how far it was dragged, and where it was let go (`null`: the phone took the touch away, and nothing changes).
 */
function Edge({ top, onHold, onMove, onDone }: { top: number; onHold: (held: boolean) => void; onMove: (points: number) => void; onDone: (points: number | null) => void }) {
  /** Where on the screen the finger came down. */
  const from = useRef(0);
  // An edge taken off the screen while it is held (her hours drawn anew) lets the page scroll again.
  useEffect(() => () => onHold(false), [onHold]);
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      // The page is told to stand still while the edge is held: on an iPhone the page's own scrolling would otherwise take the drag away.
      onResponderGrant={(event) => {
        from.current = event.nativeEvent.pageY;
        onHold(true);
        return true;
      }}
      onResponderMove={(event) => onMove(event.nativeEvent.pageY - from.current)}
      onResponderRelease={(event) => {
        onHold(false);
        onDone(event.nativeEvent.pageY - from.current);
      }}
      onResponderTerminate={() => {
        onHold(false);
        onDone(null);
      }}
      style={[styles.edge, { top }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.grip} />
    </View>
  );
}

/**
 * "Available hours" in the app: the calendar a host sets her hours on (plans/94-available-hours-calendar.md, part 3),
 * as on the website's page and by the same rules (`src/lib/home/hours-draft`, which both use).
 *
 * Three days across, the hours down. Her open hours are blocks. A tap on empty time makes one hour; a block's upper
 * and lower edge can be dragged; a tap on a block opens it. Every such change opens a small box for that block: its
 * times, and whether it is for every week or only for that date. A new block is for every week unless she chooses
 * "Only this date" (the founder agreed, 7 December 2026). A date either follows her usual week or has its own hours
 * for the whole day, drawn with a dashed edge; a tap on a day's name closes the date or puts it back to her usual
 * week.
 *
 * Nothing counts until she presses Save: the screen then sends everything she painted as one set. What she painted
 * (`draft`) is kept by the screen, so it is still there after the step for her members, and after the page was read
 * again for another reason.
 *
 * Everything is in her calendar's time zone, never the phone's: the days and "today". Hours for
 * members only cannot be changed here while the server says so (`grid.membersLocked`): they are drawn, and a tap says why.
 *
 * The people who wait (plans/162-waiting-on-her-hours.md, part 2): the numbers of the most wanted hours she can still
 * open stand out and can be tapped, which opens the box for that hour on that date only; every other number has a
 * thin edge and takes no touch. What she is taken for is grey. The rule is the website's (`src/lib/home/wait-spots.ts`).
 *
 * What it says is the area "hours-grid", in the language in effect (plans/171, part 3, piece 3m), with the
 * sentences other areas already have (the labels of the screen "Available hours" it stands on: "Add hours",
 * "Members only", "Change these hours", "Day", "From", "To" and the line about midnight; "Today", the
 * arrows and "Close" of the home calendar, "Cancel" and "Show the whole day" of the small week, "Remove" of the
 * saved cards, "Saving…"); its days and hours are written in that language too.
 */
export function HoursGrid({
  grid,
  saved,
  draft,
  onDraft,
  tick,
  startMembers = false,
  saving,
  disabled,
  onSave,
  onHold,
  taken = [],
  land = false,
  onLand,
  startAt,
  onShown,
  ahead = 0,
  invite,
}: {
  /**
   * The calendar stands on the screen "Invite Sam" (plans/163-add-time-then-invite.md): her hours have no room for one
   * more member. `line` says how much to add to her week (null once it is enough). The screen draws its own one
   * button, in sight at its bottom, so the calendar's "Save" is left out.
   */
  invite?: { line: string | null };
  grid: AppCalendar["grid"];
  saved: SavedHours;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  /** The "Members only" tick, where the server offers it. */
  tick: { label: string; hint: string } | null;
  /** She came by "Add hours just for members": what she adds on the calendar now is for members only, and a line over it says so. No box is opened for her (the founder: hours are set on the calendar itself). */
  startMembers?: boolean;
  /** Save is on its way. */
  saving: boolean;
  /** Nothing can be changed now: a paused account, or a step on its way. */
  disabled: boolean;
  onSave: () => void;
  /** An edge is held under a finger (true) or let go (false): the page must not scroll meanwhile. */
  onHold: (held: boolean) => void;
  /** Every stretch she is taken for from now on, breaks included, as the server sends it for "A time for one person". None from an older server. */
  taken?: readonly { startsAt: string; endsAt: string }[];
  /** She came by her home page's line about the people who wait: once, the calendar shows the date of the first number that stands out. */
  land?: boolean;
  /** Said once after `land`: how far down this calendar that number's hour is, in points, or null when no number stands out. */
  onLand?: (y: number | null) => void;
  /** The first day to show when the calendar comes onto the screen: where she was before a step took its place (her members step). Today's days without it. */
  startAt?: string | null;
  /** Said each time the days shown change, with the first of them. */
  onShown?: (day: string) => void;
  /** The server's clock minus the phone's, in milliseconds, measured each time the screen was read (it outlives a step that takes this calendar off the screen). */
  ahead?: number;
}) {
  const colors = useColors();
  const language = useLanguage();
  // Written from the right (Arabic), the days run from the right by themselves; the arrows and the room around a number are turned (lib/turn-rules.ts).
  const direction = useDirection();
  const signs = arrowSigns(direction);
  const locale = useDateLocale();
  const words = useWords("hours-grid");
  const hours = useWords("hours");
  const time = useWords("time");
  const calendarWords = useWords("home-calendar");
  const notifyWords = useWords("notify");
  const savingWords = useWords("sign-in").saving;
  const removeWords = useWords("cards").remove;
  /** What the sentences with a day or an hour in them are filled with (src/lib/home/hours-grid-words.ts). */
  const said: GridSaid = { words, time, language, own: ownTagNow() };
  const [shown, setShown] = useState(startAt && startAt > grid.today ? startAt : grid.today);
  useEffect(() => onShown?.(shown), [shown, onShown]);
  const [box, setBox] = useState<BoxState | null>(null);
  /** New hours start as hers for members only: she came for that, and the server offers the choice. */
  const membersNow = startMembers && tick !== null;
  const [dayBox, setDayBox] = useState<string | null>(null);
  /** An edge that is being dragged: the block it belongs to, and where its times are now. */
  const [pull, setPull] = useState<{ key: string; startMinute: number; endMinute: number } | null>(null);
  const [whole, setWhole] = useState(false);

  const { today, timeZone } = grid;
  // A day that has passed is never the first in view (the screen may have stayed open over midnight).
  const days = daysInView(shown < today ? today : shown, 3, 0);
  const last = lastOwnDay(today);
  const changed = isChanged(saved, draft);
  const lockedFor = (block: Block) => block.membersOnly && grid.membersLocked !== null;

  // The hours drawn: daytime, and as much earlier and later as any of her hours reach, so every block is in sight on every day.
  const every = [...saved.weekly, ...draft.weekly, ...Object.values(saved.dates).flat(), ...Object.values(draft.dates).flatMap((list) => list ?? [])];
  // And the hours people wait for a time in (plans/149, part 3): a number nobody sees says nothing.
  const waitedHours = Object.keys(grid.waiting ?? {}).map((mark) => Number(mark) % 24).filter((hour) => Number.isInteger(hour));
  const fromHour = whole ? 0 : Math.min(DAYTIME.from, ...every.map((block) => Math.floor(block.startMinute / 60)), ...waitedHours);
  const toHour = whole ? 24 : Math.max(DAYTIME.to, ...every.map((block) => Math.ceil(block.endMinute / 60)), ...waitedHours.map((hour) => hour + 1));
  const height = (toHour - fromHour) * HOUR;
  const place = (block: { startMinute: number; endMinute: number }) => ({ top: ((block.startMinute - fromHour * 60) / 60) * HOUR, height: Math.max(((block.endMinute - block.startMinute) / 60) * HOUR - 1, 6) });
  const inSight = (part: DayPart): DayPart => ({ day: part.day, from: Math.max(part.from, fromHour * 60), to: Math.min(part.to, toHour * 60) });

  // ---- The people who wait (plans/162, part 2): which numbers stand out. By the server's clock, carried on by the
  // phone's (a phone whose own clock is wrong still shows the right hours), and read again every minute.
  const booking = grid.booking ?? null;
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setClock(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, []);
  /** Everything by the clock of that moment: the days she can be booked on begin with the date it is now on her calendar, and a stretch that is over is in nobody's way. A server from before sends no notice and no weeks: no number stands out then. */
  const spotsAt = (painted: Draft, at: number) => {
    if (!booking) return NO_SPOTS;
    const lookDays = bookableDays(dayOf(new Date(at), timeZone), booking.horizonWeeks);
    return waitSpots({
      waiting: grid.waiting ?? {},
      days: lookDays,
      earliest: earliestStart(at, booking.noticeMinutes, timeZone),
      blocksOn: (day) => blocksOn(saved, painted, day).blocks,
      taken: segmentsOf(stillTaken(moments(taken), at), lookDays, timeZone).map(partOf),
    });
  };
  const spots = spotsAt(draft, clock + ahead);
  // (Whole, not cut to the hours drawn: what is read aloud for a call from 6:15 is 6:15, also when the calendar begins at 7.)
  const takenParts = segmentsOf(stillTaken(moments(taken), clock + ahead), days, timeZone);
  // How many hours fit on the screen under the day names: the landing leaves the day names in sight whenever the hour fits under them.
  const { height: screen } = useWindowDimensions();
  const fits = Math.max(2, Math.floor((screen - LAND_AROUND) / HOUR) - 1);
  /** She came from her home page: once, when the calendar is laid out, it shows the date of the first number that stands out, and says how far down its hour is. */
  const landed = useRef(false);
  const landAt = (top: number) => {
    if (!land || landed.current) return;
    landed.current = true;
    // (A paused account can press no number: the screen stays at its top, where the sentence about the pause is.)
    const first = disabled ? null : spots.first;
    if (!first) return onLand?.(null);
    setShown(dayToShowFor(first.day, 3, today));
    onLand?.(top + Math.max(0, first.hour - fromHour - (fits - 1)) * HOUR);
  };

  /** Whether a change on this day can only be for the date ("date"), only for every week ("usual"), or is hers to choose (null). */
  const fixedScope = (day: string, ref: BlockRef | null): "usual" | "date" | null => (ref?.kind === "date" || ownOn(saved, draft, day) !== null ? "date" : day > last ? "usual" : null);
  /**
   * What the box starts with where the choice is hers, as on the website (plans/190; the founder, 29 December 2026).
   * New hours are for every week (a pressed number, `wanted`, starts with "only this date"). A block that is there
   * starts with only that date, so that "Remove" takes one date off. Two blocks still start with every week: one she
   * added and has not saved yet, and any block on the screen "Invite Sam", where only her usual week counts.
   */
  const startScope = (ref: BlockRef | null, wanted?: "usual" | "date"): "usual" | "date" => {
    if (wanted) return wanted;
    if (!ref || invite) return "usual";
    return ref.kind === "usual" && draft.weekly.find((one) => one.key === ref.key)?.id === null ? "usual" : "date";
  };
  const openBox = (day: string, ref: BlockRef | null, block: Block, pickDay = false, wanted?: "usual" | "date") => {
    if (disabled) return;
    setDayBox(null);
    setBox({ day, ref, from: clockField(block.startMinute), to: clockField(block.endMinute), membersOnly: block.membersOnly, scope: fixedScope(day, ref) ?? startScope(ref, wanted), weeks: String(Math.max(2, Math.min(WEEKS_AT_FIRST, weeksThatFit(day, last)))), weekdays: [weekdayOfDay(day)], pickDay, problem: null, locked: ref !== null && lockedFor(block) });
  };
  /** How many weeks "For … weeks" can be on the box's date, and the number she typed brought inside that. */
  const weeksFit = box ? weeksThatFit(box.day, last) : 0;
  const weeksOf = (typed: string) => Math.min(weeksFit, Math.max(2, Math.round(Number(typed)) || 2));
  const closeBoxes = () => {
    setBox(null);
    setDayBox(null);
  };
  /**
   * A tap on a number that stands out: the box for that whole hour on that date, "only this date" chosen (plans/162).
   * Looked at once more with the clock of this moment: a screen left open may show a number whose hour has begun.
   */
  const pressSpot = (day: string, hour: number) => () => {
    const now = Date.now();
    if (!spotsAt(draft, now + ahead).filled.has(spotKey(day, hour))) return setClock(now);
    openBox(day, null, { startMinute: hour * 60, endMinute: (hour + 1) * 60, membersOnly: membersNow }, false, "date");
  };
  const inBox = (next: Partial<BoxState>) => setBox((was) => (was ? { ...was, problem: null, ...next } : was));
  /** The times the open box holds, when they are a block: drawn on the calendar while she decides. */
  const boxTimes = (() => {
    if (!box) return null;
    const startMinute = minutesOfField(box.from);
    const endMinute = minutesOfField(box.to, true);
    return startMinute !== null && endMinute !== null && endMinute > startMinute ? { startMinute, endMinute } : null;
  })();
  const change = (block: Block | null) => {
    if (!box || disabled) return;
    const result = applyChange(saved, draft, { day: box.day, ref: box.ref, block, scope: box.scope === "weeks" ? "date" : box.scope, ...(box.scope === "weeks" ? { weeks: weeksOf(box.weeks) } : {}), ...(box.ref === null && box.scope === "usual" ? { weekdays: box.weekdays } : {}) }, said);
    if ("problem" in result) return inBox({ problem: result.problem });
    onDraft(result.draft);
    closeBoxes();
  };
  const done = () => {
    if (!box) return;
    const startMinute = minutesOfField(box.from);
    const endMinute = minutesOfField(box.to, true);
    if (startMinute === null || endMinute === null) return inBox({ problem: words.bothTimes });
    change({ startMinute, endMinute, membersOnly: box.membersOnly });
  };
  /** An edge let go: a touch that did not move opens the block (a quarter of an hour is all edge under a finger); one that moved opens it with its new times. */
  const edgeDone = (day: string, ref: BlockRef, block: Block, edge: "start" | "end", points: number | null) => {
    setPull(null);
    if (points === null) return;
    if (Math.abs(points) <= TAP) return openBox(day, ref, block);
    const to = edgeDragged(block, edge, (edge === "start" ? block.startMinute : block.endMinute) + (points / HOUR) * 60);
    if (to.startMinute !== block.startMinute || to.endMinute !== block.endMinute) openBox(day, ref, { ...block, ...to });
  };

  const boxFixed = box ? fixedScope(box.day, box.ref) : null;
  const dayShown = dayBox ? blocksOn(saved, draft, dayBox) : null;
  // While hours for members cannot be changed here, a date is not closed over such hours, and not put back to a usual week that has other such hours: the server would refuse the whole Save.
  const membersOf = (blocks: readonly { startMinute: number; endMinute: number; membersOnly: boolean }[]) =>
    blocks
      .filter((block) => block.membersOnly)
      .map((block) => `${block.startMinute}-${block.endMinute}`)
      .sort()
      .join();
  const locked = grid.membersLocked !== null && dayBox !== null && dayShown !== null;
  const noClose = locked && membersOf(dayShown.blocks) !== "";
  const noUsual = locked && membersOf(dayShown.blocks) !== membersOf(draft.weekly.filter((one) => one.weekday === weekdayOfDay(dayBox)));
  const round = [styles.round, { borderColor: colors.edge }];
  const firstDay = days[0];

  return (
    <View style={styles.all}>
      {invite ? (
        // The screen "Invite Sam" says one thing over the calendar: what to add.
        invite.line ? (
          <Text accessibilityLiveRegion="polite" style={[styles.line, { color: colors.text }]}>
            {invite.line}
          </Text>
        ) : null
      ) : (
        // How hours are set: only for a host who has no hours saved yet (the founder, 31 December 2026: once she has used it, the line goes).
        // (Her time zone stands over the calendar, on the screen itself, to change there: no sentence names it here.)
        saved.weekly.length === 0 && Object.keys(saved.dates).length === 0 ? (
          <Words soft>{words.howTouch}</Words>
        ) : null
      )}
      {membersNow ? (
        <View accessibilityLiveRegion="polite" style={[styles.membersNow, { backgroundColor: MEMBERS.ownFill }]}>
          <Text style={[styles.small, styles.bold, { color: MEMBERS.ink }]}>{words.membersNow}</Text>
        </View>
      ) : null}
      <View style={styles.top}>
        <Text accessibilityLiveRegion="polite" style={[styles.months, { color: colors.text }]}>
          {monthsOf(days, locale)}
        </Text>
        <View style={styles.moves}>
          <Pressable accessibilityRole="button" accessibilityLabel={calendarWords.threeBefore} accessibilityState={{ disabled: firstDay <= today }} disabled={firstDay <= today} style={[round, firstDay <= today ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, -1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.before}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={calendarWords.today} style={[styles.todayButton, { borderColor: colors.edge }]} onPress={() => setShown(today)}>
            <Text style={[styles.small, { color: colors.text }]}>{calendarWords.today}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={calendarWords.threeAfter} accessibilityState={{ disabled: addDays(firstDay, 3) > last }} disabled={addDays(firstDay, 3) > last} style={[round, addDays(firstDay, 3) > last ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, 1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.after}</Text>
          </Pressable>
        </View>
      </View>

      <View onLayout={(event) => landAt(event.nativeEvent.layout.y)}>
        {/* The day names: a tap on one opens that day (close the date, or back to her usual week). A date with its own hours says so under its name; a date she is closed on says nothing, and its column is empty (plans/190). */}
        <View style={styles.heads}>
          <View style={styles.gutter} />
          {days.map((one) => {
            const { own, blocks } = blocksOn(saved, draft, one);
            return (
              <Pressable
                key={one}
                accessibilityRole="button"
                accessibilityLabel={dayHeadSaid(one, own ? (blocks.length === 0 ? "closed" : "own") : null, said)}
                disabled={disabled}
                onPress={() => {
                  setBox(null);
                  setDayBox(one);
                }}
                style={[styles.head, { borderBottomColor: colors.edge }]}
              >
                <Text numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.headWords, { color: one === today ? colors.accentDeep : colors.soft }, one === today ? styles.bold : null]}>
                  {dayName(one, locale)}
                </Text>
                <Text numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.headMark, { color: colors.soft }]}>
                  {own && blocks.length > 0 ? words.ownShort : " "}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.grid, { height }]}>
          <View style={[styles.gutter, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: toHour - fromHour }, (_, index) =>
              index === 0 ? null : (
                <Text key={index} numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.hour, { top: index * HOUR - 8, color: colors.soft }]}>
                  {new Date(Date.UTC(2020, 0, 1, fromHour + index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                </Text>
              ),
            )}
          </View>
          {days.map((one) => {
            const { own, blocks } = blocksOn(saved, draft, one);
            const ghost = box && box.ref === null && box.day === one ? boxTimes : null;
            return (
              <View key={one} style={[styles.column, { height, borderStartColor: colors.line }]}>
                {/* The empty time of the day: a tap makes one hour where it landed. (For a screen reader, "Add hours" under the calendar does the same.) */}
                <Pressable
                  accessible={false}
                  importantForAccessibility="no"
                  disabled={disabled}
                  style={StyleSheet.absoluteFill}
                  onPress={(event) => openBox(one, null, { ...tappedBlock(fromHour * 60 + (event.nativeEvent.locationY / HOUR) * 60), membersOnly: membersNow })}
                />
                {Array.from({ length: toHour - fromHour }, (_, index) => (
                  <View key={index} pointerEvents="none" style={[styles.hourLine, { top: index * HOUR, backgroundColor: colors.line }]} />
                ))}
                {blocks.map((block) => {
                  const key = refKey(block.ref);
                  const pulled = pull && pull.key === `${one}:${key}` ? pull : null;
                  const open = box && box.ref && box.day === one && refKey(box.ref) === key ? boxTimes : null;
                  const at = pulled ?? open ?? block;
                  const where = place(at);
                  const fixed = lockedFor(block);
                  // While its box is open, a block is drawn as the box stands: also who can book it.
                  const members = open && box ? box.membersOnly : block.membersOnly;
                  return (
                    <View key={key} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={blockSaid(one, at, { own, members }, weekdayOfDay(one), said)}
                        disabled={disabled}
                        onPress={() => openBox(one, block.ref, block)}
                        style={[styles.block, where, own ? { backgroundColor: members ? MEMBERS.ownFill : OWN.fill, borderWidth: 1, borderStyle: "dashed", borderColor: members ? MEMBERS.line : OWN.line } : { backgroundColor: members ? MEMBERS.fill : USUAL.fill }, pulled || open ? styles.lifted : null]}
                      >
                        <Text allowFontScaling={false} style={[styles.blockWords, { color: members ? MEMBERS.ink : USUAL.ink }]}>
                          {rangeWords(at, said)}
                          {own ? `\n${words.onlyMark}` : ""}
                          {members ? `\n${words.membersMark}` : ""}
                        </Text>
                      </Pressable>
                      {disabled || fixed ? null : (
                        <>
                          <Edge top={where.top - EDGE / 2} onHold={onHold} onMove={(points) => setPull({ key: `${one}:${key}`, ...edgeDragged(block, "start", block.startMinute + (points / HOUR) * 60) })} onDone={(points) => edgeDone(one, block.ref, block, "start", points)} />
                          <Edge top={where.top + where.height - EDGE / 2} onHold={onHold} onMove={(points) => setPull({ key: `${one}:${key}`, ...edgeDragged(block, "end", block.endMinute + (points / HOUR) * 60) })} onDone={(points) => edgeDone(one, block.ref, block, "end", points)} />
                        </>
                      )}
                    </View>
                  );
                })}
                {/* A block that does not exist yet, waiting in its box. */}
                {ghost ? (
                  <View pointerEvents="none" style={[styles.block, styles.ghost, place(ghost), box?.membersOnly ? { borderColor: MEMBERS.line, backgroundColor: "rgba(191,219,254,0.6)" } : { borderColor: OWN.line }]}>
                    <Text allowFontScaling={false} style={[styles.blockWords, { color: box?.membersOnly ? MEMBERS.ink : USUAL.ink }]}>
                      {rangeWords(ghost, said)}
                    </Text>
                  </View>
                ) : null}
                {/* What she is taken for (plans/162, part 2): grey over whatever lies under it, a little in from the start side so the
                    edge of her open hours stays in sight. It takes no touch: the hours under a call can still be changed. */}
                {takenParts
                  .filter((part) => part.day === one)
                  .map((part) => ({ part, drawn: inSight(part) }))
                  .filter(({ drawn }) => drawn.to > drawn.from)
                  .map(({ part, drawn }, index) => (
                    <View key={`taken-${index}`} pointerEvents="none" accessible accessibilityLabel={busySaid({ startMinute: part.from, endMinute: part.to }, said, one)} style={[styles.taken, place({ startMinute: drawn.from, endMinute: drawn.to })]} />
                  ))}
                {/* How many people asked to be told when a time opens in this hour (plans/149, part 3; plans/162, part 2): a
                    small number in the hour's lower corner, as on the website. A number that stands out (filled) is an hour
                    she can still open with nobody waiting for more: a small button, clear of the edges of the blocks beside
                    it, that opens the box for that hour. Every other number has a thin edge and takes no touch: what is
                    under it is tapped as always. */}
                {Array.from({ length: toHour - fromHour }, (_, index) => ({ hour: fromHour + index, people: grid.waiting?.[String(markOf(weekdayOfDay(one), fromHour + index))] ?? 0 }))
                  .filter(({ people }) => people > 0)
                  .map(({ hour, people }) =>
                    !disabled && spots.filled.has(spotKey(one, hour)) ? (
                      <Pressable
                        key={`waiting-${hour}`}
                        accessibilityRole="button"
                        accessibilityLabel={spotWords(one, hour, people, "add", said)}
                        hitSlop={slopFrom({ top: 5, start: 10, end: 2, bottom: 0 }, direction)}
                        onPress={pressSpot(one, hour)}
                        style={[styles.spot, { top: (hour - fromHour + 1) * HOUR - 37, backgroundColor: colors.text }]}
                      >
                        <Text allowFontScaling={false} style={[styles.spotWords, { color: colors.page }]}>
                          {people}
                        </Text>
                      </Pressable>
                    ) : (
                      <View
                        key={`waiting-${hour}`}
                        pointerEvents="none"
                        accessible
                        accessibilityLabel={spotWords(one, hour, people, standsIn(hour, { blocks, taken: takenParts.filter((part) => part.day === one) }), said)}
                        style={[styles.waiting, { top: (hour - fromHour + 1) * HOUR - 19, borderColor: colors.text, backgroundColor: colors.page }]}
                      >
                        <Text allowFontScaling={false} style={[styles.waitingWords, { color: colors.text }]}>
                          {people}
                        </Text>
                      </View>
                    ),
                  )}
              </View>
            );
          })}
        </View>
      </View>
      <TextLink label={whole ? notifyWords.fewerHours : notifyWords.wholeDay} onPress={() => setWhole(!whole)} />

      <View style={styles.keys}>
        <Key fill={USUAL.fill} words={words.keyUsual} />
        <Key fill={OWN.fill} line={OWN.line} words={words.onlyMark} />
        {tick || every.some((block) => block.membersOnly) ? <Key fill={MEMBERS.fill} words={hours.membersOnly} /> : null}
        {taken.length > 0 ? <Key fill={TAKEN} words={words.busy} /> : null}
        {Object.keys(grid.waiting ?? {}).length > 0 ? <Key fill={colors.text} words={words.keyWaiting} round /> : null}
      </View>

      <Button label={hours.addHours} kind="plain" disabled={disabled} onPress={() => openBox(firstDay, null, { startMinute: 540, endMinute: 600, membersOnly: membersNow }, true)} />
      {changed ? (
        <>
          {/* (No sentence about what is not saved: the two buttons say it, plans/162. On the screen "Invite Sam" there is no Save here: its own button saves, plans/163.) */}
          {invite ? null : <Button label={saving ? savingWords : words.save} busy={saving} disabled={disabled} onPress={onSave} />}
          <Button label={notifyWords.cancel} kind="plain" disabled={disabled} onPress={() => onDraft(startDraft(saved))} />
        </>
      ) : null}

      <CalendarBox
        open={box !== null || dayBox !== null}
        title={box ? (box.ref ? hours.change : words.newTitle) : dayBox ? dayHeadSaid(dayBox, null, said) : ""}
        // (The box is the home calendar's too: its X is named by that calendar's own word.)
        close={calendarWords.close}
        onClose={closeBoxes}
        // "Done" stays in view: with seven weekdays the box is taller than a phone's screen, and she would have to find out that it scrolls.
        foot={
          box && !box.locked ? (
            <>
              {box.problem ? <Notice>{box.problem}</Notice> : null}
              <Button label={words.done} onPress={done} />
              {box.ref ? <Button label={removeWords} kind="plain" onPress={() => change(null)} /> : null}
            </>
          ) : undefined
        }
      >
        {box?.locked ? (
          <>
            {/* (Its times are always there: the box of such a block has no field to empty.) */}
            <Words>{boxTimes ? lockedSaid(box.day, boxTimes, said) : dayHeadSaid(box.day, null, said)}</Words>
            <Words soft>{grid.membersLocked}</Words>
          </>
        ) : box ? (
          <>
            {box.pickDay ? (
              <>
                <Words>{hours.day}</Words>
                {days.map((one) => (
                  <Tick key={one} label={dayHeadSaid(one, null, said)} checked={box.day === one} onChange={() => inBox({ day: one, scope: fixedScope(one, null) ?? "usual", weekdays: [weekdayOfDay(one)] })} />
                ))}
              </>
            ) : (
              <Words>{dayHeadSaid(box.day, null, said)}</Words>
            )}
            <WhenField label={hours.from} kind="clock" value={box.from} onChange={(from) => inBox({ from })} />
            <WhenField label={hours.to} kind="clock" value={box.to} onChange={(to) => inBox({ to })} />
            <Words soft>{hours.midnight}</Words>
            {boxFixed === null ? (
              <>
                <Words>{words.repeat}</Words>
                {/* A block that is there: only this date stands first and is chosen first, then some weeks, then every week (plans/190). */}
                {box.ref ? <Tick radio label={onlyWords(box.day, said)} checked={box.scope === "date"} onChange={() => inBox({ scope: "date" })} /> : null}
                {box.ref && weeksFit >= 2 ? (
                  // "For [3] weeks": the number stands inside the sentence (the founder, 29 December 2026). Going into it or a digit typed chooses it.
                  <TickNumber
                    {...forWeeksParts(said)}
                    said={forWeeksSaid(weeksOf(box.weeks), said)}
                    numberLabel={words.weeksNumber}
                    checked={box.scope === "weeks"}
                    onChoose={() => box.scope !== "weeks" && inBox({ scope: "weeks" })}
                    value={box.weeks}
                    maxLength={3}
                    onChangeText={(weeks) => inBox({ scope: "weeks", weeks: weeks.replace(/\D/g, "") })}
                    onBlur={() => inBox({ weeks: String(weeksOf(box.weeks)) })}
                  />
                ) : null}
                <Tick radio label={box.ref ? everyWords(weekdayOfDay(box.day), said) : words.everyWeek} checked={box.scope === "usual"} onChange={() => inBox({ scope: "usual" })} />
                {/* A new block for every week: the same hours on several days in one go, a tick for each day (plans/75-easier-to-use.md, Part 5a). */}
                {box.ref === null && box.scope === "usual" ? (
                  <View style={styles.weekdays}>
                    {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                      <Tick key={weekday} label={weekdaySaid(weekday, "long", language)} checked={box.weekdays.includes(weekday)} onChange={(on) => inBox({ weekdays: on ? [...box.weekdays.filter((one) => one !== weekday), weekday] : box.weekdays.filter((one) => one !== weekday) })} />
                    ))}
                  </View>
                ) : null}
                {box.ref ? null : <Tick radio label={onlyWords(box.day, said)} checked={box.scope === "date"} onChange={() => inBox({ scope: "date" })} />}
              </>
            ) : (
              <Words soft>{boxFixed === "date" ? words.ownNote : words.farNote}</Words>
            )}
            {/* Who can book these hours: one of two (the founder, 14 December 2026). What "Members only" means is said once it is chosen. */}
            {tick ? (
              <>
                <Words>{words.whoTitle}</Words>
                <Tick radio label={words.everyone} checked={!box.membersOnly} onChange={() => inBox({ membersOnly: false })} />
                <Tick radio label={tick.label} checked={box.membersOnly} onChange={() => inBox({ membersOnly: true })} />
                {/* (Only for every week: hours for one date do not count toward the room she has for members.) */}
                {box.membersOnly && box.scope === "usual" ? <Words soft>{tick.hint}</Words> : null}
              </>
            ) : null}
          </>
        ) : dayBox && dayShown ? (
          <>
            <Words>{dayShown.own ? (dayShown.blocks.length === 0 ? words.isClosed : words.hasOwn) : words.followsUsual}</Words>
            {dayShown.blocks.map((block) => (
              <Words key={refKey(block.ref)}>• {listedWords(block, said)}</Words>
            ))}
            <Button label={hours.addHours} kind="plain" onPress={() => openBox(dayBox, null, { startMinute: 540, endMinute: 600, membersOnly: membersNow })} />
            {dayShown.own && !noUsual ? (
              <Button
                label={words.backToUsual}
                kind="plain"
                onPress={() => {
                  onDraft(backToUsual(saved, draft, dayBox));
                  closeBoxes();
                }}
              />
            ) : null}
            {dayBox <= last && dayShown.blocks.length > 0 && !noClose ? (
              <Button
                label={words.closeDate}
                kind="plain"
                onPress={() => {
                  onDraft(closeDate(saved, draft, dayBox));
                  closeBoxes();
                }}
              />
            ) : null}
            {noClose || (dayShown.own && noUsual) ? <Words soft>{grid.membersLocked}</Words> : null}
          </>
        ) : null}
      </CalendarBox>
    </View>
  );
}

function Key({ fill, words, line, round }: { fill: string; words: string; line?: string; round?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.key}>
      <View style={[styles.keyBox, { backgroundColor: fill }, line ? { borderWidth: 1, borderStyle: "dashed", borderColor: line } : null, round ? styles.keyRound : null]} />
      <Text style={[styles.tiny, { color: colors.soft }]}>{words}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 10 },
  top: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  months: { fontSize: type.body, fontWeight: "700" },
  moves: { flexDirection: "row", alignItems: "center", gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  faint: { opacity: 0.4 },
  arrow: { fontSize: 22, lineHeight: 26 },
  todayButton: { minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  small: { fontSize: type.small, lineHeight: 20 },
  tiny: { fontSize: 12, lineHeight: 16 },
  bold: { fontWeight: "700" },
  line: { fontSize: type.body, lineHeight: 24, fontWeight: "700" },
  heads: { flexDirection: "row" },
  // Wide enough for "12 PM" at the grid's largest text.
  gutter: { width: 52 },
  head: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4, borderBottomWidth: 1 },
  headWords: { fontSize: 12 },
  headMark: { fontSize: 10, lineHeight: 14 },
  grid: { flexDirection: "row" },
  hour: { position: "absolute", end: 6, fontSize: 11 },
  column: { flex: 1, borderStartWidth: 1 },
  hourLine: { position: "absolute", start: 0, end: 0, height: 1 },
  block: { position: "absolute", start: 1, end: 1, borderRadius: 6, paddingHorizontal: 3, overflow: "hidden" },
  lifted: { opacity: 0.7 },
  membersNow: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  ghost: { borderWidth: 1, borderStyle: "dashed", backgroundColor: "rgba(187,247,208,0.6)" },
  blockWords: { fontSize: 11, lineHeight: 13 },
  edge: { position: "absolute", start: 0, end: 0, height: EDGE, alignItems: "center", justifyContent: "center" },
  grip: { width: 20, height: 3, borderRadius: 2, backgroundColor: "rgba(22,101,52,0.45)" },
  taken: { position: "absolute", start: 10, end: 1, borderRadius: 4, backgroundColor: TAKEN },
  waiting: { position: "absolute", end: 2, minWidth: 16, height: 16, borderRadius: 8, borderWidth: 1, paddingHorizontal: 3, alignItems: "center", justifyContent: "center" },
  spot: { position: "absolute", end: 2, minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  spotWords: { fontSize: 12, fontWeight: "700", lineHeight: 16 },
  waitingWords: { fontSize: 10, fontWeight: "700", lineHeight: 14 },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyBox: { width: 12, height: 12, borderRadius: 3 },
  keyRound: { borderRadius: 6 },
  weekdays: { marginStart: 24 },
});
