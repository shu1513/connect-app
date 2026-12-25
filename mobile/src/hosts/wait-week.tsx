import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import { notifyHourSaid } from "../../../src/lib/home/notify-words";
import { blockPulled, blocksOf, blockTimes, dayShort, dayWhole, hourName, markOf, WAIT_WEEK, wholeDayNeeded, withBlockPulled, withoutBlock, withStretch, type WaitBlock } from "../../../src/lib/home/wait-hours";
import { phoneLanguages, useLanguage, useWords } from "@/lib/language";
import { TextLink } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** How tall one hour is drawn, in points. */
const ROW = 32;
/** How far a finger may move on an edge and still be a tap, in points. */
const TAP = 4;
/** How tall the strip at a block's edge is that a finger pulls. It lies inside the block: a tap beside a block never lands on it. */
const EDGE = 12;
/** The blue of a marked stretch, as on the website. */
const MARKED = "#2563eb";

/**
 * One edge of a block, for a finger: a strip to pull up and down. While it is held the page does not scroll. It says
 * how far it was pulled, and where it was let go with whether it ever moved (`null`: the phone took the touch away,
 * and nothing changes).
 */
function Edge({ top, onHold, onMove, onDone }: { top: number; onHold: (held: boolean) => void; onMove: (points: number) => void; onDone: (points: number | null, moved: boolean) => void }) {
  /** Where on the screen the finger came down, where it is now, and whether it has left that spot since, in any direction. */
  // (Its x is read for that alone, and means the same from either side: which day is pulled is the column's own, in every language.)
  const from = useRef({ x: 0, y: 0 });
  const at = useRef({ x: 0, y: 0 });
  /** The finger that took the edge. Another finger on the glass meanwhile pulls nothing. */
  const finger = useRef<string | number | null>(null);
  const moved = useRef(false);
  const holding = useRef(false);
  // An edge taken off the screen while it is held lets the page scroll again. Only the one that is held: another block's edge going away changes nothing.
  useEffect(
    () => () => {
      if (holding.current) onHold(false);
    },
    [onHold],
  );
  /** Takes in where the edge's own finger is now; says whether this was that finger. */
  const seen = (event: GestureResponderEvent) => {
    const { identifier, pageX, pageY } = event.nativeEvent;
    if (identifier !== finger.current) return false;
    at.current = { x: pageX, y: pageY };
    if (Math.abs(pageX - from.current.x) > TAP || Math.abs(pageY - from.current.y) > TAP) moved.current = true;
    return true;
  };
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      // The page is told to stand still while the edge is held: on an iPhone the page's own scrolling would otherwise take the pull away. `true` keeps an Android phone's own scrolling from taking it before that.
      onResponderGrant={(event) => {
        from.current = at.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
        finger.current = event.nativeEvent.identifier;
        moved.current = false;
        holding.current = true;
        onHold(true);
        return true;
      }}
      onResponderMove={(event) => {
        if (seen(event) && moved.current) onMove(at.current.y - from.current.y);
      }}
      // The phone says "let go" when the last finger lifts, which may be another one: the pull ends where the edge's own finger last was.
      onResponderRelease={(event) => {
        seen(event);
        holding.current = false;
        onHold(false);
        onDone(at.current.y - from.current.y, moved.current);
      }}
      onResponderTerminate={() => {
        holding.current = false;
        onHold(false);
        onDone(null, false);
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
 * The small week of "Notify me when a time opens" in the app, as a calendar (plans/150-notify-me-drag-calendar.md,
 * part 2), by the same rules as the website's (`src/lib/home/wait-hours`): the days side by side, the hours down,
 * and a run of marked hours drawn as one block.
 *
 * A tap on empty time marks that hour; a tap on a block takes it away; a block's upper and lower edge can be pulled
 * by whole hours. A finger's drag anywhere else scrolls the screen.
 *
 * Every hour is a checkbox for a screen reader, as before. While a screen reader is on, a press marks or unmarks that
 * one hour, and the edges are not there: pulling needs a finger on the glass.
 *
 * `marks`: the marked hours as they are shown. `onChange`: the marks after a tap or a finished pull; nothing is handed
 * over while an edge is still held. `onHold`: an edge is held, or let go (the screen stands still meanwhile); it must
 * be the same function every time.
 */
export function WaitWeek({ days, marks, onChange, onHold }: { days: number[]; marks: Set<number>; onChange: (marks: number[]) => void; onHold: (held: boolean) => void }) {
  const colors = useColors();
  // The names of the days and hours follow the language in effect (plans/171, piece 2a). Where that is the phone's own
  // language, an hour is written the phone's own way, as a time to book is ("2 p.m." on a Mexican phone; piece 2f).
  const language = useLanguage();
  const own = phoneLanguages().split(",")[0] || null;
  const said = useWords("notify");
  // Hours of his that lie early or late open the whole day, and it stays open until he asks for fewer hours: taking such an hour away must not fold the week up under his finger.
  const [whole, setWhole] = useState(() => wholeDayNeeded(marks));
  /** The edge that is being pulled: its block as it stood, and where it is now. */
  const [pull, setPull] = useState<{ weekday: number; block: WaitBlock; pulled: WaitBlock } | null>(null);
  const held = useRef(false);
  const hold = useCallback(
    (now: boolean) => {
      held.current = now;
      // Let go, or its edge taken off the screen while held (a screen reader switched on): nothing stays drawn as pulled.
      if (!now) setPull(null);
      onHold(now);
    },
    [onHold],
  );
  const [reader, setReader] = useState(false);
  useEffect(() => {
    let gone = false;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (!gone) setReader(on);
    });
    const heard = AccessibilityInfo.addEventListener("screenReaderChanged", setReader);
    return () => {
      gone = true;
      heard.remove();
    };
  }, []);

  // The hours drawn are those of the marks as they stand, not of a pull: the week does not jump under the finger.
  const needed = wholeDayNeeded(marks);
  const drawn = whole || needed ? { from: 0, to: 24 } : WAIT_WEEK;
  const hours = Array.from({ length: drawn.to - drawn.from }, (_, index) => drawn.from + index);
  const height = hours.length * ROW;
  const place = (block: WaitBlock) => ({ top: (block.from - drawn.from) * ROW, height: (block.to - block.from) * ROW });

  function pressed(weekday: number, hour: number) {
    // While an edge is held, nothing else is pressed: a second finger must not take away the block the first one pulls.
    if (held.current) return;
    const mark = markOf(weekday, hour);
    if (reader) {
      const after = new Set(marks);
      if (!after.delete(mark)) after.add(mark);
      return onChange([...after]);
    }
    const block = blocksOf(marks, weekday).find((one) => one.from <= hour && hour < one.to);
    onChange(block ? withoutBlock(marks, weekday, block) : withStretch(marks, weekday, hour, hour));
  }
  /** A block with one edge pulled this many points from where it stood. */
  const pulledBy = (block: WaitBlock, edge: "start" | "end", points: number) => blockPulled(block, edge, (edge === "start" ? block.from : block.to) + points / ROW, drawn);
  function edgeDone(weekday: number, block: WaitBlock, edge: "start" | "end", points: number | null, moved: boolean) {
    setPull(null);
    if (points === null) return;
    // An edge that never moved is a tap on its block, which goes: a block of one hour is nearly all edge. One that was pulled and put back changes nothing.
    if (!moved) return onChange(withoutBlock(marks, weekday, block));
    const pulled = pulledBy(block, edge, points);
    if (pulled.from !== block.from || pulled.to !== block.to) onChange(withBlockPulled(marks, weekday, block, pulled));
  }

  return (
    <View style={styles.week}>
      <View style={styles.line}>
        <View style={styles.hour} />
        {days.map((weekday) => (
          <Text key={weekday} allowFontScaling={false} style={[styles.day, { color: colors.text }]}>
            {dayShort(weekday, language)}
          </Text>
        ))}
      </View>
      <View style={styles.line}>
        <View style={[styles.hour, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {hours.map((hour, index) => (
            <Text key={hour} allowFontScaling={false} numberOfLines={1} style={[styles.hourWords, { top: index * ROW + 2, color: colors.soft }]}>
              {hourName(hour, language, own)}
            </Text>
          ))}
        </View>
        {days.map((weekday) => {
          const blocks = blocksOf(marks, weekday);
          const shown = (block: WaitBlock) => (pull && pull.weekday === weekday && pull.block.from === block.from ? pull.pulled : block);
          return (
            <View key={weekday} style={[styles.column, { height, borderColor: colors.line }]}>
              {hours.map((hour, index) => (
                <View key={hour} pointerEvents="none" style={[styles.hourLine, { top: index * ROW, backgroundColor: colors.line }]} />
              ))}
              {/* The blocks, drawn only: the taps go to the hours over them. While an edge is pulled its block is drawn as pulled. */}
              {blocks.map((block) => (
                <View key={block.from} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.block, { top: place(shown(block)).top + 1, height: place(shown(block)).height - 1 }]}>
                  {blockTimes(shown(block), language, own).map((time, index) => (
                    <Text key={index} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.blockWords}>
                      {time}
                    </Text>
                  ))}
                </View>
              ))}
              {hours.map((hour, index) => (
                <Pressable
                  key={hour}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: marks.has(markOf(weekday, hour)) }}
                  accessibilityLabel={notifyHourSaid(said, dayWhole(weekday, language), hourName(hour, language, own), language)}
                  onPress={() => pressed(weekday, hour)}
                  style={[styles.press, { top: index * ROW }]}
                />
              ))}
              {/* The two edges of each block, over the hours: a strip inside the block to pull. Not there for a screen reader, which cannot pull. */}
              {reader
                ? null
                : blocks.map((block) => {
                    const where = place(shown(block));
                    return (
                      <View key={block.from} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
                        <Edge top={where.top} onHold={hold} onMove={(points) => setPull({ weekday, block, pulled: pulledBy(block, "start", points) })} onDone={(points, moved) => edgeDone(weekday, block, "start", points, moved)} />
                        <Edge top={where.top + where.height - EDGE} onHold={hold} onMove={(points) => setPull({ weekday, block, pulled: pulledBy(block, "end", points) })} onDone={(points, moved) => edgeDone(weekday, block, "end", points, moved)} />
                      </View>
                    );
                  })}
            </View>
          );
        })}
      </View>
      {needed ? null : <TextLink label={whole ? said.fewerHours : said.wholeDay} onPress={() => (held.current ? undefined : setWhole(!whole))} />}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { marginBottom: 4 },
  line: { flexDirection: "row" },
  hour: { width: 46 },
  hourWords: { position: "absolute", start: 0, fontSize: 11 },
  day: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700", marginBottom: 4 },
  column: { flex: 1, borderStartWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  hourLine: { position: "absolute", start: 0, end: 0, height: StyleSheet.hairlineWidth },
  block: { position: "absolute", start: 1, end: 1, borderRadius: 6, backgroundColor: MARKED, paddingTop: 8, overflow: "hidden" },
  blockWords: { color: "#ffffff", fontSize: 11, lineHeight: 13, fontWeight: "700", textAlign: "center" },
  press: { position: "absolute", start: 0, end: 0, height: ROW },
  edge: { position: "absolute", start: 0, end: 0, height: EDGE, alignItems: "center", justifyContent: "center" },
  grip: { width: 16, height: 2, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.7)" },
});
