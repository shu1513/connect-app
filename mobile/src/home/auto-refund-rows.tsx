import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppAutoRefundRow } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { shortDay } from "@/lib/home-rules";
import { useDirection } from "@/lib/language";
import { refundRowCall } from "@/lib/refund-rules";
import { onwardIcon } from "@/lib/turn-rules";
import { shape, type, useColors } from "@/ui/theme";

/** The apps' step for these rows (src/app/api/app/refund-notices/route.ts). A server from before it answers "not found", which changes nothing here. */
const STEP = "/api/app/refund-notices";

/**
 * "Sam requested and got an automatic refund · Dec 24 call" (plans/177-automatic-refund-row-and-my-calls.md, part 1;
 * the founder's words, 25 December 2026): a notice for each refund request about her calls that the app answered by
 * itself. Under the rows that wait for her, white, with no orange "!": nothing waits for her here. Pressed whole, it
 * opens the call's screen, where the answer stands; the small "×" before the arrow puts it away. The words wrap and
 * are never cut short: "automatic refund" is always in sight.
 *
 * Shown on two looks at her home screen at most. A look is told to the server each time this screen comes in front
 * with rows on it, and when the app comes back to the front on it; never by the screen's own reading every half
 * minute. The server counts a look within the hour after the last as the same one. An older server sends no rows.
 */
export function AutoRefundRows({ rows, onOpen, onChanged }: { rows: AppAutoRefundRow[] | undefined; onOpen: (callId: string) => void; /** After "×": the screen is read again. */ onChanged: () => void }) {
  const colors = useColors();
  // The arrow at the row's end points the way the reading goes on (lib/turn-rules.ts).
  const direction = useDirection();
  // Put away on this phone already: gone at once, before the server's answer and the next reading.
  const [away, setAway] = useState<string[]>([]);
  const shown = (rows ?? []).filter((row) => !away.includes(row.callId));
  const ids = shown.map((row) => row.callId).join(",");
  // The rows of this moment, the rows told of in this look, and whether this screen is in front.
  const now = useRef(ids);
  const told = useRef(new Set<string>());
  const inFront = useRef(false);
  const tell = useCallback((which: string[]) => {
    if (which.length === 0 || AppState.currentState !== "active") return;
    for (const id of which) told.current.add(id);
    void ask<unknown>(STEP, { body: { shown: which } });
  }, []);

  // A look: this screen comes in front, or the app comes back to the front on it. Every row is told of.
  useFocusEffect(
    useCallback(() => {
      const look = () => {
        told.current = new Set();
        tell(now.current === "" ? [] : now.current.split(","));
      };
      inFront.current = true;
      look();
      const back = AppState.addEventListener("change", (state) => (state === "active" ? look() : undefined));
      return () => {
        inFront.current = false;
        back.remove();
      };
    }, [tell]),
  );
  // A row that arrives while the screen stays in front is told of alone: the others have not been looked at again.
  useEffect(() => {
    now.current = ids;
    if (inFront.current && ids !== "") tell(ids.split(",").filter((id) => !told.current.has(id)));
  }, [ids, tell]);

  if (shown.length === 0) return null;

  async function putAway(callId: string) {
    setAway((before) => [...before, callId]);
    await ask<unknown>(STEP, { body: { away: callId } });
    onChanged();
  }

  return (
    <>
      {shown.map((row) => {
        const call = refundRowCall(row, shortDay);
        return (
          <View key={row.callId} style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Pressable accessibilityRole="link" accessibilityLabel={`${row.lead}, ${call}`} onPress={() => onOpen(row.callId)} style={({ pressed }) => [styles.open, pressed ? { opacity: 0.6 } : null]}>
              <Text style={[styles.text, { color: colors.text }]}>
                <Text style={styles.bold}>{row.lead}</Text>
                {` · ${call}`}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={row.away} onPress={() => void putAway(row.callId)} hitSlop={6} style={styles.away}>
              <Ionicons name="close" size={18} color={colors.edge} importantForAccessibility="no" accessibilityElementsHidden />
            </Pressable>
            <Pressable onPress={() => onOpen(row.callId)} importantForAccessibility="no" accessibilityElementsHidden style={styles.onward}>
              <Ionicons name={onwardIcon(direction)} size={16} color={colors.edge} />
            </Pressable>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  // The measures of the row "Sam asked for a refund" (refund-rows.tsx): the two stand one under the other.
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: shape.field, minHeight: 52, paddingStart: 12, paddingEnd: 8 },
  open: { flex: 1, paddingVertical: 8 },
  text: { fontSize: type.body - 1, lineHeight: 22 },
  bold: { fontWeight: "700" },
  away: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  onward: { height: 44, paddingStart: 2, paddingEnd: 4, justifyContent: "center" },
});
