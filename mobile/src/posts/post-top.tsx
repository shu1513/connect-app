import { Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import { dateOnly } from "@/lib/home-rules";
import { slopFor } from "@/lib/direction-rules";
import { useDirection, useLanguage, useWords } from "@/lib/language";
import { friendlyTime } from "@/lib/post-rules";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

export type PostAction = { label: string; onPress: () => void; /** It cannot be undone. */ danger?: boolean };

/** How far beyond her name a press still counts: together as tall as a finger needs. */
const GO_SLOP = { top: 11, bottom: 11, left: 4, right: 8 } as const;

/**
 * The top line of a post, a video or a text post alike (plans/144-text-posts-by-hosts.md, part 4), as on the
 * website: her round photo, her name, and under it when it was written ("5 minutes ago", "Yesterday", then the
 * day; a video says its network after it). A small "…" at the right opens what can be done with the post.
 *
 * `onOpen`: in the feed her name leads to her page. `soft`: a post only she sees, drawn greyed.
 * `now`: in the feed too, she is available now: a green dot right after her name. A post carries no "Call now", no
 * "Book a call" and no price (the founder, 19 December 2026: on every post they feel too commercial; "if a host is
 * available, I want to see that green dot"). What is pressed reaches a little beyond her name (`GO_SLOP`).
 */
export function PostTop({ name, photoId, iso, network, onOpen, menu, actions, soft = false, now = false }: { name: string; photoId: string | null; iso: string; network?: string; onOpen?: () => void; /** What a screen reader says for the "…". */ menu: string; actions: PostAction[]; soft?: boolean; now?: boolean }) {
  const colors = useColors();
  const direction = useDirection();
  // When it was written, in the reader's language: the phone's own clock decides, so the app says it.
  const [feed, small, language] = [useWords("feed"), useWords("small"), useLanguage()];
  const availableNow = useWords("host-card").availableNow;
  const cancel = useWords("notify").cancel;
  const when = friendlyTime(new Date(iso), new Date(), { feed, small, language }) ?? dateOnly(iso);
  const nameWords = <Text style={[styles.name, { color: soft ? colors.soft : colors.text }, onOpen ? { textDecorationLine: "underline", textDecorationColor: colors.accent } : null]}>{name}</Text>;
  return (
    <View style={styles.row}>
      <Photo photoId={photoId} name={name} small />
      <View style={styles.words}>
        {onOpen ? (
          <View style={styles.nameRow}>
            <Pressable accessibilityRole="link" accessibilityLabel={name} onPress={onOpen} hitSlop={slopFor(GO_SLOP, direction)} style={styles.nameLink}>
              {nameWords}
            </Pressable>
            {now ? <View accessible accessibilityRole="image" accessibilityLabel={availableNow} style={styles.goDot} /> : null}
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
            askAt(name, undefined, [
              ...actions.map((one) => ({ text: one.label, style: one.danger ? ("destructive" as const) : ("default" as const), onPress: one.onPress })),
              { text: cancel, style: "cancel" as const },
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
  nameRow: { flexDirection: "row", alignItems: "center", columnGap: 8 },
  goDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#16a34a" },
  more: { minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "flex-start" },
  dots: { fontSize: type.small, letterSpacing: 2, lineHeight: 22 },
});
