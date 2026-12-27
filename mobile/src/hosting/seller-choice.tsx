import { StyleSheet, useWindowDimensions, View } from "react-native";
import type { AppHosting } from "../../../src/lib/app-door/types";
import { besideEachOther } from "@/lib/hosting-rules";
import { Tick, Words } from "@/ui/pieces";

/**
 * "Business or private": one short question and its two answers, of which she picks one (the founder, 27 December
 * 2026: one short line with two choices). The answers stand beside each other when both are short and the phone
 * has room (not on a narrow screen, not with large text), and under each other when not. The sentence that used to
 * stand under them is drawn only if a server from before still sends one.
 */
export function SellerChoice({ seller, chosen, onChoose }: { seller: AppHosting["seller"]; chosen: string | null; onChoose: (value: string) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const beside = besideEachOther(seller.choices, { width, fontScale });
  return (
    <>
      <Words>{seller.question}</Words>
      <View accessibilityRole="radiogroup" accessibilityLabel={seller.question} style={beside ? styles.row : undefined}>
        {seller.choices.map((choice) => (
          <View key={choice.value} style={beside ? styles.half : undefined}>
            <Tick radio label={choice.label} checked={chosen === choice.value} onChange={() => onChoose(choice.value)} />
          </View>
        ))}
      </View>
      {seller.hint.trim() !== "" ? <Words soft>{seller.hint}</Words> : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
});
