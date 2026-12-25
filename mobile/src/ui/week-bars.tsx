import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppWeek } from "../../../src/lib/app-door/types";
import { say } from "../../../src/lib/home/say";
import { useLanguage, useWords } from "@/lib/language";
import { type, useColors } from "@/ui/theme";

const toPage = (handle: string) => router.push({ pathname: "/h/[handle]", params: { handle } });

/**
 * A followed host's week, very small (plans/154-week-bars-for-followed-hosts.md): seven bars, today first, teal on
 * a day with a time to book, the day's letter under each. It leads to her page, where she is booked.
 *
 * For someone who listens to the screen it is her name and the server's label, "Maya Chen. Open times: Thu, Sat":
 * one sentence of the area "home", in the language in effect (plans/171, part 2, piece 2c).
 */
export function WeekBars({ handle, name, week }: { handle: string; name: string; week: AppWeek }) {
  const colors = useColors();
  const said = useWords("home");
  const language = useLanguage();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={say(said.named, { name, label: week.label }, language)} onPress={() => toPage(handle)} style={styles.week} hitSlop={6}>
      {week.days.map((day, at) => (
        <View key={at} style={styles.weekDay} accessible={false} importantForAccessibility="no-hide-descendants">
          <View style={[styles.weekBar, { backgroundColor: day.open ? colors.open : colors.line }]} />
          <Text style={[styles.weekLetter, { color: colors.soft }]}>{day.letter}</Text>
        </View>
      ))}
    </Pressable>
  );
}

/**
 * "Available now" at the right of a followed host's row: a green dot and small teal words that lead to her page,
 * where a call is asked for. No "Call now" beside it (the founder, 20 December 2026).
 */
export function AvailableNow({ handle, name, label }: { handle: string; name: string; label: string }) {
  const colors = useColors();
  const said = useWords("home");
  const language = useLanguage();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={say(said.named, { name, label }, language)} onPress={() => toPage(handle)} style={styles.available} hitSlop={6}>
      <View style={styles.dot} />
      <Text style={[styles.availableWords, { color: colors.open }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: "row", gap: 3, minHeight: 44, alignItems: "center" },
  weekDay: { alignItems: "center", gap: 2 },
  weekBar: { width: 10, height: 16, borderRadius: 2 },
  weekLetter: { fontSize: 9, lineHeight: 10 },
  available: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
  availableWords: { fontSize: type.small, lineHeight: 20, fontWeight: "700" },
});
