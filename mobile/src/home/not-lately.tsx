import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppConversationOpened, AppHome, AppNotLately } from "../../../src/lib/app-door/types";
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
 */
export function NotLately({ row, onChanged, refused }: { row: AppHome["lately"]; onChanged: () => void; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const watch = useWatch();
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  if (!row || row.people.length === 0) return null;

  async function open(one: AppNotLately) {
    if (working.current) return;
    working.current = true;
    // The conversation is opened only on the screen the person was touched on.
    const still = watch();
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppConversationOpened>("/api/app/conversations", { body: { contact: one.key } });
    working.current = false;
    setBusy(false);
    if (!still() || refused(answer)) return;
    if (answer.ok && isConversationOpened(answer.data)) {
      router.push({ pathname: "/conversations/[id]", params: { id: answer.data.id } });
      return;
    }
    setSaid(answer.ok ? UNREACHABLE : answer.message);
    // He may not be someone to write to any more: the row is read again.
    onChanged();
  }

  async function hide(one: AppNotLately) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<unknown>(`/api/app/contacts/${one.key}/not-lately-hide`, { body: {} });
    // Whatever came of it, the screen is read again: it shows the row there is.
    if (!refused(answer)) onChanged();
    working.current = false;
    setBusy(false);
  }

  return (
    <Card>
      <Heading>{row.title}</Heading>
      {said ? <Notice>{said}</Notice> : null}
      <View style={styles.people}>
        {row.people.slice(0, SHOWN).map((one) => (
          <View key={one.key} style={[styles.person, { borderColor: colors.line }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${one.says}. ${one.last}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void open(one)} style={({ pressed }) => [styles.face, pressed ? styles.pressed : null]}>
              <Photo photoId={one.photoId} name={one.name} />
              <Text style={[styles.name, { color: colors.text }]}>{one.name}</Text>
              <Text style={[styles.last, { color: colors.soft }]}>{one.last}</Text>
            </Pressable>
            {/* Over the photo's row, never on the photo: a finger on the photo cannot press it. */}
            <Pressable accessibilityRole="button" accessibilityLabel={one.hide} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void hide(one)} style={styles.hide}>
              <Ionicons name="close" size={18} color={colors.soft} />
            </Pressable>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  people: { flexDirection: "row", gap: 8 },
  person: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: shape.field },
  face: { alignItems: "center", gap: 4, paddingTop: shape.touch, paddingBottom: 12, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  name: { fontSize: type.small, lineHeight: 20, fontWeight: "700", textAlign: "center" },
  last: { fontSize: type.small, lineHeight: 20, textAlign: "center" },
  hide: { position: "absolute", top: 0, right: 0, width: shape.touch, height: shape.touch, alignItems: "flex-end", paddingTop: 8, paddingRight: 8 },
});
