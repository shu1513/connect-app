import { StyleSheet, Text, View } from "react-native";
import { type, useColors } from "@/ui/theme";

/** How wide the dot between two parts is, with the room on both of its sides. */
const DOT = 16;

/**
 * How a post did, for the host alone (plans/161-post-results.md, part 4): "320 views · 32 opened your page (10%) ·
 * 3 requests · 2 from new people", as the server wrote it. On a narrow screen the line breaks between two parts,
 * never inside one, and no line begins with a dot: each part brings its own dot in front, and the row is pulled
 * toward its start by a dot's width, so the dot at the start of a line lies outside the box and is cut off. As on the website.
 * A screen reader is told the line as one sentence.
 */
export function ResultLine({ line }: { line: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={line} style={styles.box}>
      <View style={styles.row}>
        {line.split(" · ").map((part, at) => (
          <View key={at} style={styles.part}>
            <Text style={[styles.dot, { color: colors.soft }]}>·</Text>
            <Text style={[styles.words, { color: colors.soft }]}>{part}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden" },
  row: { flexDirection: "row", flexWrap: "wrap", marginStart: -DOT },
  // A part that is wider than the screen by itself may still break inside: nothing is ever cut off.
  part: { flexDirection: "row", maxWidth: "100%" },
  dot: { width: DOT, textAlign: "center", fontSize: type.small, lineHeight: 22 },
  words: { flexShrink: 1, fontSize: type.small, lineHeight: 22 },
});
