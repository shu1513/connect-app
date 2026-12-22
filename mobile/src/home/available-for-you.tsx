import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppHome } from "../../../src/lib/app-door/types";
import { Photo } from "@/ui/photo";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "Maya Chen is available now" (plans/160-available-now-in-my-hours.md, part 2): a host he pressed "Notify me" for
 * is available now, inside the hours he marked. A light green row on top of his home screen; all of it is one touch
 * to her page, where "Call now" is. The server says who and in which words, and takes the row away by itself.
 */
export function AvailableForYou({ hosts }: { hosts: AppHome["nowForYou"] }) {
  const colors = useColors();
  if (!hosts?.length) return null;
  return (
    <View style={styles.rows}>
      {hosts.map((host) => (
        <Pressable
          key={host.handle}
          accessibilityRole="link"
          accessibilityLabel={host.words}
          onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: host.handle } })}
          style={[styles.row, { backgroundColor: colors.go, borderColor: colors.goLine }]}
        >
          <Photo photoId={host.photoId} name={host.name} small />
          <Text style={[styles.text, { color: colors.text }]}>{host.words}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: shape.field, paddingHorizontal: 14, paddingVertical: 6, minHeight: 52 },
  text: { flex: 1, fontSize: type.body, lineHeight: 24, fontWeight: "600" },
});
