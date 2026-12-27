import { Children, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { shape, type, useColors } from "@/ui/theme";

/**
 * A short list of rows in one card (plans/183-hosting-rows-open-in-place.md): the Hosting screen, as on the
 * website's Hosting page. Each child is a row; a thin line stands between two rows.
 */
export function Rows({ children }: { children: ReactNode }) {
  const colors = useColors();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  return (
    <View style={[styles.rows, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {rows.map((row, at) => (
        <View key={at} style={at > 0 ? [styles.between, { borderTopColor: colors.line }] : null}>
          {row}
        </View>
      ))}
    </View>
  );
}

/**
 * One row: its name, and at its end a few soft words that say what is set now. With `onPress` it leads to a screen
 * of its own ("›"). With children it opens in place when it is pressed, and closes again: what is inside stands
 * under the row.
 */
export function Row({ name, value, onPress, children }: { name: string; value?: string | null; onPress?: () => void; children?: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const folds = onPress === undefined;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `${name}, ${value}` : name}
        accessibilityState={folds ? { expanded: open } : undefined}
        onPress={() => (folds ? setOpen((now) => !now) : onPress())}
        style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.notice : "transparent" }]}
      >
        <View style={styles.text}>
          <Text maxFontSizeMultiplier={1.8} style={[styles.name, { color: colors.text }]}>
            {name}
          </Text>
          {value ? <Text style={[styles.value, { color: colors.soft }]}>{value}</Text> : null}
        </View>
        {/* The sign at the row's end: it points on for a screen of its own, down for a row that opens, up while it is open. */}
        <Text accessibilityElementsHidden importantForAccessibility="no" style={[styles.sign, { color: colors.soft, transform: [{ rotate: folds ? (open ? "-90deg" : "90deg") : "0deg" }] }]}>
          ›
        </Text>
      </Pressable>
      {folds && open ? <View style={styles.inside}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  between: { borderTopWidth: 1 },
  row: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 20 },
  text: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 12 },
  name: { fontSize: type.body, fontWeight: "600", lineHeight: 24 },
  value: { fontSize: type.small, lineHeight: 20 },
  sign: { fontSize: 24, lineHeight: 26, width: 16, textAlign: "center" },
  inside: { paddingHorizontal: 20, paddingBottom: shape.gap, gap: 12 },
});
