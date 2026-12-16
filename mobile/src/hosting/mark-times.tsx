import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppProposeTimes } from "../../../src/lib/app-door/types";
import { addDays, CALENDAR, daysInView, dayToMoveTo, segmentsOf } from "../../../src/lib/home/calendar";
import { clockWords, dayLong, GRID_WORDS, minutesOfField } from "../../../src/lib/home/hours-draft";
import { canMarkDay, cutToLimits, fieldsOf, type Marked, markLimits, tappedMark, withMarked } from "../../../src/lib/home/propose-draft";
import { dayOf } from "../../../src/lib/home/rules";
import { Button, TextLink, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { WhenField } from "@/ui/when";

const HOUR = CALENDAR.hourPixels;
const DAY = 24 * 3_600_000;
/** The hours drawn at first: 7 in the morning to 10 at night, and as much more as open hours or a marked time reach. "Show the whole day" draws all 24. */
const DAYTIME = { from: 7, to: 22 } as const;
const GRID_TEXT = 1.3;
/** The same in light and dark, as on the website's form: open hours green, what is marked orange, taken grey, too soon or too far faint. */
const OPEN = "#bbf7d0";
const MARK = { fill: "#c2410c", ink: "#ffffff" } as const;
const TAKEN = "#a8a29e";
const TYPED_CLOSE = "Close";
const SHUT = "rgba(120,113,108,0.22)";

/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const dayName = (day: string) => plainDay(day).toLocaleDateString(undefined, { weekday: "short", day: "numeric", timeZone: "UTC" });
const monthsOf = (days: string[]) => [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
const spans = (all: AppProposeTimes["open"]) => all.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));

/** What goes to the server: the clock the times were marked on, and each time as it would be typed. */
export type MarkedSent = { zone: string; stretches: { start: string; end: string }[] };

/**
 * The form of "Propose another time" in the app (plans/131-propose-all-free-times.md, part 3), for a waiting request
 * and for a booked call, by the rules the website's form uses (`src/lib/home/propose-draft`).
 *
 * Three days across, the hours down, on the clock the server names. Green is the host's open hours: for a host they
 * are part of what she sends whatever is drawn; for a customer they show where the two may meet. Grey is what the
 * person is taken for; the faint part is too soon or too far ahead. A tap marks the whole hour it landed in (or as
 * long as the call, if that is longer); a drag scrolls the screen. Each marked time is a line under the calendar with
 * "Remove". The same can be typed: a day, a start and an end.
 *
 * Nothing is sent before the button is pressed, and the server decides: what the calendar shows is a hint from what
 * the screen was sent. Each screen draws this with the calendar's clock as its `key`, so a time marked under one
 * time zone is never sent under another.
 */
