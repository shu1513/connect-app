import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppProposeTimes } from "../../../src/lib/app-door/types";
import { addDays, CALENDAR, daysInView, dayToMoveTo, segmentsOf } from "../../../src/lib/home/calendar";
import { ENGLISH } from "../../../src/lib/home/languages";
import { canMarkDay, cutToLimits, fieldsOf, type Marked, markedLineSaid, markLimits, tappedMark, withMarked } from "../../../src/lib/home/propose-draft";
import { dayOf } from "../../../src/lib/home/rules";
import { clockSaid } from "../../../src/lib/home/time-words";
import { zoneSaid } from "../../../src/lib/home/zone-list";
import { ownTagNow } from "@/lib/date-locale";
import { useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { arrowSigns } from "@/lib/turn-rules";
import { noteToSend } from "@/lib/proposal-rules";
import { Button, Field, Notice, TextLink, useKeepInSight, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

const HOUR = CALENDAR.hourPixels;
const DAY = 24 * 3_600_000;
/** The hours drawn at first: 7 in the morning to 10 at night, and as much more as open hours or a marked time reach. "Show the whole day" draws all 24. */
const DAYTIME = { from: 7, to: 22 } as const;
const GRID_TEXT = 1.3;
/** The same in light and dark, as on the website's form: open hours green, what is marked orange, taken grey, too soon or too far faint. */
const OPEN = "#bbf7d0";
const MARK = { fill: "#c2410c", ink: "#ffffff" } as const;
const TAKEN = "#a8a29e";
const SHUT = "rgba(120,113,108,0.22)";

/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
// (`locale`: how the language in effect writes a date; undefined is the phone's own way.)
const dayName = (day: string, locale: string | undefined) => plainDay(day).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
const monthsOf = (days: string[], locale: string | undefined) => [...new Set([days[0], days[days.length - 1]].map((one) => plainDay(one).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })))].join(" – ");
const spans = (all: AppProposeTimes["open"]) => all.map((one) => ({ startsAt: new Date(one.startsAt), endsAt: new Date(one.endsAt) }));

/** What goes to the server: the clock the times were marked on, and each time as it would be typed. */
export type MarkedSent = { zone: string; stretches: { start: string; end: string }[]; note?: string };

/**
 * The form of "Propose another time" in the app (plans/131-propose-all-free-times.md, part 3), for a waiting request
 * and for a booked call, by the rules the website's form uses (`src/lib/home/propose-draft`).
 *
 * Over the calendar stand the month, the plain name of its time zone, and the key, whose second line also says how
 * a time is added. Until 21 December 2026 two sentences stood there; the founder had them removed ("seems
 * unnecessary", plans/156-propose-in-its-own-box.md).
 *
 * Three days across, the hours down, on the clock the server names. Green is the host's open hours: for a host they
 * are part of what she sends whatever is drawn; for a customer they show where the two may meet. Grey is what the
 * person is taken for; the faint part is too soon or too far ahead. A tap marks the whole hour it landed in (or as
 * long as the call, if that is longer); a drag scrolls the screen. Each marked time is a line under the calendar with
 * "Remove". (A time could also be typed until 16 December 2026; the founder had that removed, on the website too.)
 *
 * Nothing is sent before the button is pressed, and the server decides: what the calendar shows is a hint from what
 * the screen was sent. Each screen draws this with the calendar's clock as its `key`, so a time marked under one
 * time zone is never sent under another.
 *
 * `note`: the field for a host's own words with the times, simply there (no link to unfold), as in the box of
 * "Decline". `onDirty`: told whether something is marked or typed that leaving the screen would lose.
 *
 * The form's sentences are the server's (`times.words`), in the language the app asked with. What the form writes
 * itself is said in the language in effect (plans/171, part 3, piece 3p): the line of a marked time, the hour on
 * its block, the months and the days, and what a screen reader says for the two arrows.
 */
