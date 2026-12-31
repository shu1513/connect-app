import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { invitationRowOf } from "@/lib/invitation-row-rules";
import { Photo } from "@/ui/photo";
import { shape, type, useColors } from "@/ui/theme";

/**
 * "Maya Brooks personally invited you to become a member" (plans/195-invite-with-a-message.md; the founder,
 * 30 December 2026: a row on Home, "after the customer's immediate calls"): his newest open invitation to a host's
 * membership, until it is answered or runs out. Her picture, the title, and one button that opens the invitation on
 * her page, where what she wrote, the amount and the time stand with "Accept" and "Decline" (the founder: the row
 * "should instead lead the customer to the invitation, because the customer needs to see more details before
 * deciding"). Every word is the server's; an older server sends no row.
 */
export function InvitationRow({ row }: { row: unknown }) {
  const colors = useColors();
  const shown = invitationRowOf(row);
  if (!shown) return null;
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.top}>
        <Photo photoId={shown.photoId} name={shown.name} small />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
          {shown.title}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={shown.open} onPress={() => router.push({ pathname: "/h/[handle]", params: { handle: shown.handle } })} style={({ pressed }) => [styles.button, { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}>
        <Text style={[styles.label, { color: colors.onAccent }]}>{shown.open}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: shape.field, paddingVertical: 10, paddingHorizontal: 12, gap: 10 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, fontSize: type.body - 1, lineHeight: 22, fontWeight: "700" },
  button: { alignSelf: "flex-start", minHeight: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  label: { fontSize: type.body - 1, fontWeight: "700" },
});