export function MarkTimes({ times, busy, disabled, onSend }: { times: AppProposeTimes; busy: boolean; disabled: boolean; onSend: (sent: MarkedSent) => void }) {
  const colors = useColors();
  const { timeZone, today, minutes, words } = times;
  const limits = useMemo(() => markLimits(times.earliest, times.latest, timeZone, minutes), [times.earliest, times.latest, timeZone, minutes]);
  const [marked, setMarked] = useState<Marked[]>([]);
  const [said, setSaid] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const [typed, setTyped] = useState({ day: "", from: "", to: "" });
  /** Whether the fields for typing a time are open. */
  const [typing, setTyping] = useState(false);

  // The days first shown begin with the earliest start, or with the day the calendar is asked to open on if that is later.
  const soonest = limits.earliest.day > today ? limits.earliest.day : today;
  const opensDay = dayOf(new Date(times.opensOn), timeZone);
  const wanted = shown ?? (opensDay > soonest && opensDay <= limits.latestDay ? opensDay : soonest);
  const days = daysInView(wanted < today ? today : wanted, 3, 0);
  const firstDay = days[0];
  const canPut = (day: string) => canMarkDay(day, limits);

  /** One more time goes onto the calendar, cut to what can really be chosen. What is then too short for the call is not added, and the person reads why. */
  const put = (one: Marked): boolean => {
    const cut = cutToLimits(one, limits);
    if (!cut) {
      setSaid(words.tooShort);
      return false;
    }
    setSaid(null);
    setMarked((all) => withMarked(all, cut));
    return true;
  };
  const addTyped = () => {
    const from = minutesOfField(typed.from);
    const to = minutesOfField(typed.to, true);
    if (!typed.day || from === null || to === null) {
      setSaid(words.tooShort);
      return;
    }
    if (!put({ day: typed.day, from, to })) return;
    setShown(typed.day);
    setTyped({ day: typed.day, from: "", to: "" });
  };

  const openParts = segmentsOf(spans(times.open), days, timeZone);
  const takenParts = segmentsOf(spans(times.taken), days, timeZone);
  const shut = segmentsOf(
    [
      { startsAt: new Date(Date.parse(times.earliest) - 10 * DAY), endsAt: new Date(times.earliest) },
      { startsAt: new Date(times.latest), endsAt: new Date(Date.parse(times.latest) + 10 * DAY) },
    ],
    days,
    timeZone,
  );
  const inView = marked.filter((one) => days.includes(one.day));
  // The hours drawn: daytime, and as much earlier or later as the open hours and the marked times in view reach.
  const reach = [...openParts, ...inView];
  const fromHour = whole ? 0 : Math.min(DAYTIME.from, ...reach.map((part) => Math.floor(part.from / 60)));
  const toHour = whole ? 24 : Math.max(DAYTIME.to, ...reach.map((part) => Math.ceil(part.to / 60)));
  const height = (toHour - fromHour) * HOUR;
  const place = (part: { from: number; to: number }) => {
    const from = Math.max(part.from, fromHour * 60);
    const to = Math.min(part.to, toHour * 60);
    return to > from ? { top: ((from - fromHour * 60) / 60) * HOUR, height: Math.max(((to - from) / 60) * HOUR - 1, 6) } : null;
  };
  const round = [styles.round, { borderColor: colors.edge }];
  const noBefore = firstDay <= today;
  const noAfter = addDays(firstDay, 3) > limits.latestDay;
  // Short enough for one line beside "Remove" on a phone: "Sat, Dec 19, 7:00 PM to 8:00 PM". A screen reader is read the whole day.
  const lineOf = (one: Marked) => `${dayShort(one.day)}, ${clockWords(one.from)} to ${clockWords(one.to)}`;
  const longLineOf = (one: Marked) => `${dayLong(one.day)}, ${clockWords(one.from)} to ${clockWords(one.to)}`;

  return (
    <View style={styles.all}>
      <Words>{words.included}</Words>
      <Words soft>{words.how}</Words>
      <View style={styles.top}>
        <Text style={[styles.months, { color: colors.text }]}>{monthsOf(days)}</Text>
        <View style={styles.moves}>
          <Pressable accessibilityRole="button" accessibilityLabel="The three days before" accessibilityState={{ disabled: noBefore }} disabled={noBefore} style={[round, noBefore ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, -1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>‹</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="The three days after" accessibilityState={{ disabled: noAfter }} disabled={noAfter} style={[round, noAfter ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, 1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>›</Text>
          </Pressable>
        </View>
      </View>

      {/* For the eye: a screen reader has the typed fields and the list of marked times below. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.heads}>
          <View style={styles.gutter} />
          {days.map((one) => (
            <View key={one} style={[styles.head, { borderBottomColor: colors.edge }, canPut(one) ? null : styles.faint]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.headWords, { color: one === today ? colors.accentDeep : colors.soft }, one === today ? styles.bold : null]}>
                {dayName(one)}
              </Text>
            </View>
          ))}
        </View>
        <View style={[styles.grid, { height }]}>
          <View style={[styles.gutter, { height }]}>
            {Array.from({ length: toHour - fromHour }, (_, index) =>
              index === 0 ? null : (
                <Text key={index} numberOfLines={1} maxFontSizeMultiplier={GRID_TEXT} style={[styles.hour, { top: index * HOUR - 8, color: colors.soft }]}>
                  {new Date(Date.UTC(2020, 0, 1, fromHour + index)).toLocaleTimeString(undefined, { hour: "numeric", timeZone: "UTC" })}
                </Text>
              ),
            )}
          </View>
          {days.map((one) => (
            <View key={one} style={[styles.column, { height, borderLeftColor: colors.line }, canPut(one) ? null : styles.faint]}>
              {/* A tap marks the hour it landed in: a quarter of an hour is smaller than a fingertip here, and a time to the minute can be typed below. Everything drawn over this lets the tap through. */}
              <Pressable accessible={false} importantForAccessibility="no" disabled={disabled || busy || !canPut(one)} style={StyleSheet.absoluteFill} onPress={(event) => put(tappedMark(one, (fromHour + Math.floor(event.nativeEvent.locationY / HOUR)) * 60, minutes))} />
              {Array.from({ length: toHour - fromHour }, (_, index) => (
                <View key={index} pointerEvents="none" style={[styles.hourLine, { top: index * HOUR, backgroundColor: colors.line }]} />
              ))}
              {openParts
                .filter((part) => part.day === one)
                .map((part, index) => {
                  const where = place(part);
                  return where ? <View key={`open${index}`} pointerEvents="none" style={[styles.block, where, { backgroundColor: OPEN }]} /> : null;
                })}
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
              {inView
                .filter((part) => part.day === one)
                .map((part) => {
                  const where = place(part);
                  return where ? (
                    <View key={`mark${part.from}`} pointerEvents="none" style={[styles.block, where, { backgroundColor: MARK.fill, opacity: 0.88 }]}>
                      <Text allowFontScaling={false} style={styles.markWords}>
                        {clockWords(part.from)}
                      </Text>
                    </View>
                  ) : null;
                })}
            </View>
          ))}
        </View>
      </View>

      <TextLink label={whole ? GRID_WORDS.fewerHours : GRID_WORDS.wholeDay} onPress={() => setWhole(!whole)} />
      <View style={styles.keys}>
        <Key fill={OPEN} words={words.keyOpen} />
        <Key fill={MARK.fill} words={words.keyExtra} />
        {/* Only what she can do something with is named. Grey (she is busy) and faint (too soon, too far ahead) need no words: a tap there does nothing (the founder, 15 December 2026). */}
      </View>

      <View style={styles.list}>
        {marked.length === 0 ? <Words soft>{words.noExtra}</Words> : null}
        {marked.map((one) => (
          <View key={`${one.day}:${one.from}`} style={styles.line}>
            <Text accessibilityLabel={longLineOf(one)} style={[styles.lineWords, { color: colors.text }]}>
              {lineOf(one)}
            </Text>
            <TextLink label={words.remove} onPress={() => setMarked((all) => all.filter((other) => other !== one))} />
          </View>
        ))}
      </View>
      {said ? (
        <Text accessibilityLiveRegion="polite" style={[styles.said, { color: colors.danger }]}>
          {said}
        </Text>
      ) : null}

      {/* Typing a time is the way for a time to the minute, and for someone who cannot tap the calendar. Folded, so the screen stays short for everyone else. */}
      <TextLink label={typing ? TYPED_CLOSE : words.typed.legend.replace(/:$/, "")} onPress={() => setTyping(!typing)} />
      {typing ? (
        <View style={styles.typed}>
          <WhenField label={words.typed.day} kind="day" value={typed.day} onChange={(day) => setTyped({ ...typed, day })} disabled={disabled || busy} />
          <View style={styles.clocks}>
            <View style={styles.clock}>
              <WhenField label={words.typed.from} kind="clock" value={typed.from} onChange={(from) => setTyped({ ...typed, from })} disabled={disabled || busy} />
            </View>
            <View style={styles.clock}>
              <WhenField label={words.typed.to} kind="clock" value={typed.to} onChange={(to) => setTyped({ ...typed, to })} disabled={disabled || busy} />
            </View>
          </View>
          <Button label={words.typed.add} kind="plain" disabled={disabled || busy} onPress={addTyped} />
        </View>
      ) : null}

      <Words soft>{words.hint}</Words>
      <Button label={words.send} busy={busy} disabled={disabled} onPress={() => onSend({ zone: timeZone, stretches: marked.map(fieldsOf) })} />
    </View>
  );
}

function Key({ fill, words }: { fill: string; words: string }) {
  const colors = useColors();
  return (
    <View style={styles.key}>
      <View style={[styles.keyBox, { backgroundColor: fill }]} />
      <Text style={[styles.tiny, { color: colors.soft }]}>{words}</Text>
    </View>
  );
}

/** "Sat, Dec 19" for the day "2026-12-19". */
function dayShort(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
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
  hour: { position: "absolute", right: 6, fontSize: 11 },
  column: { flex: 1, borderLeftWidth: 1 },
  hourLine: { position: "absolute", left: 0, right: 0, height: 1 },
  band: { position: "absolute", left: 0, right: 0 },
  block: { position: "absolute", left: 1, right: 1, borderRadius: 6, paddingHorizontal: 3, overflow: "hidden" },
  markWords: { fontSize: 11, lineHeight: 13, fontWeight: "700", color: MARK.ink },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyBox: { width: 12, height: 12, borderRadius: 3 },
  list: { gap: 4 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  lineWords: { fontSize: type.body, flex: 1 },
  said: { fontSize: type.small, lineHeight: 20, fontWeight: "700" },
  typed: { gap: 8 },
  clocks: { flexDirection: "row", gap: 10 },
  clock: { flex: 1 },
});
