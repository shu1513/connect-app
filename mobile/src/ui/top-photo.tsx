import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, View } from "react-native";
import { Photo } from "./photo";
import { useColors } from "./theme";

/**
 * A person's own photo at the top of a screen (the founder, 1 January 2027: a round picture at the top with an edit
 * button, and on "My account only"). On the Account screen it carries a small camera; on a host's Hosting screen it
 * is the same picture without one. Pressing it opens the photo screen, where the photo is changed.
 *
 * `label`: what pressing it does, for someone who cannot see it ("Add, change or remove my photo").
 */
export function TopPhoto({ photoId, name, label, camera, onPress }: { photoId: string | null; name: string; label: string; camera: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.box}>
      {/* The picture says nothing aloud here: the button's own label does. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Photo photoId={photoId} name={name} top />
      </View>
      {camera ? (
        <View style={[styles.camera, { backgroundColor: colors.surface, borderColor: colors.edge }]}>
          <Ionicons name="camera-outline" size={18} color={colors.text} importantForAccessibility="no" accessibilityElementsHidden />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: "flex-start", width: 96, height: 96 },
  camera: { position: "absolute", right: -4, bottom: -4, width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
