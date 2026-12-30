import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ask } from "@/lib/api";
import { roomBackOf } from "@/lib/room-back-rules";
import { shape, type, useColors } from "@/ui/theme";

/** The apps' step for the row's "×" (src/app/api/app/room-back/route.ts). */
const STEP = "/api/app/room-back";

/**
 * "Maya Chen has room for your membership again" (plans/191-members-when-dates-are-taken-off.md, rule 3; the
 * founder, 29 December 2026): a membership paused because the host's hours had no room can be resumed this minute.
 * Near the top of his home screen, under the time a host set aside: both are a host's offer to him. Pressed at the
 * words or at "Resume", it opens the membership's screen, where he resumes; the small "×" puts it away. The server
 * says who and in which words; her name is bold. An older server sends no rows.
 */
export function RoomBackRows({ rows, onChanged }: { rows: unknown; /** After "×": the screen is read again. */ onChanged: () => void }) {
  const colors = useColors();
  // Put away on this phone already: gone at once, before the server's answer and the next reading.
  const [away, setAway] = useState<string[]>([]);
  const shown = roomBackOf(rows).filter((row) => !away.includes(row.membershipId));
  if (shown.length === 0) return null;

  async function putAway(membershipId: string) {
    setAway((before) => [...before, membershipId]);
    const answer = await ask<unknown>(STEP, { body: { away: membershipId } });
    // Not put away on the server (no connection, say): the row comes back, and he can press again.
    if (!answer.ok) setAway((before) => before.filter((one) => one !== membershipId));
    onChanged();
  }

  return (
    <View style={styles.rows}>
      {shown.map((row) => {
        const open = () => router.push({ pathname: "/memberships/[id]", params: { id: row.membershipId } });
        return (
          <View key={row.membershipId} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Pressable accessibilityRole="link" accessibilityLabel={row.said.map((part) => (typeof part === "string" ? part : part.bold)).join("")} onPress={open} style={({ pressed }) => [styles.open, pressed ? { opacity: 0.6 } : null]}>
              <Text style={[styles.text, { color: colors.text }]}>
                {row.said.map((part, at) =>
                  typeof part === "string" ? (
                    part
                  ) : (
                    <Text key={at} style={styles.bold}>
                      {part.bold}
                    </Text>
                  ),
                )}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={row.away} onPress={() => void putAway(row.membershipId)} hitSlop={6} style={styles.away}>
              <Ionicons name="close" size={18} color={colors.edge} importantForAccessibility="no" accessibilityElementsHidden />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={row.resume} onPress={open} style={({ pressed }) => [styles.resume, { backgroundColor: pressed ? colors.accentDeep : colors.accent }]}>
              <Text style={[styles.resumeLabel, { color: colors.onAccent }]}>{row.resume}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  // The measures of the row "Sam requested and got an automatic refund" (auto-refund-rows.tsx).
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: shape.field, minHeight: 52, paddingStart: 12, paddingEnd: 8 },
  open: { flex: 1, paddingVertical: 8 },
  text: { fontSize: type.body - 1, lineHeight: 22 },
  bold: { fontWeight: "700" },
  away: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  resume: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  resumeLabel: { fontSize: type.body - 1, fontWeight: "700" },
});
