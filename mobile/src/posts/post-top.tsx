import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { dateOnly } from "@/lib/home-rules";
import { friendlyTime } from "@/lib/post-rules";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

export type PostAction = { label: string; onPress: () => void; /** It cannot be undone. */ danger?: boolean };

/**
 * The top line of a post, a video or a text post alike (plans/144-text-posts-by-hosts.md, part 4), as on the
 * website: her round photo, her name, and under it when it was written ("5 minutes ago", "Yesterday", then the
 * day; a video says its network after it). A small "…" at the right opens what can be done with the post.
 *
 * `onOpen`: in the feed her name leads to her page. `soft`: a post only she sees, drawn greyed.
 */
export function PostTop({ name, photoId, iso, network, onOpen, menu, actions, soft = false }: { name: string; photoId: string | null; iso: string; network?: string; onOpen?: () => void; /** What a screen reader says for the "…". */ menu: string; actions: PostAction[]; soft?: boolean }) {
  const colors = useColors();
  const when = friendlyTime(new Date(iso), new Date()) ?? dateOnly(iso);
  const nameWords = <Text style={[styles.name, { color: soft ? colors.soft : colors.text }, onOpen ? { textDecorationLine: "underline", textDecorationColor: colors.accent } : null]}>{name}</Text>;
  return (
    <View style={styles.row}>
      <Photo photoId={photoId} name={name} small />
      <View style={styles.words}>
        {onOpen ? (
          <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={onOpen} style={styles.nameLink}>
            {nameWords}
          </Pressable>
        ) : (
          nameWords
        )}
        <Text style={[styles.small, { color: colors.soft }]}>{network ? `${when} · ${network}` : when}</Text>
      </View>
      {actions.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={menu}
          hitSlop={8}
          style={styles.more}
          onPress={() =>
            Alert.alert(name, undefined, [
              ...actions.map((one) => ({ text: one.label, style: one.danger ? ("destructive" as const) : ("default" as const), onPress: one.onPress })),
              { text: "Cancel", style: "cancel" as const },
            ])
          }
        >
          <Text style={[styles.dots, { color: colors.soft }]}>•••</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  words: { flex: 1, gap: 2 },
  nameLink: { alignSelf: "flex-start" },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  more: { minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "flex-start" },
  dots: { fontSize: type.small, letterSpacing: 2, lineHeight: 22 },
});
