import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { endSide, GRAPH, graphBoxes, graphPoints } from "@/lib/insights-rules";
import { type, useColors } from "@/ui/theme";

/**
 * How many people followed a host on each of the last 30 days, as a line (plans/161-post-results.md, part 4), as
 * on the website: the lowest number of those days at the bottom, the highest at the top, the first and the last
 * number written at the line's ends, the first and the last day under it, and the server's own line under that
 * ("134 followers").
 *
 * The phone has no drawing tool for a line, so it is made of thin boxes, one from each day to the next, each
 * turned the way the line goes. Each day stands right over the same day's bar in the chart of requests under it.
 * To a screen reader the whole drawing is one picture, said in the server's words.
 */
export function FollowersGraph({ days, line, said }: { days: { label: string; followers: number }[]; line: string; said: string }) {
  const colors = useColors();
  // How wide the drawing is on this phone: known once it has a place on the screen.
  const [width, setWidth] = useState(0);
  const points = width > 0 ? graphPoints(days.map((day) => day.followers), width) : [];
  const [first, last] = [days[0], days[days.length - 1]];
  const numberAt = (end: "first" | "last") => {
    const at = end === "first" ? points[0] : points[points.length - 1];
    const over = endSide(points, end) === "over";
    return (
      <Text style={[styles.number, { color: colors.soft }, end === "first" ? styles.atLeft : styles.atRight, over ? { top: ROOM + at.y - 20 } : { top: ROOM + at.y + 6 }]}>
        {(end === "first" ? first : last).followers}
      </Text>
    );
  };
  return (
    <View style={styles.all}>
      <View accessible accessibilityRole="image" accessibilityLabel={said} style={styles.graph}>
        <View style={styles.drawing} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {graphBoxes(points).map((box, at) => (
            <View key={at} style={[styles.box, { backgroundColor: colors.open, left: box.left, top: ROOM + box.top, width: box.width, transform: [{ rotate: `${box.turn}rad` }] }]} />
          ))}
          {points.length > 0 ? numberAt("first") : null}
          {points.length > 0 ? numberAt("last") : null}
        </View>
        <View style={styles.ends}>
          <Text style={[styles.day, { color: colors.soft }]}>{first.label}</Text>
          <Text style={[styles.day, { color: colors.soft }]}>{last.label}</Text>
        </View>
      </View>
      <Text style={[styles.line, { color: colors.text }]}>{line}</Text>
    </View>
  );
}

/** The room kept over and under the line for the numbers at its ends. */
const ROOM = 22;

const styles = StyleSheet.create({
  all: { gap: 8 },
  // A graph: time runs from the left in every language (plans/171, part 6, rule 2), so everything inside this box is placed from the left.
  graph: { direction: "ltr" },
  drawing: { height: GRAPH.height + 2 * ROOM },
  box: { position: "absolute", height: GRAPH.stroke, borderRadius: GRAPH.stroke / 2 },
  number: { position: "absolute", fontSize: 12, lineHeight: 14 },
  // (Inside the graph's box: the first day's number at the left, the last day's at the right.)
  atLeft: { left: 0 },
  atRight: { right: 0 },
  ends: { flexDirection: "row", justifyContent: "space-between" },
  day: { fontSize: 12, lineHeight: 16 },
  line: { fontSize: type.small, lineHeight: 20, fontWeight: "700" },
});
