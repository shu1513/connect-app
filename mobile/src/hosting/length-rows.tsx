import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { AppCalendar } from "../../../src/lib/app-door/types";
import { lengthSaid } from "../../../src/lib/home/length-words";
import { lengthOf, lengthPriceWords, minutesTyped } from "@/lib/calendar-rules";
import { useLanguage, useWords } from "@/lib/language";
import { TextLink } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";

/**
 * What the rows are drawn from: the part of her hours screen's answer about her lengths that the rows read. The
 * form for applying to host hands in the same, with the price she is typing (plans/198-call-lengths-on-my-price.md).
 */
export type LengthRowsSaid = Pick<AppCalendar["choices"]["lengths"], "most" | "min" | "max" | "pricePer15Cents" | "currency" | "minutesLabel" | "priceLabel" | "minutesWord" | "add" | "remove">;

/**
 * Her call lengths (plans/146-three-typed-call-lengths.md), on her hours screen and under her price when she applies
 * (plans/198): one to three rows, each a box for the minutes with the
 * phone's number keyboard, the word "minutes" (plans/194, part 3), the price of such a call on the right as she
 * types, and a × that takes the row away;
 * "+ Add call length" under them while there are fewer than the most. Over an hour, the length stands in words under its
 * box (not under 60: nobody needs "1 hour" there; the founder, 31 December 2026). Whether a number is a length is the server's to say when she saves: a number it would refuse shows no price.
 */
export function LengthRows({ lengths, rows, onRows, disabled }: { lengths: LengthRowsSaid; rows: readonly string[]; onRows: (rows: string[]) => void; disabled: boolean }) {
  const colors = useColors();
  const language = useLanguage();
  const lengthsSaid = useWords("lengths");
  // The box that was just added takes the cursor.
  const [added, setAdded] = useState<number | null>(null);
  const price = lengths.pricePer15Cents ?? null;
  // "[15] minutes … $25.00": the word stands beside each box and no headings stand over the rows (plans/194, part 3).
  // A server from before that sends no such word: the two headings are drawn as they were.
  const word = lengths.minutesWord ?? null;
  return (
    <View style={lengthStyles.rows}>
      {word === null ? (
        <View style={lengthStyles.row}>
          <Text style={[lengthStyles.small, lengthStyles.box, { color: colors.soft }]}>{lengths.minutesLabel}</Text>
          <Text style={[lengthStyles.small, lengthStyles.price, { color: colors.soft }]}>{price === null ? "" : lengths.priceLabel}</Text>
          <View style={lengthStyles.remove} />
        </View>
      ) : null}
      {rows.map((typed, index) => {
        const minutes = lengthOf(typed, lengths);
        return (
          <View key={index} style={lengthStyles.one}>
            <View style={lengthStyles.row}>
              <TextInput
                accessibilityLabel={lengths.minutesLabel}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={3}
                editable={!disabled}
                autoFocus={added === index}
                value={typed}
                onChangeText={(next) => onRows(rows.map((row, at) => (at === index ? minutesTyped(next) : row)))}
                style={[lengthStyles.input, word === null ? lengthStyles.box : lengthStyles.shortBox, { backgroundColor: colors.surface, borderColor: colors.edge, color: colors.text }]}
              />
              {word === null ? (
                <Text style={[lengthStyles.body, lengthStyles.price, { color: colors.text }]}>{minutes !== null && price !== null ? lengthPriceWords(price, minutes, lengths.currency) : ""}</Text>
              ) : (
                // The word and the amount share the room between the box and the ×. Where both do not fit on one line
                // (a narrow phone, a long amount such as "CZK 2,400.00"), the amount goes under the word, whole.
                <View style={lengthStyles.wordAndPrice}>
                  {/* Not read out: the box is already read out as "Minutes". */}
                  <Text accessible={false} importantForAccessibility="no" style={[lengthStyles.body, { color: colors.text }]}>
                    {word}
                  </Text>
                  <Text style={[lengthStyles.body, lengthStyles.priceAtEnd, { color: colors.text }]}>{minutes !== null && price !== null ? lengthPriceWords(price, minutes, lengths.currency) : ""}</Text>
                </View>
              )}
              {rows.length > 1 && !disabled ? (
                <Pressable accessibilityRole="button" accessibilityLabel={lengths.remove} onPress={() => (Keyboard.dismiss(), setAdded(null), onRows(rows.filter((_, at) => at !== index)))} style={[lengthStyles.remove, lengthStyles.removeButton]}>
                  <Text style={[lengthStyles.body, { color: colors.text }]}>×</Text>
                </Pressable>
              ) : (
                <View style={lengthStyles.remove} />
              )}
            </View>
            {minutes !== null && minutes > 60 ? <Text style={[lengthStyles.small, { color: colors.soft }]}>{lengthSaid(lengthsSaid, minutes, language)}</Text> : null}
          </View>
        );
      })}
      {rows.length < (lengths.most ?? 0) && !disabled ? <TextLink label={`+ ${lengths.add}`} onPress={() => (setAdded(rows.length), onRows([...rows, ""]))} /> : null}
    </View>
  );
}

const lengthStyles = StyleSheet.create({
  rows: { gap: 8 },
  one: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  box: { width: 104 },
  // With the word "minutes" beside it, the box is as wide as three digits need.
  // (The number stands in the middle of its box, as on the website: plans/198.)
  shortBox: { width: 76, textAlign: "center", paddingHorizontal: 4 },
  wordAndPrice: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 },
  // (Pushed to the end of its line, also when it stands alone on the second one.)
  priceAtEnd: { marginStart: "auto" },
  input: { minHeight: shape.touch, borderWidth: 1, borderRadius: shape.field, paddingVertical: 10, paddingHorizontal: 14, fontSize: type.body },
  // ("right" is the end of the line here: a phone reads it the other way round by itself where the screen is read from the right.)
  price: { flex: 1, textAlign: "right" },
  remove: { width: shape.touch, height: shape.touch },
  // A plain × with no line around it (the founder, 31 December 2026, plans/198), as large to press as before.
  removeButton: { alignItems: "center", justifyContent: "center" },
  small: { fontSize: type.small, lineHeight: 20 },
  body: { fontSize: type.body, lineHeight: 22 },
});
