import { StyleSheet, Text } from "react-native";
import type { AppTextPost } from "../../../src/lib/app-door/types";
import { type, useColors } from "@/ui/theme";

/**
 * The words of a host's short text post (plans/144-text-posts-by-hosts.md, part 4): plain text with her line
 * breaks, never read as anything else (nothing in it is a link). `soft`: a post only she sees, drawn greyed.
 */
export function TextCard({ post, soft = false }: { post: AppTextPost; soft?: boolean }) {
  const colors = useColors();
  return (
    <Text selectable style={[styles.words, { color: soft ? colors.soft : colors.text }]}>
      {post.words}
    </Text>
  );
}

const styles = StyleSheet.create({
  words: { fontSize: type.body, lineHeight: 24 },
});
