import { StyleSheet, Text, View } from "react-native";
import type { AppHeading } from "../../../src/lib/app-door/types";
import { type, useColors } from "@/ui/theme";

/**
 * The host's heading at the top of the screens where a customer asks, calls now or books as a
 * member (plans/62-stand-in-hosts.md, decision 28): her confirmed account as the big line and the
 * name she typed below it, so that two hosts who typed the same name can still be told apart at
 * the last step. Nothing when none of her accounts is shown: the screen's own title already
 * carries her typed name.
 */
export function BookingHeading({ heading }: { heading: AppHeading }) {
  const colors = useColors();
  if (!heading.below) return null;
  return (
    <View accessible accessibilityLabel={`${heading.main}, ${heading.below}`}>
      <Text maxFontSizeMultiplier={1.5} style={[styles.main, { color: colors.text }]}>
        {heading.main}
      </Text>
      <Text style={[styles.below, { color: colors.soft }]}>{heading.below}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
  below: { fontSize: type.small, lineHeight: 20 },
});
