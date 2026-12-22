import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCheckInDue } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { TextLink } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "Check in with Sam" (plans/158-check-in.md, part 2): a host's reminders whose day has come, as yellow rows on top
 * of her home screen. A touch on the words opens "People you have talked to" at that person, with her notes open;
 * "Done" takes the reminder away. The rows, their words and who each is about are the server's: a person is named by
 * their mark. Nothing else is said.
 */
export function CheckInRows({ rows, onChanged, refused }: { rows: AppCheckInDue[] | undefined; onChanged: () => void; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const working = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!rows || rows.length === 0) return null;

  async function done(row: AppCheckInDue) {
    if (working.current) return;
    working.current = true;
    setBusy(row.id);
    const answer = await ask<unknown>(`/api/app/contacts/${row.key}/check-in-remove`, { body: { id: row.id } });
    // Whatever came of it, the screen is read again: it shows the rows there are.
    if (!refused(answer)) onChanged();
    working.current = false;
    setBusy(null);
  }

  return (
    <View style={styles.rows}>
      {rows.map((row) => (
        <View key={row.id} style={[styles.row, { backgroundColor: colors.remind, borderColor: colors.remindLine }]}>
          <Pressable accessibilityRole="link" style={styles.words} onPress={() => router.push({ pathname: "/contacts", params: { person: row.key } })}>
            <Text style={[styles.text, { color: colors.text }]}>{row.words}</Text>
          </Pressable>
          {/* One at a time: while one "Done" is on its way, no row offers it. */}
          {busy !== null ? null : <TextLink soft label={row.done} name={`${row.done}: ${row.words}`} onPress={() => void done(row)} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: shape.field, paddingHorizontal: 14, minHeight: 52 },
  words: { flex: 1, minHeight: shape.touch, justifyContent: "center" },
  text: { fontSize: type.body, lineHeight: 24, fontWeight: "600" },
});
