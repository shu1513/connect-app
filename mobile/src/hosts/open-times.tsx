import { useCalendars } from "expo-localization";
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { type Shown, foldedAfterPress, monthAfter, monthBefore, monthOf, openDays, opensEarlier, opensLater, partHeadingWords, showMonth, timesInParts, weeksOf, whatToShow } from "../../../src/lib/home/month";
import { chosenSaid, daySaid, goOnSaid, timeSaid, zoneLineNamed, zonesInside } from "../../../src/lib/home/open-times-words";
import { dayOf } from "../../../src/lib/home/rules";
import { say } from "../../../src/lib/home/say";
import { zoneList, zoneName } from "../../../src/lib/home/zone-list";
import { dateLocaleNow } from "@/lib/date-locale";
import { phoneZone } from "@/lib/home-rules";
import { phoneLanguages, useDateLocale, useDirection, useLanguage, useWords } from "@/lib/language";
import { arrowSigns, foldSign } from "@/lib/turn-rules";
import { calendarWeekStart } from "@/lib/host-rules";
import { Button, TextLink } from "@/ui/pieces";
import { ZoneList } from "@/ui/zone-list";
import { type, useColors } from "@/ui/theme";

/**
 * Green is a day with open times, blue is what the person has chosen: a day, and a time (the founder, 14 December
 * 2026; plans/120). The website's own two colours (src/components/warm-ui.css), the same in the light and the dark look:
 * each carries its own writing colour, so it reads on either.
 */
const OPEN = { fill: "#dcfce7", down: "#bbf7d0", ink: "#166534" };
const CHOSEN = { fill: "#2563eb", ink: "#ffffff" };

/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plain = (day: string) => new Date(`${day}T12:00:00Z`);
/**
 * The numbers in the calendar are the Gregorian calendar's. So are the names of its days and months, also where the
 * phone's language would count by another calendar (Persian, for one): the day pressed is the day named.
 */
const named = (day: string, parts: Intl.DateTimeFormatOptions) => plain(day).toLocaleDateString(dateLocaleNow(), { ...parts, calendar: "gregory", timeZone: "UTC" });
const dayName = (day: string) => named(day, { weekday: "long", month: "long", day: "numeric" });
const monthName = (month: string) => named(`${month}-15`, { month: "long", year: "numeric" });
/** 15 November 2026 is a Sunday: the short name of a day of the week (0 Sunday … 6 Saturday). */
const weekdayName = (weekday: number) => named(`2026-11-${15 + weekday}`, { weekday: "short" });
/** A time of day in the zone the days are grouped by, so a time and the day it stands under always agree. With `which`, also which clock ("PST"). */
const timeName = (iso: string, zone: string, which = false) => new Date(iso).toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit", timeZone: zone, ...(which ? { timeZoneName: "short" as const } : {}) });

/**
 * The open times as a month calendar (plans/70-open-times-calendar.md, part 3): the days with open
 * times can be touched, the others are grey, and the chosen day's times stand under the calendar.
 * It opens on the first open day; an arrow chooses its month's first open day. Everything is in the
 * phone's own time zone. The rules are the website's own (`src/lib/home/month.ts`, read as it is).
 *
 * `zone` and `now` are the screen's: the phone's time zone as it was when the times were last read, and the
 * screen's clock. They are handed in, not looked up here: what a piece looks up by itself while drawing is kept
 * for as long as the piece lives, so a phone carried to another zone, or a night passing, would not show.
 *
 * The screen reads the times again every minute. The chosen day stays while it still has times, and
 * gives way to the first open day only when it has none; the same when another length is chosen.
 *
 * A day with more than eight times has them under "Morning", "Afternoon" and "Evening" (the website's rule, in the
 * phone's time zone), and every time button has one width (plans/75-easier-to-use.md, choices F and G).
 *
 * `marked` times carry a star, with the words that say what the star means (a time for members
 * only). With `onChoose`, a time can be touched and leads on to asking for it; without it the times
 * are shown to read (her own page).
 *
 * With `goOn` ("Reserve"), a touch chooses the time (it turns blue), and a button with those words appears under
 * the times and leads on with it (plans/120-reserve-and-a-shorter-booking-step.md). `goOnName` is what a screen
 * reader is told in place of that word ("Reserve with your membership"), where a screen has two calendars: one
 * whole sentence, which the server says (plans/171, part 4, piece 4c).
 *
 * The calendar's own sentences are said in the language in effect (plans/171, piece 2e). `markedLabel`, `goOn` and
 * `goOnName` are the screen's own words, as it hands them in.
 *
 * With `under`, a touch chooses the time in the same way, and what `under` gives for it stands under the times in
 * the button's place: the request itself, with no other screen (plans/122-book-on-the-calendar.md).
 *
 * With `first`, the calendar opens with that time chosen: the time someone picked before signing up or signing in
 * (plans/147-sign-up-to-book.md).
 */
