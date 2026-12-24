import { useEffect, useRef } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { AppDeclineSure } from "../../../src/lib/app-door/types";
import { askAside, AskArea } from "@/ui/ask-box";
import { Button, Field, Heading } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** The box's own "Decline" does nothing this long after it opens: the second touch of a double tap is not a "yes". */
const TOO_SOON_MS = 500;

/**
 * The box "Decline" opens before anything is declined (the founder, 21 December 2026: "in case someone clicked on
 * decline by accident"), as the website's does (src/components/decline-sure.tsx). Her own words with the "no"
 * (plans/155-away-pause-invitation-and-note.md, rule 30) are typed in the box itself: an empty field, with nothing
 * to unfold first. "Cancel", a tap beside the box and Android's back button close it, and nothing is declined.
 *
 * What she types lives with the list (`text`, `onText`), by request: a "no" that could not be sent (no connection)
 * leaves her words in the field for the next try, and words left with "Cancel" are there when she opens the box
 * again, as on the website (CodeRabbit's read). It stands in the upper part of
 * the screen: the keyboard comes up under it, not over it. On a small phone with large letters the box ends above
 * the keyboard and what is in it scrolls, so its buttons can always be reached (Astra's read).
 *
 * Only words she can see are sent: if the list is read again while the box is open and the field is no longer
 * offered, what she had typed stays behind.
 */
export function DeclineBox({ sure, text, onText, onYes, onClose }: { sure: AppDeclineSure; /** What she has typed for this request so far. */ text: string; onText: (text: string) => void; /** Her "no", with what she typed (which may be nothing). */ onYes: (text: string) => void; onClose: () => void }) {
  const colors = useColors();
  const openedAt = useRef<number | null>(null);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => (askAside() ? undefined : onClose())}>
      <SafeAreaProvider>
      {/* (A notice that comes while this box is up is drawn inside it: the phone lays this box over everything else.) */}
      <AskArea>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {/* (The room kept clear of the phone's own bars is measured here, inside the box's own window: a screen inside the tabs counts the tab bar too. And it is on a layer of its own: over an iPhone's keyboard the layer above sets its own.) */}
      <SafeAreaView edges={["top", "bottom"]} style={styles.around}>
        {/* A tap beside the box closes it. (Not offered to a screen reader: "Cancel" is.) */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
        <View style={[styles.lift, { backgroundColor: colors.page }]}>
        <View accessibilityViewIsModal style={[styles.box, { backgroundColor: colors.page, borderColor: colors.line }]}>
          <ScrollView contentContainerStyle={styles.inside} keyboardShouldPersistTaps="handled">
            <Heading>{sure.title}</Heading>
            {sure.note ? <Field label={sure.note.label} value={text} onChangeText={onText} maxLength={sure.note.max} multiline numberOfLines={3} textAlignVertical="top" /> : null}
            <View style={styles.buttons}>
              <View style={styles.button}>
                <Button
                  label={sure.yes}
                  kind="danger"
                  onPress={() => {
                    if (openedAt.current !== null && Date.now() - openedAt.current >= TOO_SOON_MS) onYes(sure.note ? text : "");
                  }}
                />
              </View>
              <View style={styles.button}>
                <Button label={sure.no} kind="plain" onPress={onClose} />
              </View>
            </View>
          </ScrollView>
        </View>
        </View>
      </SafeAreaView>
      </KeyboardAvoidingView>
      </AskArea>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // At the lower edge, right over the keyboard, with nothing greyed out (plans/172-no-centre-pop-ups.md).
  fill: { flex: 1 },
  around: { flex: 1, justifyContent: "flex-end", padding: 12 },
  lift: { flexShrink: 1, borderRadius: 24, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  // (It may shrink: with the keyboard up there is less room, and what is inside then scrolls.)
  box: { flexShrink: 1, borderWidth: 1, borderRadius: 24, overflow: "hidden" },
  inside: { padding: 20, gap: 12 },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
});