export function MarkTimes({ times, busy, disabled, refused = null, note, onSend, onDirty }: { times: AppProposeTimes; busy: boolean; disabled: boolean; /** The server's sentence when it refused what was sent: right above the send button. */ refused?: string | null; note?: { label: string; max: number } | null; onSend: (sent: MarkedSent) => void; onDirty?: (dirty: boolean) => void }) {
  const [noteText, setNoteText] = useState("");
  const colors = useColors();
  // Written from the right (Arabic), the days run from the right by themselves; each arrow points to the side its days lie on (lib/turn-rules.ts).
  const signs = arrowSigns(useDirection());
  const language = useLanguage();
  const locale = useDateLocale();
  const own = useWords("propose-form");
  const time = useWords("time");
  // (The two arrows are named as on the home page's calendar, which shows three days too.)
  const calendar = useWords("home-calendar");
  // ("Show the whole day" and "Show fewer hours" are said once, by the calendar of "Notify me".)
  const notify = useWords("notify");
  const zones = useWords("zones");
  const { timeZone, today, minutes, words } = times;
  const limits = useMemo(() => markLimits(times.earliest, times.latest, timeZone, minutes), [times.earliest, times.latest, timeZone, minutes]);
  const [marked, setMarked] = useState<Marked[]>([]);
  const [said, setSaid] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  // While she types her note, the field and the send button under it stay above the keyboard (found on the iPhone
  // walk of plans/156: at the bottom of the screen the keyboard came up over the field).
  const sendPart = useRef<ComponentRef<typeof View>>(null);
  const [typing, setTyping] = useState(false);
  useKeepInSight(sendPart, typing, noteText);
  const dirty = marked.length > 0 || noteText.trim() !== "";
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);
  // Gone from the screen (the calendar could not be shown any more): nothing of it is left to lose.
  useEffect(() => () => onDirty?.(false), [onDirty]);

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
  const lineOf = (one: Marked) => markedLineSaid(own, time, one, "weekdayShort", language, ownTagNow());
  const longLineOf = (one: Marked) => markedLineSaid(own, time, one, "weekdayLong", language, ownTagNow());
  // From a server before the zone's plain name: English reads the zone's own key with spaces, as it always did
  // here; another language gets the zone's plain name in that language (a key is what is saved, not what is said).
  const zoneFallback = language === ENGLISH ? timeZone.replace(/_/g, " ") : zoneSaid(zones, timeZone);

  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <View style={styles.when}>
          <Text style={[styles.months, { color: colors.text }]}>{monthsOf(days, locale)}</Text>
          {/* The clock the calendar runs on, by its plain name ("Pacific Time (Los Angeles)"); from a server before that name, the zone's own. */}
          <Text style={[styles.tiny, { color: colors.soft }]}>{typeof words.zone === "string" && words.zone !== "" ? words.zone : zoneFallback}</Text>
        </View>
        <View style={styles.moves}>
          <Pressable accessibilityRole="button" accessibilityLabel={calendar.threeBefore} accessibilityState={{ disabled: noBefore }} disabled={noBefore} style={[round, noBefore ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, -1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.before}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={calendar.threeAfter} accessibilityState={{ disabled: noAfter }} disabled={noAfter} style={[round, noAfter ? styles.faint : null]} onPress={() => setShown(dayToMoveTo(firstDay, 3, 1))}>
            <Text style={[styles.arrow, { color: colors.text }]}>{signs.after}</Text>
          </Pressable>
        </View>
      </View>

      {/* The key, over the calendar: its second line also says how a time is added. Only what she can do something with is named. Grey (she is busy) and faint (too soon, too far ahead) need no words: a tap there does nothing (the founder, 15 December 2026). */}
      <View style={styles.keys}>
        <Key fill={OPEN} words={words.keyOpen} />
        <Key fill={MARK.fill} words={words.keyExtra} />
      </View>

      {/* For the eye: a screen reader has the list of marked times below. (It cannot add a time since the typed fields were removed: see plans/131, "What is not built".) */}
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
              {/* A tap marks the hour it landed in: a quarter of an hour is smaller than a fingertip here. Everything drawn over this lets the tap through. */}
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
                        {clockSaid(time, part.from, language, ownTagNow())}
                      </Text>
                    </View>
                  ) : null;
                })}
            </View>
          ))}
        </View>
      </View>

      <TextLink label={whole ? notify.fewerHours : notify.wholeDay} onPress={() => setWhole(!whole)} />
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

      <View ref={sendPart} style={styles.all}>
        {note ? <Field label={note.label} value={noteText} onChangeText={setNoteText} maxLength={note.max} multiline numberOfLines={3} textAlignVertical="top" editable={!disabled} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} /> : null}
        <Words soft>{words.hint}</Words>
        {refused ? <Notice>{refused}</Notice> : null}
        <Button label={words.send} busy={busy} disabled={disabled} onPress={() => onSend({ zone: timeZone, stretches: marked.map(fieldsOf), ...noteToSend(note ? noteText : null) })} />
      </View>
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

const styles = StyleSheet.create({
  all: { gap: 10 },
  top: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  when: { flex: 1, gap: 2 },
  months: { fontSize: type.body, fontWeight: "700" },
  moves: { flexDirection: "row", alignItems: "center", gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  faint: { opacity: 0.4 },
  arrow: { fontSize: 22, lineHeight: 26 },
  tiny: { fontSize: 13, lineHeight: 18 },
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
  markWords: { fontSize: 11, lineHeight: 13, fontWeight: "700", color: MARK.ink },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  keyBox: { width: 12, height: 12, borderRadius: 3 },
  list: { gap: 4 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  lineWords: { fontSize: type.body, flex: 1 },
  said: { fontSize: type.small, lineHeight: 20, fontWeight: "700" },
});