export function OpenTimes({ starts, zone, now, marked, markedLabel, onChoose, goOn, goOnName, under, first, onZone, onPick }: { /** With `under`: told each time a time is pressed, also the one already chosen. */ onPick?: () => void; starts: string[]; zone: string; now: number; marked?: string[]; markedLabel?: string; onChoose?: (iso: string) => void; goOn?: string; goOnName?: string; under?: (iso: string) => ReactNode; first?: string; /** A host's own page: the line that names the time zone opens the short list, and the screen is told the zone picked from it. */ onZone?: (zone: string) => void }) {
  const colors = useColors();
  // Written from the right (Arabic), the month's days run from the right by themselves; the arrows and the fold sign point the other way (lib/turn-rules.ts).
  const direction = useDirection();
  const signs = arrowSigns(direction);
  // Dates and clock times here follow the language in effect (plans/171, part 2, rule 7): drawn again when it changes.
  useDateLocale();
  // The names of the time zones in the language in effect (plans/171, piece 2a).
  const zoneWords = useWords("zones");
  const words = useWords("open-times");
  const language = useLanguage();
  // The day a week starts on (plans/70-open-times-calendar.md, part 4): asked of the phone itself, and again when its
  // settings change. In English the phone's own day, and Sunday when it gives none, as before; in another language
  // that language's custom, unless it is the phone's own language too (plans/171, piece 2e). Asked here, above the
  // line that draws nothing.
  const firstWeekday = calendarWeekStart(language, phoneLanguages(), useCalendars()[0]?.firstWeekday);
  const { fontScale } = useWindowDimensions();
  const open = useMemo(() => openDays(starts, zone), [starts, zone]);
  // `first`: the calendar opens on that time's day with the time chosen, while it is open; on her first open day otherwise.
  const [last, setLast] = useState<Shown | null>(() => {
    const day = first ? dayOf(new Date(first), zone) : null;
    return day ? { month: monthOf(day), day } : null;
  });
  // Counts the presses on a day: after each, the screen reader is taken to the day's heading, once it names that day.
  const [pressed, setPressed] = useState(0);
  // The parts of the day the person folded away ("Morning", "Afternoon", "Evening"): none when the screen opens.
  const [folded, setFolded] = useState<string[]>([]);
  // The time touched last. It counts only while the day shown still has it: another day, another length or a time
  // that was taken since leaves nothing chosen, and no button.
  const [picked, setPicked] = useState<string | null>(first ?? null);
  // Another time zone was picked (or the phone moved): a time that is chosen stays chosen, so the calendar goes to
  // the day it falls on there. With no time chosen, the day shown stays.
  const [lastZone, setLastZone] = useState(zone);
  // What is shown, as this very drawing knows it: the day set just below counts at once (Astra on plan 148: read a
  // moment later, the old day, with no times left on it there, sent the calendar to her first open day).
  let lastNow = last;
  if (lastZone !== zone) {
    setLastZone(zone);
    // Only a time that was the chosen one on the day shown: a time touched on Monday is not brought back when the
    // person has since opened Tuesday.
    if (picked !== null && starts.includes(picked) && last?.day === dayOf(new Date(picked), lastZone)) {
      const day = dayOf(new Date(picked), zone);
      lastNow = { month: monthOf(day), day };
      setLast(lastNow);
    }
  }
  // The short list of time zones, open under the line that names the zone.
  const [choosing, setChoosing] = useState(false);
  const dayHeading = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    // So the next swipe is the day's first time, and nobody has to go through the rest of the month.
    if (pressed > 0 && dayHeading.current) AccessibilityInfo.sendAccessibilityEvent(dayHeading.current, "focus");
  }, [pressed]);

  const shown = whatToShow(open, lastNow);
  // What is shown is kept, also a day nobody touched (the first open day counts as chosen): so times read again
  // later, with an earlier day open or a day's times back, never move the calendar away from a day that still has times.
  if (shown && (shown.month !== lastNow?.month || shown.day !== lastNow?.day)) setLast(shown);
  // The page writes its own sentence for a host with no open times, and never draws an empty calendar.
  if (!shown) return null;

  const isMarked = new Set(marked ?? []);
  // What a star on a time means, in the words of the screen that marks the times; null where no time is marked.
  const starMeans = isMarked.size > 0 && markedLabel ? markedLabel : null;
  // The phone's own zone: the short list is built around it, and it is always on the list.
  const phone = phoneZone();
  const today = dayOf(new Date(now), zone);
  const timesOf = new Map(open.map((one) => [one.day, one.starts]));
  const chosenName = shown.day ? dayName(shown.day) : null;
  const times = shown.day ? (timesOf.get(shown.day) ?? []) : [];
  // A time is chosen first (and not led on with at once) where a button or the request itself comes under the times.
  const chooses = Boolean(goOn) || Boolean(under);
  // The time the page opened with keeps its place under the times when it was taken since: what comes under it then
  // says so, where nothing at all would look as if no time had been chosen (plans/147-sign-up-to-book.md).
  const chosenTime = chooses && picked !== null && (times.includes(picked) || (picked === first && !starts.includes(picked))) ? picked : null;
  // On the night the clocks go back, two different moments have the same time of day: then each says which it is.
  const plainTimes = times.map((iso) => timeName(iso, zone));
  const twice = new Set(plainTimes).size < plainTimes.length;
  const labelOf = new Map(times.map((iso, index) => [iso, twice ? timeName(iso, zone, true) : plainTimes[index]]));
  // One width for every time: three in a row, and two when the words are long (the phone's letters set large, or
  // times that say which clock they mean), so that a time stays on one line.
  const oneWidth = { width: twice || fontScale > 1.3 ? ("48%" as const) : ("31%" as const) };
  const earlier = opensEarlier(open, shown.month);
  const later = opensLater(open, shown.month);

  const move = (month: string) => {
    setLast(showMonth(open, month));
    // An iPhone's screen reader does not say a line that changes by itself; Android's does (the month's name is marked for it).
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(monthName(month));
  };
  const choose = (day: string) => {
    setLast({ month: shown.month, day });
    setPressed((count) => count + 1);
  };
  const pick = (iso: string, label: string) => {
    setPicked(iso);
    onPick?.();
    // The button, or the request box, appears below what was touched: a screen reader says so, since nothing else would.
    AccessibilityInfo.announceForAccessibility(chosenSaid(words, label, under ? null : (goOn ?? ""), language));
  };

  return (
    <View style={styles.all}>
      {onZone ? (
        <>
          {/* The line is the way to the list: a visitor who will be elsewhere on the day looks at the times as they are there. */}
          <TextLink label={zoneLineNamed(words, zoneWords, zone, phone, null, language)} name={say(choosing ? words.zoneClose : words.zoneChange, { zone: zoneName(zonesInside(words, choosing ? "zoneClose" : "zoneChange", zoneWords, language), zone, phone) }, language)} onPress={() => setChoosing(!choosing)} />
          {choosing ? <ZoneList common={zoneList(zoneWords, phone)} value={zone} onPick={(next) => (setChoosing(false), onZone(next))} /> : null}
          {starMeans ? <Text style={[styles.small, { color: colors.soft }]}>★ {starMeans}</Text> : null}
        </>
      ) : (
        <Text style={[styles.small, { color: colors.soft }]}>{zoneLineNamed(words, zoneWords, zone, phone, starMeans, language)}</Text>
      )}
      <View>
        <View style={styles.head}>
          {/* Off is said, and the arrow does nothing; it stays where the screen reader stands, so it can be pressed again later. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.previousMonth}
            accessibilityState={{ disabled: !earlier }}
            onPress={() => (earlier ? move(monthBefore(shown.month)) : undefined)}
            style={({ pressed: down }) => [styles.arrow, earlier ? { borderColor: colors.edge, backgroundColor: down ? colors.notice : colors.surface } : { borderColor: colors.line }]}
          >
            <Text allowFontScaling={false} style={[styles.arrowMark, { color: earlier ? colors.text : colors.edge }]}>
              {signs.before}
            </Text>
          </Pressable>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.5} style={[styles.month, { color: colors.text }]}>
            {monthName(shown.month)}
          </Text>
          {/* Filled while a later month has open days, and off otherwise. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={words.nextMonth}
            accessibilityState={{ disabled: !later }}
            onPress={() => (later ? move(monthAfter(shown.month)) : undefined)}
            style={({ pressed: down }) => [styles.arrow, later ? { borderColor: down ? colors.accentDeep : colors.accent, backgroundColor: down ? colors.accentDeep : colors.accent } : { borderColor: colors.line }]}
          >
            <Text allowFontScaling={false} style={[styles.arrowMark, { color: later ? colors.onAccent : colors.edge }]}>
              {signs.after}
            </Text>
          </Pressable>
        </View>
        {/* The names of the days of the week are for the eye: every day says its own name in full to a screen reader.
            A long name goes on to a second line and is never cut short: in Swahili five of the seven begin with "Juma". */}
        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: 7 }, (_, index) => (
            <Text key={index} maxFontSizeMultiplier={1.3} style={[styles.weekday, { color: colors.soft }]}>
              {weekdayName((firstWeekday + index) % 7)}
            </Text>
          ))}
        </View>
        {weeksOf(shown.month, firstWeekday).map((week, row) => (
          <View key={row} style={styles.week}>
            {week.map((day, place) => {
              if (!day) return <View key={place} style={styles.place} />;
              const count = timesOf.get(day)?.length ?? 0;
              const number = Number(day.slice(8));
              const isToday = day === today;
              // An open day is a bold number on a filled shape, and a day with no times a plain grey number: they
              // differ by weight and shape, not by colour alone. Each is a seventh of the width and 44 points tall.
              if (count === 0) {
                return (
                  <View key={day} style={styles.day} accessible accessibilityLabel={daySaid(words, dayName(day), 0, isToday, language)} accessibilityState={{ disabled: true }}>
                    <Text maxFontSizeMultiplier={1.5} style={[styles.number, { color: colors.soft }]}>
                      {number}
                    </Text>
                    {isToday ? <View style={[styles.today, { backgroundColor: colors.soft }]} /> : null}
                  </View>
                );
              }
              const chosen = day === shown.day;
              const ink = chosen ? CHOSEN.ink : OPEN.ink;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={daySaid(words, dayName(day), count, isToday, language)}
                  accessibilityState={{ selected: chosen }}
                  onPress={() => choose(day)}
                  style={({ pressed: down }) => [styles.day, styles.openDay, chosen ? { backgroundColor: CHOSEN.fill, borderColor: CHOSEN.fill } : { backgroundColor: down ? OPEN.down : OPEN.fill, borderColor: down ? OPEN.down : OPEN.fill }]}
                >
                  <Text maxFontSizeMultiplier={1.5} style={[styles.number, styles.bold, { color: ink }]}>
                    {number}
                  </Text>
                  {isToday ? <View style={[styles.today, { backgroundColor: ink }]} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {shown.day && chosenName ? (
        <View style={styles.chosen}>
          {/* (On Android, words are a place a screen reader can stand on only when told so.) */}
          <Text ref={dayHeading} accessible accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.small, styles.bold, { color: colors.text }]}>
            {chosenName}
          </Text>
          {timesInParts(times, zone).map((part) => (
            <View key={part.heading ?? "all"} style={styles.part}>
              {/* A press on the heading folds its times away, another brings them back (the founder, 23 December 2026); all are open at first. */}
              {part.heading ? (
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: !folded.includes(part.heading) }} hitSlop={8} onPress={() => setFolded(foldedAfterPress(folded, part.heading!))}>
                  <Text maxFontSizeMultiplier={1.5} style={[styles.partName, { color: colors.soft }]}>
                    {`${foldSign(!folded.includes(part.heading), direction)} `}
                    {partHeadingWords(words, part.heading, part.starts.length, folded.includes(part.heading), language)}
                  </Text>
                </Pressable>
              ) : null}
              {part.heading !== null && folded.includes(part.heading) ? null : (
              <View style={styles.times}>
                {part.starts.map((iso) => {
                  const label = labelOf.get(iso);
                  const said = timeSaid(words, chosenName, label ?? "", isMarked.has(iso) && markedLabel ? markedLabel : null, language);
                  const on = iso === chosenTime;
                  const shownTime = (
                    <Text style={[styles.small, styles.timeWords, { color: on ? CHOSEN.ink : colors.text }, on ? styles.bold : null]}>
                      {label}
                      {isMarked.has(iso) ? " ★" : ""}
                    </Text>
                  );
                  return onChoose || under ? (
                    <Pressable
                      key={iso}
                      accessibilityRole="button"
                      accessibilityLabel={said}
                      accessibilityState={chooses ? { selected: on } : undefined}
                      onPress={() => (chooses ? pick(iso, label ?? "") : onChoose?.(iso))}
                      style={({ pressed: down }) => [styles.time, styles.touch, oneWidth, on ? { borderColor: CHOSEN.fill, backgroundColor: CHOSEN.fill } : { borderColor: colors.edge, backgroundColor: down ? colors.notice : colors.surface }]}
                    >
                      {shownTime}
                    </Pressable>
                  ) : (
                    <View key={iso} style={[styles.time, oneWidth, { borderColor: colors.edge }]} accessible accessibilityLabel={said}>
                      {shownTime}
                    </View>
                  );
                })}
              </View>
              )}
            </View>
          ))}
          {/* "Reserve": there once a time is chosen, under the times, and it leads on with that time. A screen reader hears
              the day and the time with it: a member's screen has two calendars, and each can have its own button. */}
          {under && chosenTime ? (
            under(chosenTime)
          ) : goOn && onChoose && chosenTime ? (
            <Button label={goOn} says={goOnSaid(words, goOnName ?? goOn, chosenName, labelOf.get(chosenTime) ?? "", isMarked.has(chosenTime) && markedLabel ? markedLabel : null, language)} onPress={() => onChoose(chosenTime)} />
          ) : null}
        </View>
      ) : (
        // One rare case: a month with no open day between two that have some. The filled arrow leads on.
        <Text style={[styles.small, { color: colors.soft }]}>{say(words.noneInMonth, { month: named(`${shown.month}-15`, { month: "long" }) }, language)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 },
  month: { flex: 1, textAlign: "center", fontSize: type.body, fontWeight: "700", lineHeight: 24 },
  arrow: { width: 44, height: 44, borderWidth: 1, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  arrowMark: { fontSize: 22, fontWeight: "700", lineHeight: 26 },
  week: { flexDirection: "row", gap: 2, marginTop: 2 },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, lineHeight: 18 },
  place: { flex: 1 },
  day: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  openDay: { borderWidth: 1 },
  number: { fontSize: type.body, lineHeight: 22 },
  today: { position: "absolute", bottom: 5, width: 4, height: 4, borderRadius: 2 },
  chosen: { gap: 8 },
  times: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  part: { gap: 4 },
  partName: { fontSize: 12, lineHeight: 18, fontWeight: "700" },
  time: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 4, paddingVertical: 6, alignItems: "center", justifyContent: "center" },
  timeWords: { textAlign: "center" },
  touch: { minHeight: 44 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
