import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCalendar } from "../../../src/lib/app-door/types";
import { addDays, CALENDAR, daysInView, dayToMoveTo, minuteOfDay, segmentsOf } from "../../../src/lib/home/calendar";
import { clockTimeSaid } from "../../../src/lib/home/day-names";
import { fieldOfStart, isBefore, type KeepStart, partsOf, startOfField, startPressed, touchesTaken } from "../../../src/lib/home/keep-draft";
import { chosenSaid } from "../../../src/lib/home/kept-time-words";
import { dayOf } from "../../../src/lib/home/rules";
import { ownTagNow } from "@/lib/date-locale";
import { useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { arrowSigns } from "@/lib/turn-rules";
import { TextLink, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

const HOUR = CALENDAR.hourPixels;
const DAY = 24 * 3_600_000;
/** The hours drawn at first: 7 in the morning to 10 at night, as on the calendar of her hours. "Show the whole day" draws all 24. */
const DAYTIME = { from: 7, to: 22 } as const;
const GRID_TEXT = 1.3;
/** The same in light and dark, as the calendar of her hours: what she is taken for, what is too soon or too far, and the call she is placing. */
const TAKEN = "#a8a29e";
const SHUT = "rgba(120,113,108,0.22)";
const BLOCK = { fill: "#c2410c", stopped: "#b91c1c", ink: "#ffffff", rest: "rgba(255,237,213,0.7)", line: "#9a3412" } as const;
/** A time somebody asked for that she has not answered yet: an outline, because it takes none of her time. */
const ASKED = { fill: "rgba(255,237,213,0.4)", line: "#c2410c" } as const;

/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
// `locale`: how the app writes a date in the language in effect (`useDateLocale`); undefined is the phone's own way, as it always was.
const dayName = (day: string, locale: string | undefined) => plainDay(day).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
const monthsOf = (days: string[], locale: string | undefined) => [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");

type Week = NonNullable<AppCalendar["kept"]["week"]>;

/**
 * The calendar on which a host chooses the time she keeps for one person, in the app
 * (plans/97-keep-a-time-on-a-calendar.md, part 2), by the rules the website's calendar uses
 * (`src/lib/home/keep-draft`). "Propose another time" on a request chooses its time on the same calendar
 * (plans/102-propose-on-a-calendar.md, part 2): there it also draws the requests that still wait for her (`asked`,
 * outlines that stand in the way of nothing) and opens on the day of the time that was asked for (`opensOn`).
 *
 * Three days across, the hours down, in her calendar's time zone. Grey is what she is taken for (the break after
 * each call included); the faint part is too soon or too far ahead. A tap puts the call where it landed, on the
 * quarter of an hour at or before it; a drag scrolls the screen, as on the calendar of her hours. The block and the
 * day-and-time field of the screen hold the same time (`start`).
 *
 * What it says about "taken" and "too soon" is a hint from what the screen was sent: the server decides when she
 * presses "Keep this time". The calendar is for the eye; a screen reader has the field and the line under it.
 *
 * Most of its words come with the screen, in her language (`week`). What it says by itself is the line under the
 * calendar (the area "kept-time"), the names of the two arrows (the area "home-calendar", which first wrote
 * them) and "Show the whole day" (the area "notify"); its days, months and hours are written the way of the
 * language in effect (plans/171, part 3, piece 3n).
 */
export function KeepWeek({
  week,
  start,
  minutes,
  lengthWords,
  disabled,
  onStart,
  asked,
  askedKey,
  opensOn,
}: {
  week: Week;
  /** "2026-12-10T15:00", or empty. */
  start: string;
  minutes: number;
  lengthWords: string;
  disabled: boolean;
  onStart: (start: string) => void;
  /** Times somebody asked her for that still wait for her answer, and what the key calls them. */
  asked?: { startsAt: string; endsAt: string }[];
  askedKey?: string;
  /** A moment whose day is in view when the calendar is first drawn (the time a request asked for). */
  opensOn?: string;
}) {
  const colors = useColors();
  // Written from the right (Arabic), the days run from the right by themselves; each arrow points to the side its days lie on (lib/turn-rules.ts).
  const signs = arrowSigns(useDirection());
  const language = useLanguage();
  const locale = useDateLocale();
  const said = useWords("kept-time");
  const arrows = useWords("home-calendar");
  const notify = useWords("notify");
  const { today, timeZone } = week;
  const earliest: KeepStart = { day: dayOf(new Date(week.earliest), timeZone), minute: minuteOfDay(new Date(week.earliest), timeZone) };
  const latest: KeepStart = { day: dayOf(new Date(week.latest), timeZone), minute: minuteOfDay(new Date(week.latest), timeZone) };
  const canPut = (day: string) => day >= today && day <= latest.day;
  const begun = startOfField(start);
  // A time already chosen when the calendar is drawn (the screen came back from another step) is in view from the start.
  const [shown, setShown] = useState<string | null>(() => (begun && canPut(begun.day) ? begun.day : null));
  const [whole, setWhole] = useState(false);

  // The days first shown begin with the earliest start: the days before it are all too soon. A day that has passed is never the first in view.
  // A later day asked to open on (the time of a request) comes first.
  const soonest = earliest.day > today ? earliest.day : today;
  const opensDay = opensOn ? dayOf(new Date(opensOn), timeZone) : null;
  const wanted = shown ?? (opensDay && opensDay > soonest && opensDay <= latest.day ? opensDay : soonest);
  const days = daysInView(wanted < today ? today : wanted, 3, 0);
  const firstDay = days[0];
  // A time chosen in the field under the calendar, on a day that is not in view, brings its days into view.
  const [seen, setSeen] = useState(start);
  if (seen !== start) {
    setSeen(start);
    if (begun && canPut(begun.day) && !days.includes(begun.day)) setShown(begun.day);
  }
  const taken = week.taken.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));

  const hint = (() => {
    if (!begun) return null;
    if (week.hints.tooSoon && isBefore(begun, earliest)) return week.hints.tooSoon;
    if (isBefore(latest, begun)) return week.hints.tooFar;
    return touchesTaken(begun, minutes + week.breakMinutes, segmentsOf(taken, [begun.day, addDays(begun.day, 1)], timeZone)) ? week.hints.taken : null;
  })();

  const blockParts = begun ? partsOf(begun, 0, minutes) : [];
  const restParts = begun ? partsOf(begun, minutes, minutes + week.breakMinutes) : [];
  const takenParts = segmentsOf(taken, days, timeZone);
  const askedParts = segmentsOf(
    (asked ?? []).map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) })),
    days,
    timeZone,
  );
  const shut = segmentsOf(
    [
      { startsAt: new Date(Date.parse(week.earliest) - 10 * DAY), endsAt: new Date(week.earliest) },
      { startsAt: new Date(week.latest), endsAt: new Date(Date.parse(week.latest) + 10 * DAY) },
    ],
    days,
    timeZone,
  );
  // The hours drawn: daytime, and as much earlier or later as the call she is placing, or a time that was asked for, reaches.
  const drawn = [...blockParts, ...restParts, ...askedParts].filter((part) => days.includes(part.day));
  const fromHour = whole ? 0 : Math.min(DAYTIME.from, ...drawn.map((part) => Math.floor(part.from / 60)));
  const toHour = whole ? 24 : Math.max(DAYTIME.to, ...drawn.map((part) => Math.ceil(part.to / 60)));
  const height = (toHour - fromHour) * HOUR;
  const place = (part: { from: number; to: number }) => {
    const from = Math.max(part.from, fromHour * 60);
    const to = Math.min(part.to, toHour * 60);
    return to > from ? { top: ((from - fromHour * 60) / 60) * HOUR, height: Math.max(((to - from) / 60) * HOUR - 1, 6) } : null;
  };
  const round = [styles.round, { borderColor: colors.edge }];
  const noBefore = firstDay <= today;
  const noAfter = addDays(firstDay, 3) > latest.day;

  return (
    <View style={styles.all}>
      <Words soft>{week.how}</Words>
      <View style={styles.top}>
        <Text style={[styles.months, { color: colors.text }]}>{monthsOf(days, locale)}</Text>
        <View style={styles.moves}>
          <Pressable accessibilityRole="button" accessibilityLabel={arrows.threeBefore} accessibilityState={{ disabled: noBefore }} disabled={noBefore} style={[round, noBefore ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, -1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.before}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={arrows.threeAfter} accessibilityState={{ disabled: noAfter }} disabled={noAfter} style={[round, noAfter ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, 1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.after}</Text>
          </Pressable>
        </View>
      </View>

      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.heads}>
          <View style={styles.gutter} />
          {days.map((one) => (
            <View key={one} style={[styles.head, { borderBottomColor: colors.edge }, canPut(one) ? null : styles.faint]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.headWords, { color: one === today ? colors.accentDeep : colors.soft }, one === today ? styles.bold : null]}>
                {dayName(one, locale)}
              </Text>
            </View>
          ))}
        </View>
        <View style={[styles.grid, { height }]}>
          <View style={[styles.gutter, { height }]}>
            {Array.from({ length: toHour - fromHour }, (_, index) =>
              index === 0 ? null : (
                <Text key={index} numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.hour, { top: index * HOUR - 8, color: colors.soft }]}>
                  {new Date(Date.UTC(2020, 0, 1, fromHour + index)).toLocaleTimeString(locale, { hour: "numeric", timeZone: "UTC" })}
                </Text>
              ),
            )}
          </View>
          {days.map((one) => (
            <View key={one} style={[styles.column, { height, borderStartColor: colors.line }, canPut(one) ? null : styles.faint]}>
              {/* A tap puts the call where it landed. Everything drawn over this lets the tap through. */}
              <Pressable accessible={false} importantForAccessibility="no" disabled={disabled || !canPut(one)} style={StyleSheet.absoluteFill} onPress={(event) => onStart(fieldOfStart({ day: one, minute: startPressed(fromHour * 60 + (event.nativeEvent.locationY / HOUR) * 60) }))} />
              {Array.from({ length: toHour - fromHour }, (_, index) => (
                <View key={index} pointerEvents="none" style={[styles.hourLine, { top: index * HOUR, backgroundColor: colors.line }]} />
              ))}
              {shut
                .filter((part) => part.day === one)
                .map((part, index) => {
                  const where = place(part);
                  return where ? <View key={`shut${index}`} pointerEvents="none" style={[styles.band, where, { backgroundColor: SHUT }]} /> : null;
                })}
              {takenParts
                .filter((part) => part.day === one)
                .map((part, index) => {
                  const where = place(part);
                  return where ? <View key={`taken${index}`} pointerEvents="none" style={[styles.block, where, { backgroundColor: TAKEN }]} /> : null;
                })}
              {askedParts
                .filter((part) => part.day === one)
                .map((part, index) => {
                  const where = place(part);
                  return where ? <View key={`asked${index}`} pointerEvents="none" style={[styles.block, styles.asked, where]} /> : null;
                })}
              {restParts
                .filter((part) => part.day === one)
                .map((part) => {
                  const where = place(part);
                  return where ? <View key={`rest${part.from}`} pointerEvents="none" style={[styles.block, styles.rest, where]} /> : null;
                })}
              {blockParts
                .filter((part) => part.day === one)
                .map((part) => {
                  const where = place(part);
                  return where ? (
                    <View key={`block${part.from}`} pointerEvents="none" style={[styles.block, where, { backgroundColor: hint ? BLOCK.stopped : BLOCK.fill }]}>
                      <Text allowFontScaling={false} style={styles.blockWords}>
                        {begun && part.day === begun.day ? clockTimeSaid(begun.minute, language, ownTagNow()) : ""}
                      </Text>
                    </View>
                  ) : null;
                })}
            </View>
          ))}
        </View>
      </View>

      {/* ("Show fewer hours" and "Show the whole day" are said once, by the small week of "Notify me": the area "notify".) */}
      <TextLink label={whole ? notify.fewerHours : notify.wholeDay} onPress={() => setWhole(!whole)} />
      <View style={styles.keys}>
        <Key fill={TAKEN} words={week.keys.taken} />
        <Key fill={SHUT} words={week.keys.shut} />
        {asked && askedKey ? <Key fill={ASKED.fill} line={ASKED.line} words={askedKey} /> : null}
        <Key fill={BLOCK.fill} words={week.keys.block} />
      </View>
      {begun ? (
        <Text accessibilityLiveRegion="polite" style={[styles.said, { color: hint ? colors.danger : colors.soft }, hint ? styles.bold : null]}>
          {chosenSaid(said, begun, { minutes, said: lengthWords }, hint, language, ownTagNow())}
        </Text>
      ) : null}
    </View>
  );
}

