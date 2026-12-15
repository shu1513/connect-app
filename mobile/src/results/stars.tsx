import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppResults } from "../../../src/lib/app-door/types";
import { Button, Heading, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/** The stars as the server sends them while they can be given: the question, the five choices and the button's words. */
export type OpenStars = Extract<NonNullable<AppResults["rating"]>, { state: "open" }>;

/**
 * The stars: "How was your call with Sam?", one of five, and "Send rating". On the screen after a
 * call and on the screen after "End call now" (plans/125-stars-at-once.md): they come the moment a
 * call is over. Nobody has to rate. Every word is the server's; the screen that shows this box asks
 * once more before it sends, because a rating cannot be changed.
 */
export function Stars({ rating, chosen, onChoose, busy, disabled, onSend }: { rating: OpenStars; chosen: number | null; onChoose: (stars: number) => void; busy: boolean; disabled: boolean; onSend: () => void }) {
  const colors = useColors();
  return (
    <>
      <Heading>{rating.title}</Heading>
      <Words soft>{rating.hint}</Words>
      <View accessibilityRole="radiogroup" accessibilityLabel={rating.title}>
        {rating.choices.map((choice) => {
          const on = chosen === choice.stars;
          return (
            <Pressable key={choice.stars} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on }} accessibilityLabel={choice.label} onPress={() => onChoose(choice.stars)} style={styles.row}>
              <View style={[styles.dot, { borderColor: on ? colors.accent : colors.edge }]}>{on ? <View style={[styles.dotIn, { backgroundColor: colors.accent }]} /> : null}</View>
              <Text style={[styles.words, { color: colors.text }]}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button label={rating.send} busy={busy} disabled={disabled || chosen === null} onPress={onSend} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dotIn: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1, fontSize: type.body, lineHeight: 22 },
});
