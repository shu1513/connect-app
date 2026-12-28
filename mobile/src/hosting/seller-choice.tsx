import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { AppHosting } from "../../../src/lib/app-door/types";
import { besideEachOther } from "@/lib/hosting-rules";
import { askAt } from "@/ui/ask-box";
import { Tick, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * "Business or private": one short question and its two answers, of which she picks one (the founder, 27 December
 * 2026: one short line with two choices). The answers stand beside each other when both are short and the phone
 * has room (not on a narrow screen, not with large text), and under each other when not. The sentence that used to
 * stand under them is drawn only if a server from before still sends one.
 *
 * A small "i" beside the question opens its two short lines in place (the founder, 27 December 2026); a server
 * from before it sends none, and no "i" is drawn.
 */
export function SellerChoice({ seller, chosen, onChoose }: { seller: AppHosting["seller"]; chosen: string | null; onChoose: (value: string) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const beside = besideEachOther(seller.choices, { width, fontScale });
  const colors = useColors();
  const about = seller.about;
  return (
    <>
      <View style={styles.question}>
        <View style={styles.asked}>
          <Words>{seller.question}</Words>
        </View>
        {about ? (
          <Pressable accessibilityRole="button" accessibilityLabel={about.label} onPress={() => askAt(seller.question, about.lines.join("\n\n"))} hitSlop={14} style={styles.about}>
            <View style={[styles.aboutMark, { borderColor: colors.soft }]}>
              <Text allowFontScaling={false} style={[styles.aboutLetter, { color: colors.soft }]}>
                i
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>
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
  question: { flexDirection: "row", alignItems: "center" },
  asked: { flexShrink: 1 },
  about: { height: 22, justifyContent: "center", marginStart: 10 },
  aboutMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  aboutLetter: { fontSize: 12, lineHeight: 14, fontWeight: "700", fontStyle: "italic" },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
});
