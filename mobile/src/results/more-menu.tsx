import { useRef, useState, type ComponentRef } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { fromEnd } from "@/lib/direction-rules";
import { useDirection, useWords } from "@/lib/language";
import { type, useColors } from "@/ui/theme";

/** A moment for the menu to be gone before an entry acts: on an iPhone a question box asked while the menu is still closing is never shown. */
const AFTER_CLOSE_MS = Platform.OS === "ios" ? 350 : 0;

/**
 * The three dots beside a call's title, and the small menu they open: right under the dots and over the page, as
 * on the website (plans/157-next-call-first.md; the founder, 21 December 2026: drawn as a box of its own under the
 * stars, the entries were "way too far away" from the dots; Astra chose the same). Plain lines, nothing else. A
 * tap beside the menu and Android's back button close it; a screen reader finds "Close" beside the entries, in
 * the person's language (the word the calendar's box closes with; plans/171, piece 2n).
 *
 * The menu hangs with its end edge on the dots': its right edge where the screen is read from the left, its left
 * edge in Arabic, where the dots stand at the left. So it opens toward the inside of the screen in both (plans/171,
 * part 6, rule 4; `fromEnd` in lib/direction-rules.ts).
 */
export function MoreMenu({ label, entries }: { /** What a screen reader says for the dots. */ label?: string; entries: { label: string; onPress: () => void }[] }) {
  const colors = useColors();
  const { close: closeWord } = useWords("home-calendar");
  const dots = useRef<ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const direction = useDirection();
  // Where the menu stands: under the dots, its end edge on theirs.
  const [at, setAt] = useState<{ top: number; end: number } | null>(null);
  const open = () => dots.current?.measureInWindow((x, y, wide, high) => setAt({ top: y + high + 6, end: Math.max(fromEnd(x, wide, width, direction), 8) }));
  const close = () => setAt(null);
  return (
    <>
      <Pressable ref={dots} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: at !== null }} hitSlop={6} onPress={open} style={[styles.more, { borderColor: colors.line }]}>
        <Text style={[styles.dots, { color: colors.text }]}>⋯</Text>
      </Pressable>
      <Modal visible={at !== null} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
        {/* What lies over the page is told the language's direction itself: "end" below is counted from it. */}
        <View style={[styles.over, { direction }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={closeWord} />
        {at ? (
          <View accessibilityRole="menu" style={[styles.menu, { top: at.top, end: at.end, backgroundColor: colors.surface, borderColor: colors.line }]}>
            {entries.map((entry) => (
              <Pressable
                key={entry.label}
                accessibilityRole="menuitem"
                onPress={() => {
                  close();
                  setTimeout(entry.onPress, AFTER_CLOSE_MS);
                }}
                style={({ pressed }) => [styles.entry, { backgroundColor: pressed ? colors.notice : "transparent" }]}
              >
                <Text style={[styles.entryWords, { color: colors.text }]}>{entry.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  over: { flex: 1 },
  more: { minWidth: 48, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dots: { fontSize: 22, lineHeight: 26, fontWeight: "700" },
  menu: { position: "absolute", minWidth: 200, maxWidth: "90%", borderWidth: 1, borderRadius: 16, paddingVertical: 6, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  entry: { minHeight: 48, justifyContent: "center", paddingHorizontal: 18 },
  entryWords: { fontSize: type.body },
});
