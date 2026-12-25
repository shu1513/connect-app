import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { WaitingRow } from "@/home/waiting-row";
import { localTime } from "@/lib/home-rules";
import { setAsideParts, type SetAsideRow } from "@/lib/request-rules";

/**
 * "Jordan Lee set aside Dec 29, 4:00 PM just for you" (the founder, 24 December 2026): a time a host keeps for this
 * person, one row for each, pressed whole, the way to that time's booking screen. Near the top of his home screen,
 * right under "… is available now": both are a host's offer to him. White, with the small calendar and the arrow of
 * the row of people who wait for a time; green is for "available now". Her name is bold. The server says who, when
 * and in which words, as one sentence in parts, in the order the person's language puts them (plans/171, part 2,
 * piece 2c); the moment is written in the phone's own time.
 */
export function SetAside({ rows }: { rows: SetAsideRow[] | null }) {
  if (!rows?.length) return null;
  return (
    <View style={styles.rows}>
      {rows.map((row) => (
        <WaitingRow key={row.id} pieces={setAsideParts(row).map((part) => (typeof part === "string" || "bold" in part ? part : localTime(part.time)))} onPress={() => router.push({ pathname: "/book/[handle]", params: { handle: row.handle, kept: row.id } })} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
});
