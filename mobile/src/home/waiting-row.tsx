import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text } from "react-native";
import { useDirection } from "@/lib/language";
import { onwardIcon } from "@/lib/turn-rules";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "4 people are waiting for a time with you" (plans/149, part 3; plans/162): the way to her hours, as a row of its
 * own (the founder, 24 December 2026: as plain text it was easy to miss). White, with a small calendar, the count in
 * bold and the small arrow of a row that is pressed whole; not orange, yellow or green, which are requests,
 * reminders and "available now". The server says the words, and which of them begin the sentence (`lead`); with
 * none, or one the sentence does not begin with, nothing is bold.
 *
 * `pieces`, in place of the two: the sentence in parts, plain words and words in bold, wherever in the sentence a
 * language puts them (the row of a time a host set aside: plans/171, part 2, piece 2c).
 */
export function WaitingRow({ words = "", lead, pieces, onPress }: { words?: string; lead?: string | null; pieces?: (string | { bold: string })[]; onPress: () => void }) {
  const colors = useColors();
  // The arrow at the row's end points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  const bold = lead && words.startsWith(lead) ? lead : "";
  const parts = pieces ?? [...(bold ? [{ bold }] : []), words.slice(bold.length)];
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={parts.map((part) => (typeof part === "string" ? part : part.bold)).join("")} onPress={onPress} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.line : colors.surface, borderColor: colors.line }]}>
      <Ionicons name="calendar-outline" size={20} color={colors.accent} importantForAccessibility="no" accessibilityElementsHidden />
      <Text style={[styles.text, { color: colors.text }]}>
        {parts.map((part, at) =>
          typeof part === "string" ? (
            part
          ) : (
            <Text key={at} style={styles.bold}>
              {part.bold}
            </Text>
          ),
        )}
      </Text>
      <Ionicons name={onwardIcon(direction)} size={16} color={colors.edge} importantForAccessibility="no" accessibilityElementsHidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A little tighter and smaller than a body line, so the sentence stays on one line on a narrow iPhone (seen on the simulator, 24 December 2026).
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: shape.field, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8 },
  text: { flex: 1, fontSize: type.body - 1, lineHeight: 22 },
  bold: { fontWeight: "700" },
});
