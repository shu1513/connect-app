import { router } from "expo-router";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { addressShown } from "@/lib/home-rules";
import { useWords } from "@/lib/language";
import { TextLink } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/**
 * Her page's address, written out, with "Share my link" beside it: at the top of a host's Home, before everything
 * else, as on the website's home page (the founder, 29 December 2026: "no button alone in a box"). The address
 * opens her own page; the button hands the full address to the phone's own share sheet ("Copy", Instagram,
 * Messages and the rest). Where the two do not fit side by side, the button goes under the address.
 *
 * Only for a page that is open to everyone: the server sends its address only then.
 */
export function ShareRow({ handle, url }: { /** Her page's handle, for the way to her own page. */ handle: string | null; url: string }) {
  const colors = useColors();
  const label = useWords("share-link").button;
  const shown = addressShown(url);
  return (
    <View style={styles.row}>
      <View style={styles.address}>{handle ? <TextLink label={shown} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle } })} /> : <Text style={[styles.words, { color: colors.text }]}>{shown}</Text>}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => void Share.share({ message: url }).catch(() => {})} style={({ pressed }) => [styles.button, { borderColor: colors.edge, backgroundColor: pressed ? colors.line : colors.surface }]}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 },
  /** A long address breaks inside the row instead of pushing the row wider than the screen. */
  address: { flexShrink: 1 },
  words: { fontSize: type.body, lineHeight: 26 },
  button: { minHeight: shape.touch, minWidth: shape.touch, borderWidth: 1, borderRadius: shape.pill, paddingVertical: 10, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  label: { fontSize: type.body, fontWeight: "600" },
});
