import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppConversationOpened, AppFollowUp, AppHome } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE, type Answer } from "@/lib/api-rules";
import { isConversationOpened } from "@/lib/conversation-rules";
import { useWatch } from "@/lib/here";
import { Photo } from "@/ui/photo";
import { Card, Heading, Notice } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/** How many people the row draws at most, whatever it is sent. */
const SHOWN = 3;

/**
 * "Haven't called lately" (plans/158-check-in.md, part 4): up to three of a host's past customers, side by side.
 * A touch on a person opens her conversation with him, the way "Message" in his box does; the small grey "×" takes
 * him off the row until his next call with her. Who is on the row, their words and their marks are the server's.
 * Nothing else is said: no count, and no reason why these people.
 *
 * The row "Follow up" (plans/168-follow-up.md) is drawn by it too, directly over this one: the same boxes, with
 * its own address for the "×" (`hideStep`).
 */
type Person = AppFollowUp;

export function NotLately({ row, hideStep = "not-lately-hide", onChanged, refused }: { row: AppHome["lately"] | AppHome["followUp"]; hideStep?: "not-lately-hide" | "follow-up-hide"; onChanged: () => Promise<void>; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const watch = useWatch();
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  // What the server said about a touch, with the person it was about: it goes when that person leaves the row.
  const [said, setSaid] = useState<{ key: string; words: string } | null>(null);
  // The newest way to read the screen again: by the time an answer is in, the calendar may be on another day.
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  if (!row || row.people.length === 0) return null;
  const shown: Person[] = row.people.slice(0, SHOWN);
  const words = said && shown.some((one) => one.key === said.key) ? said.words : null;

  async function open(one: Person) {
    if (working.current) return;
    working.current = true;
    // The conversation is opened only on the screen the person was touched on.
    const still = watch();
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppConversationOpened>("/api/app/conversations", { body: { contact: one.key } });
    // A refusal that says she may not be here counts wherever she is by now; the rest only on this screen.
    const out = refused(answer);
    if (!out && still() && answer.ok && isConversationOpened(answer.data)) {
      router.push({ pathname: "/conversations/[id]", params: { id: answer.data.id } });
    } else if (!out && still()) {
      setSaid({ key: one.key, words: answer.ok ? UNREACHABLE : answer.message });
      // He may not be someone to write to any more: the row is read again, and the buttons wait for it.
      await changed.current();
    }
    working.current = false;
    setBusy(false);
  }

  async function hide(one: Person) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<unknown>(`/api/app/contacts/${one.key}/${hideStep}`, { body: {} });
    // Whatever came of it, the screen is read again: it shows the row there is. The buttons wait for that reading.
    if (!refused(answer)) {
      await changed.current();
      // A step that did not go through says so, over the row, for as long as he is still on it.
      if (!answer.ok) setSaid({ key: one.key, words: answer.message });
    }
    working.current = false;
    setBusy(false);
  }

  return (
    <Card>
      <Heading>{row.title}</Heading>
      {words ? <Notice>{words}</Notice> : null}
      <View style={styles.people}>
        {shown.map((one) => (
          <View key={one.key} style={[styles.person, { borderColor: colors.line }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${one.says}. ${one.last}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void open(one)} style={({ pressed }) => [styles.face, pressed ? styles.pressed : null]}>
              <Photo photoId={one.photoId} name={one.name} />
              <Text style={[styles.name, { color: colors.text }]}>{one.name}</Text>
              <Text style={[styles.last, { color: colors.soft }]}>{one.last}</Text>
              {/* Says what a touch on the box does; the whole box is the button. */}
              {row.button ? (
                <View style={[styles.button, { borderColor: colors.soft }]}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonWords, { color: colors.text }]}>
                    {row.button}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            {/* Over the photo's row, never on the photo: a finger on the photo cannot press it. */}
            <Pressable accessibilityRole="button" accessibilityLabel={one.hide} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void hide(one)} style={styles.hide}>
              <Ionicons name="close" size={18} color={colors.soft} />
            </Pressable>
          </View>
        ))}
        {/* With fewer than three, the other places stay empty, as on the website: a box keeps its width. */}
        {Array.from({ length: SHOWN - shown.length }, (_, place) => (
          <View key={place} style={styles.empty} />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  people: { flexDirection: "row", gap: 8 },
  person: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: shape.field },
  button: { marginTop: 4, maxWidth: "100%", borderWidth: 1, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10 },
  buttonWords: { fontSize: type.small, lineHeight: 20 },
  empty: { flex: 1 },
  face: { alignItems: "center", gap: 4, paddingTop: shape.touch, paddingBottom: 12, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  name: { fontSize: type.small, lineHeight: 20, fontWeight: "700", textAlign: "center" },
  last: { fontSize: type.small, lineHeight: 20, textAlign: "center" },
  hide: { position: "absolute", top: 0, right: 0, width: shape.touch, height: shape.touch, alignItems: "flex-end", paddingTop: 8, paddingRight: 8 },
});
