import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppHome } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { useDirection } from "@/lib/language";
import { onwardIcon } from "@/lib/turn-rules";
import { Photo } from "@/ui/photo";
import { Notice } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "Maya Chen is available now" (plans/160-available-now-in-my-hours.md, part 2): a host he pressed "Notify me" for
 * is available now, inside the hours he marked. A light green row on top of his home screen; the row is one touch
 * to her page, where "Call now" is, and ends in the small arrow of such rows. The server says who and in which
 * words, and takes the row away by itself.
 *
 * Its "×" (the founder, 24 December 2026) puts the row away until she switches on again; the server remembers it,
 * and the screen is read again. A server from before the "×" sends no name for it, and none is drawn.
 */
export function AvailableForYou({ hosts, onChanged, refused }: { hosts: AppHome["nowForYou"]; /** Reads the home screen again. */ onChanged: () => void | Promise<void>; /** Whether an answer says he may not be here any more; it then takes him away itself. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  // The arrow at the row's end points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // The newest way to read the screen again, by the time an answer is in.
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);
  if (!hosts?.length) return null;

  async function hide(handle: string) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setSaid(null);
    const answer = await ask<unknown>(`/api/app/hosts/${handle}/wait/hide-now`, { body: {} });
    // Whatever came of it, the screen is read again: it shows the rows there are. The buttons wait for that reading.
    if (!refused(answer)) {
      await changed.current();
      if (!answer.ok) setSaid(answer.message);
    }
    working.current = false;
    setBusy(false);
  }

  return (
    <View style={styles.rows}>
      {said ? <Notice>{said}</Notice> : null}
      {hosts.map((host) => (
        <View key={host.handle} style={[styles.row, { backgroundColor: colors.go, borderColor: colors.goLine }]}>
          <Pressable accessibilityRole="link" accessibilityLabel={host.words} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: host.handle } })} style={styles.open}>
            <Photo photoId={host.photoId} name={host.name} small />
            <Text style={[styles.text, { color: colors.text }]}>{host.words}</Text>
            <Ionicons name={onwardIcon(direction)} size={18} color={colors.soft} importantForAccessibility="no" accessibilityElementsHidden />
          </Pressable>
          {host.hide ? (
            <Pressable accessibilityRole="button" accessibilityLabel={host.hide} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void hide(host.handle)} hitSlop={6} style={styles.hide}>
              <Ionicons name="close" size={20} color={colors.soft} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: shape.field, minHeight: 52 },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingStart: 14, paddingEnd: 6, paddingVertical: 6, minHeight: 52 },
  text: { flex: 1, fontSize: type.body, lineHeight: 24, fontWeight: "600" },
  hide: { width: 44, minHeight: 52, alignItems: "center", justifyContent: "center" },
});
