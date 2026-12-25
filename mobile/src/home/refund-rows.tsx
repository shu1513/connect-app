import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppRefundRow } from "../../../src/lib/app-door/types";
import { localTime, shortDay } from "@/lib/home-rules";
import { useDirection } from "@/lib/language";
import { refundRowBy, refundRowCall } from "@/lib/refund-rules";
import { onwardIcon } from "@/lib/turn-rules";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "Sam asked for a refund · Dec 24 call" (the founder, 24 December 2026): one row for each refund request she can
 * answer right now, pressed whole, the way to the call's screen where the request is. Right under "Requests for
 * you". White, like "4 people are waiting for a time with you": orange is for booking requests; a small orange "!"
 * stands before it (the founder: this one waits for her). Under it, small,
 * "Answer by Dec 25, 11:02 AM" while that time is still to come; the row itself stays for as long as she can still
 * refund or say no. The server says the words and the moments; the phone writes the moments in its own time zone,
 * where the sentence of the reader's language puts them (`refundRowCall`, `refundRowBy`).
 * An older server sends no rows.
 */
export function RefundRows({ rows, onOpen }: { rows: AppRefundRow[] | undefined; onOpen: (callId: string) => void }) {
  const colors = useColors();
  // The arrow at the row's end points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  if (!rows || rows.length === 0) return null;
  return (
    <>
      {rows.map((row) => {
        const call = refundRowCall(row, shortDay);
        const by = refundRowBy(row, localTime);
        return (
          <Pressable
            key={row.callId}
            accessibilityRole="link"
            accessibilityLabel={by ? `${row.lead}, ${call}. ${by}` : `${row.lead}, ${call}`}
            onPress={() => onOpen(row.callId)}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.line : colors.surface, borderColor: colors.line }]}
          >
            <Ionicons name="alert-circle-outline" size={22} color={colors.accent} importantForAccessibility="no" accessibilityElementsHidden />
            <View style={styles.words}>
              <Text style={[styles.text, { color: colors.text }]}>
                <Text style={styles.bold}>{row.lead}</Text>
                {` · ${call}`}
              </Text>
              {by ? <Text style={[styles.small, { color: colors.soft }]}>{by}</Text> : null}
            </View>
            <Ionicons name={onwardIcon(direction)} size={16} color={colors.edge} importantForAccessibility="no" accessibilityElementsHidden />
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  // The measures of the row "4 people are waiting for a time with you" (waiting-row.tsx): the two stand one under the other.
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: shape.field, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8 },
  words: { flex: 1 },
  text: { fontSize: type.body - 1, lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
