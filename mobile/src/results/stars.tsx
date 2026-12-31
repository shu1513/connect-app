import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppResults } from "../../../src/lib/app-door/types";
import { Heading } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** The stars as the server sends them while none was given: the question and what each star is called. */
export type OpenStars = Extract<NonNullable<AppResults["rating"]>, { state: "open" }>;

/** The colour of a star that is given: the same amber as on the website. */
const LIT = "#f59e0b";

/**
 * The stars: "Rate Sam" and five stars to press (once given, the server sends "You gave Sam 5 stars." as the title). On the screen after a call and on the screen
 * after "End call now" (plans/125-stars-at-once.md): they come the moment a call is over. Nobody has to rate.
 *
 * A press on a star saves the rating at that press: there is no button to send it and no question first (the
 * founder, 21 December 2026: "actual stars like Uber and no 'save' button"; plans/157-next-call-first.md). For a
 * few minutes another star can be pressed; after that the stars are only drawn (`onPress` null). While a press is
 * on its way the stars up to it are filled (`sending`). Every word is the server's.
 */
export function Stars({ title, labels, given, sending, disabled, onPress }: { title: string; /** What each star is called, for someone who cannot see it: "1 star" … "5 stars". */ labels: string[]; /** The stars this person gave already. */ given: number | null; /** The star just pressed, while it is being saved. */ sending: number | null; disabled: boolean; /** Null: the stars are only drawn. */ onPress: ((stars: number) => void) | null }) {
  const colors = useColors();
  const lit = sending ?? given ?? 0;
  const star = (stars: number) => (
    <Text maxFontSizeMultiplier={1.3} style={[styles.glyph, { color: stars <= lit ? LIT : colors.soft }]}>
      {stars <= lit ? "★" : "☆"}
    </Text>
  );
  return (
    <>
      <Heading>{title}</Heading>
      {onPress ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.row}>
          {[1, 2, 3, 4, 5].map((stars) => {
            const on = (sending ?? given) === stars;
            return (
              <Pressable key={stars} accessibilityRole="radio" accessibilityState={{ selected: on, checked: on, disabled }} accessibilityLabel={labels[stars - 1] ?? String(stars)} disabled={disabled} onPress={() => onPress(stars)} style={styles.star}>
                {star(stars)}
              </Pressable>
            );
          })}
        </View>
      ) : (
        // Only for the eye: the title over them says what was given, and a screen reader would say it twice.
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.row}>
          {[1, 2, 3, 4, 5].map((stars) => (
            <View key={stars} style={styles.star}>
              {star(stars)}
            </View>
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // A star is drawn about 31 wide and 30 tall in a place 48 by 48 to press: the row is pulled out by the empty part,
  // so that the first star begins where the words over it begin, and the card has as much room under the stars as over the words.
  row: { flexDirection: "row", alignItems: "center", marginStart: -8, marginBottom: -4 },
  star: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  glyph: { fontSize: 36, lineHeight: 44 },
});
