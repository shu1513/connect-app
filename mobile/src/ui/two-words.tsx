import { Pressable, StyleSheet, Text, View } from "react-native";
import { useColors } from "@/ui/theme";

/**
 * One rounded bar that holds two words with a thin line between them: a choice of two (the founder, 23 December
 * 2026). The chosen word stands strong on the page's own colour; the other is grey on grey. As the website's
 * `TWO_WORD_BAR`. On "Insights", and at a host's price for the money it is in (plans/182, part 4). It also holds
 * three: the ways a host's page can stand, "Public | Unlisted | Hidden" (plans/188-unlisted-page.md). Kept small on purpose (the founder, on the first try at 44 high: "a bit too big").
 */
export function TwoWords<T extends string>({ choices, chosen, onChoose }: { choices: readonly (readonly [T, string])[]; chosen: T; onChoose: (which: T) => void }) {
  const colors = useColors();
  return (
    <View style={[styles.bar, { borderColor: colors.edge }]}>
      {choices.map(([which, label], at) => (
        <Pressable
          key={which}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === which }}
          onPress={() => onChoose(which)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.half, at > 0 ? { borderStartWidth: 1, borderStartColor: colors.edge } : null, chosen === which ? null : { backgroundColor: colors.line }]}
        >
          <Text style={[styles.word, chosen === which ? [styles.bold, { color: colors.text }] : { color: colors.soft }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignSelf: "flex-start", maxWidth: "100%", borderWidth: 1, borderRadius: 999, overflow: "hidden", marginTop: 4, marginBottom: 4 },
  half: { minHeight: 32, justifyContent: "center", paddingHorizontal: 12, flexShrink: 1 },
  word: { fontSize: 13, lineHeight: 18 },
  bold: { fontWeight: "700" },
});
