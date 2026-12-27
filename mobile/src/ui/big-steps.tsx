import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AppBigStep } from "../../../src/lib/app-door/types";
import { useColors } from "./theme";

/**
 * The three large steps of starting out (plans/180-three-large-steps.md), as the website draws them: one under the
 * other, each a circle with a line to the next. A finished step: a green circle with a tick, and a green line after
 * it. The one she is on: a green circle with its number, its name bold. One to come: an empty circle with its
 * number, and a soft name. (The founder, 26 December 2026.)
 *
 * A step is words, never a button. `under`: what there is to press for a step.
 */
export function BigSteps({ steps, under }: { steps: readonly AppBigStep[]; under: (key: AppBigStep["key"]) => ReactNode }) {
  const colors = useColors();
  return (
    <View>
      {steps.map((step, at) => {
        const filled = step.state !== "later";
        return (
          <View key={step.key} style={styles.row}>
            {/* The circle and the line are for the eye: a screen reader is told the step once, by its name's label. */}
            <View style={styles.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[styles.dot, filled ? { backgroundColor: colors.good, borderColor: colors.good } : { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Text maxFontSizeMultiplier={1.3} style={[styles.sign, { color: filled ? colors.surface : colors.soft }]}>
                  {step.state === "done" ? "✓" : at + 1}
                </Text>
              </View>
              {at < steps.length - 1 ? <View style={[styles.line, { backgroundColor: step.state === "done" ? colors.good : colors.line }]} /> : null}
            </View>
            <View style={[styles.text, at < steps.length - 1 ? styles.room : null]}>
              <Text accessibilityLabel={step.says} maxFontSizeMultiplier={1.8} style={[styles.name, { color: step.state === "later" ? colors.soft : colors.text, fontWeight: step.state === "now" ? "700" : "600" }]}>
                {step.name}
              </Text>
              {under(step.key)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14 },
  rail: { alignItems: "center", width: 40 },
  dot: { alignItems: "center", justifyContent: "center", width: 40, height: 40, borderRadius: 20, borderWidth: 2 },
  sign: { fontSize: 17, fontWeight: "700" },
  line: { flex: 1, width: 3, minHeight: 14 },
  text: { flex: 1, gap: 8, paddingTop: 7 },
  room: { paddingBottom: 22 },
  name: { fontSize: 19, lineHeight: 25 },
});
