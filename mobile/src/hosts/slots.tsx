import { useState } from "react";
import { zoneLineSaid } from "../../../src/lib/home/open-times-words";
import { zoneName } from "../../../src/lib/home/zone-list";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { dayName, phoneZone, timeOnly } from "@/lib/home-rules";
import { byDay } from "@/lib/host-rules";
import { useDateLocale, useLanguage, useWords } from "@/lib/language";
import { Button } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * A short list of times, day by day in the phone's own time zone
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md, decision 3). Used for the few times of a membership
 * invitation; a host's page shows her open times as a month calendar (open-times.tsx, plans/70). The server sends exact moments;
 * the phone says which day each falls on and writes the times. A host with long hours has a lot of
 * open times: a few days are shown, and more on request.
 *
 * `marked` times carry a star, with the words that say what the star means (a time for members
 * only). With `onChoose`, a time can be touched and leads on to asking for it
 * (plans/45-phone-apps/06-asking-for-a-call.md); without it the times are shown to read.
 */
export function Slots({ starts, marked, markedLabel, onChoose }: { starts: string[]; marked?: string[]; markedLabel?: string; onChoose?: (iso: string) => void }) {
  const colors = useColors();
  // Clock times here follow the language in effect (plans/171, part 2, rule 7).
  const locale = useDateLocale();
  // The names of the time zones in the language in effect (plans/171, piece 2a).
  const zoneWords = useWords("zones");
  // The line that names the clock is the month calendar's own (the area "open-times"), and "Show more days" one of
  // the shared pieces' (the area "app-pieces"): in the language in effect (plans/171, part 4, piece 4a).
  const language = useLanguage();
  const times = useWords("open-times");
  const { moreDays } = useWords("app-pieces");
  const [daysShown, setDaysShown] = useState(4);
  const zone = phoneZone();
  const days = byDay(starts, zone);
  const isMarked = new Set(marked ?? []);
  return (
    <View style={styles.all}>
      <Text style={[styles.small, { color: colors.soft }]}>{zoneLineSaid(times, zoneName(zoneWords, zone, zone), isMarked.size > 0 && markedLabel ? markedLabel : null, language)}</Text>
      {days.slice(0, daysShown).map(({ day, starts: times }) => {
        // On the night the clocks go back, two different moments have the same time of day: then each says which it is.
        const plain = times.map((iso) => new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }));
        const twice = new Set(plain).size < plain.length;
        const label = (iso: string, index: number) => (twice ? timeOnly(iso) : plain[index]);
        return (
        <View key={day} style={styles.day}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.small, styles.bold, { color: colors.text }]}>
            {dayName(day, true)}
          </Text>
          <View style={styles.times}>
            {times.map((iso, index) => {
              const said = `${label(iso, index)}${isMarked.has(iso) && markedLabel ? `, ${markedLabel}` : ""}`;
              const words = (
                <Text style={[styles.small, { color: colors.text }]}>
                  {label(iso, index)}
                  {isMarked.has(iso) ? " ★" : ""}
                </Text>
              );
              return onChoose ? (
                <Pressable key={iso} accessibilityRole="button" accessibilityLabel={`${dayName(day, true)}, ${said}`} onPress={() => onChoose(iso)} style={({ pressed }) => [styles.time, styles.touch, { borderColor: colors.edge, backgroundColor: pressed ? colors.notice : colors.surface }]}>
                  {words}
                </Pressable>
              ) : (
                <View key={iso} style={[styles.time, { borderColor: colors.edge }]} accessible accessibilityLabel={said}>
                  {words}
                </View>
              );
            })}
          </View>
        </View>
        );
      })}
      {days.length > daysShown ? <Button label={moreDays} kind="plain" onPress={() => setDaysShown(daysShown + 7)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12 },
  day: { gap: 8 },
  times: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  time: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  touch: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
