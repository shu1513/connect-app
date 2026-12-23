import { StyleSheet, Text, View } from "react-native";
import type { AppInsightsPost } from "../../../src/lib/app-door/types";
import { ResultLine } from "@/posts/result-line";
import { type, useColors } from "@/ui/theme";

/**
 * One of her posts with how it did (plans/161-post-results.md, part 5), as on the website: its title and day first,
 * under them in bold "6 requests · 4 from new people", and quieter "540 views · 61 opened your page (11%)". A line
 * with nothing to say is left out. On the screen "Insights" and, for the posts that brought requests, on her home
 * screen. Every word is the server's.
 */
export function PostResult({ post }: { post: AppInsightsPost }) {
  const colors = useColors();
  return (
    <View style={styles.post}>
      <Text style={[styles.words, { color: colors.text }]}>
        <Text style={styles.title}>{post.words}</Text>
        {/* The day is written with spaces that do not break ("· Dec 13"). Android keeps it in one piece; the iPhone
            still ends a line between the month and its number when the title fills the line (tried three kinds of
            space, 23 December 2026). */}
        <Text style={{ color: colors.soft }}>{` ·\u00a0${post.day.replace(/ /g, "\u00a0")}`}</Text>
      </Text>
      {post.requests ? <Text style={[styles.words, styles.bold, { color: colors.text }]}>{post.requests}</Text> : null}
      {post.views ? <ResultLine line={post.views} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  post: { gap: 2 },
  words: { fontSize: type.small, lineHeight: 20 },
  title: { fontWeight: "500" },
  bold: { fontWeight: "700" },
});
