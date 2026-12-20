import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { dateOnly } from "@/lib/home-rules";
import { friendlyTime } from "@/lib/post-rules";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

export type PostAction = { label: string; onPress: () => void; /** It cannot be undone. */ danger?: boolean };

/** How far beyond her name, and beyond the orange words after it, a press still counts: together as tall as a finger needs. */
const GO_SLOP = { top: 11, bottom: 11, left: 4, right: 8 } as const;

/**
 * The top line of a post, a video or a text post alike (plans/144-text-posts-by-hosts.md, part 4), as on the
 * website: her round photo, her name, and under it when it was written ("5 minutes ago", "Yesterday", then the
 * day; a video says its network after it). A small "…" at the right opens what can be done with the post.
 *
 * `onOpen`: in the feed her name leads to her page. `soft`: a post only she sees, drawn greyed.
 * `go`: in the feed too, small orange words right after her name that lead to her page as her name does: "Book a
 * call" after a "·", or "Call now" after a green dot while she is available now (`now`). Not a button and not on a
 * line of its own, so that the eye goes to the post (the founder, 19 December 2026). What is pressed reaches a
 * little beyond the words (`GO_SLOP`), to be as tall as a finger needs.
 */
export function PostTop({ name, photoId, iso, network, onOpen, menu, actions, soft = false, go }: { name: string; photoId: string | null; iso: string; network?: string; onOpen?: () => void; /** What a screen reader says for the "…". */ menu: string; actions: PostAction[]; soft?: boolean; go?: { label: string; now: boolean } }) {
  const colors = useColors();
  const when = friendlyTime(new Date(iso), new Date()) ?? dateOnly(iso);
  // With the orange words after it her name carries no line under it: those words are what says "press here".
  const nameWords = <Text style={[styles.name, { color: soft ? colors.soft : colors.text }, onOpen && !go ? { textDecorationLine: "underline", textDecorationColor: colors.accent } : null]}>{name}</Text>;
  return (
    <View style={styles.row}>
      <Photo photoId={photoId} name={name} small />
      <View style={styles.words}>
        {onOpen ? (
          <View style={styles.nameRow}>
            <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={onOpen} hitSlop={GO_SLOP} style={styles.nameLink}>
              {nameWords}
            </Pressable>
            {go ? (
              <>
                {go.now ? <View style={styles.goDot} /> : <Text style={[styles.small, { color: colors.soft }]}>·</Text>}
                <Pressable accessibilityRole="link" accessibilityLabel={go.now ? `Available now. ${go.label}` : go.label} onPress={onOpen} hitSlop={GO_SLOP}>
                  <Text style={[styles.goWords, { color: colors.accent }]}>{go.label}</Text>
                </Pressable>
              </>
            ) : null}
          </View>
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
  nameLink: { alignSelf: "flex-start", flexShrink: 1 },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  nameRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6 },
  goDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#16a34a" },
  goWords: { fontSize: type.small, fontWeight: "500", lineHeight: 22 },
  more: { minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "flex-start" },
  dots: { fontSize: type.small, letterSpacing: 2, lineHeight: 22 },
});
