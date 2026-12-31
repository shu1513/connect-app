import { StyleSheet, Text, View } from "react-native";
import { type, useColors } from "@/ui/theme";

/**
 * What a host wrote with an invitation to her membership (plans/195-invite-with-a-message.md): in quotation marks,
 * with her name after it on the same line, in the same weight (the founder: it "doesn't have to take up another line
 * if it doesn't need to", nor be bold). The name is kept in one piece, so it goes to the next line whole when the
 * line is full (a phone may break a line after a dash: the sign after it forbids that). In the box that shows an
 * invitation once, and on her own page.
 */
export function InvitationMessage({ words, from }: { words: string; from: string }) {
  const colors = useColors();
  return (
    <View style={[styles.wrote, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text style={[styles.words, { color: colors.text }]}>{`\u201c${words}\u201d \u2013\u2060\u00a0${from.replace(/ /g, "\u00a0")}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrote: { borderWidth: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 },
  words: { fontSize: type.body, lineHeight: 22 },
});