function Key({ fill, line, words }: { fill: string; /** A dashed edge, for what is only an outline on the calendar. */ line?: string; words: string }) {
  const colors = useColors();
  return (
    <View style={styles.key}>
      <View style={[styles.keyBox, { backgroundColor: fill }, line ? { borderWidth: 1, borderStyle: "dashed", borderColor: line } : null]} />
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
  tiny: { fontSize: 12, lineHeight: 16 },
  bold: { fontWeight: "700" },
  heads: { flexDirection: "row" },
  // Wide enough for "12 PM" at the grid's largest text.
  gutter: { width: 52 },
  head: { flex: 1, minHeight: 32, alignItems: "center", justifyContent: "flex-end", paddingBottom: 4, borderBottomWidth: 1 },
  headWords: { fontSize: 12 },
  grid: { flexDirection: "row" },
  hour: { position: "absolute", end: 6, fontSize: 11 },
  column: { flex: 1, borderStartWidth: 1 },
  hourLine: { position: "absolute", start: 0, end: 0, height: 1 },
  band: { position: "absolute", start: 0, end: 0 },
  block: { position: "absolute", start: 1, end: 1, borderRadius: 6, paddingHorizontal: 3, overflow: "hidden" },
  rest: { backgroundColor: BLOCK.rest, borderWidth: 1, borderStyle: "dashed", borderColor: BLOCK.line },
  asked: { backgroundColor: ASKED.fill, borderWidth: 2, borderStyle: "dashed", borderColor: ASKED.line },
  blockWords: { fontSize: 11, lineHeight: 13, fontWeight: "700", color: BLOCK.ink },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyBox: { width: 12, height: 12, borderRadius: 3 },
  said: { fontSize: type.small, lineHeight: 20 },
});
