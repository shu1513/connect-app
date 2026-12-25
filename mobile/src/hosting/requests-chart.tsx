import { StyleSheet, Text, View } from "react-native";
import type { AppInsights } from "../../../src/lib/app-door/types";
import { BAR, barHeight } from "@/lib/insights-rules";
import { type, useColors } from "@/ui/theme";

/**
 * The requests sent to a host on each of the last 30 days (plans/161-post-results.md, R7 and part 4), as on the
 * website: one bar for each day, as tall as that day's requests, with the number over it; under the line, a dot on
 * each day she posted. Plain boxes. It claims nothing about which post brought which request. To a screen reader
 * the whole chart is one picture, said in the server's words.
 */
export function RequestsChart({ requests }: { requests: AppInsights["requests"] }) {
  const colors = useColors();
  const most = Math.max(0, ...requests.days.map((day) => day.requests));
  const [first, last] = [requests.days[0], requests.days[requests.days.length - 1]];
  return (
    <View style={styles.all}>
      <View accessible accessibilityRole="image" accessibilityLabel={requests.said} style={styles.graph}>
        <View style={styles.days}>
          {requests.days.map((day, at) => (
            <View key={at} style={styles.day}>
              {/* Room for the tallest bar and the number over it. The line under the bars is each column's own, so it runs unbroken. */}
              <View style={[styles.column, { borderBottomColor: colors.edge }]}>
                {day.requests > 0 ? (
                  <>
                    <Text style={[styles.count, { color: colors.soft }]} numberOfLines={1}>
                      {day.requests}
                    </Text>
                    <View style={[styles.bar, { backgroundColor: colors.open, height: barHeight(day.requests, most) }]} />
                  </>
                ) : null}
              </View>
              <View style={styles.dotRow}>{day.posts > 0 ? <View style={[styles.dot, { backgroundColor: colors.accentDeep }]} /> : null}</View>
            </View>
          ))}
        </View>
        <View style={styles.ends}>
          <Text style={[styles.end, { color: colors.soft }]}>{first.label}</Text>
          <Text style={[styles.end, { color: colors.soft }]}>{last.label}</Text>
        </View>
      </View>
      {requests.total || requests.dot ? (
        <View style={styles.under}>
          {requests.total ? <Text style={[styles.total, { color: colors.text }]}>{requests.total}</Text> : null}
          {requests.dot ? (
            <View style={styles.key}>
              <View style={[styles.dot, { backgroundColor: colors.accentDeep }]} />
              <Text style={[styles.keyWords, { color: colors.soft }]}>{requests.dot}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 8 },
  // A graph: time runs from the left in every language (plans/171, part 6, rule 2), so everything inside this box is placed from the left.
  graph: { direction: "ltr" },
  days: { flexDirection: "row" },
  day: { flex: 1, minWidth: 0 },
  column: { height: BAR + 14, justifyContent: "flex-end", alignItems: "center", borderBottomWidth: 1, paddingHorizontal: 1 },
  // Wider than its column on purpose, and centred over it: a day with a hundred requests still shows its whole number.
  count: { fontSize: 9, lineHeight: 10, minWidth: 28, textAlign: "center" },
  bar: { alignSelf: "stretch", marginTop: 2, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  dotRow: { height: 8, marginTop: 4, alignItems: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  ends: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  end: { fontSize: 12, lineHeight: 16 },
  under: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16 },
  total: { fontSize: type.small, lineHeight: 20, fontWeight: "700" },
  key: { flexDirection: "row", alignItems: "center", columnGap: 4 },
  keyWords: { fontSize: type.small, lineHeight: 20 },
});
