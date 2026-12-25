import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useDirection } from "@/lib/language";
import { onwardSign } from "@/lib/turn-rules";
import { useColors } from "@/ui/theme";

/**
 * A row that is pressed as a whole (the founder, 23 December 2026: "Open" on every row "repeats itself"; "just make
 * those clickable"). With `onPress`, a press anywhere on the row leads on, the row is tinted under the finger, and a
 * small grey "›" stands at its end in place of the word "Open". Without it, a plain row: one with a step of its own
 * ("Cancel request", "Finish") keeps that step and gets no "›".
 *
 * For someone who listens to the screen, the "›" is the link, called by `label` ("Open: your call with Emma"), as
 * the word "Open" was; the row itself is not one element, so that what stands inside it (a line that is itself a
 * link, a note) is still reached one by one.
 */
export function RowPress({ onPress, label, style, children }: { onPress?: () => void; label?: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const colors = useColors();
  // The sign points the way the reading goes on: the other way in a language written from the right (lib/turn-rules.ts).
  const direction = useDirection();
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable accessible={false} onPress={onPress} style={({ pressed }) => [style, pressed ? { backgroundColor: colors.line } : null]}>
      {children}
      <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={styles.end} hitSlop={4}>
        <Text style={[styles.arrow, { color: colors.edge }]}>{onwardSign(direction)}</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  end: { minHeight: 44, minWidth: 24, justifyContent: "center", alignItems: "flex-end", alignSelf: "center" },
  arrow: { fontSize: 24, lineHeight: 28 },
});
