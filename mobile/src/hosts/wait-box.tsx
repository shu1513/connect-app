import { useCalendars } from "expo-localization";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppHostPage } from "../../../src/lib/app-door/types";
import { dayShort, dayWhole, hourName, markOf, marksInZone, WAIT_WORDS, weekdaysFrom } from "../../../src/lib/home/wait-hours";
import { ask } from "@/lib/api";
import { weekStartOf } from "@/lib/host-rules";
import { Button, Notice, QuietLink, TextLink, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** The blue of a marked hour, as on the website's small week. */
const MARKED = "#2563eb";

/**
 * "Tell me when a time opens" on a host's screen (plans/149-tell-me-when-a-time-opens.md, part 3): the link, the
 * small week a person marks whole hours on, and what stands in the link's place once he has asked. As on the
 * website: the hours are on the clock the calendar above shows, and hold for every week.
 *
 * `wait`: what the server sent with her page. `onSignUp`: for someone who is not signed in, the way to sign-up in
 * place of the small week. `onDone`: it was saved or stopped; the screen says the words and reads her page again.
 */
export function WaitBox({ handle, wait, zone, onSignUp, onDone }: { handle: string; wait: NonNullable<AppHostPage["wait"]>; zone: string; onSignUp: (() => void) | null; onDone: (words: string | null) => void }) {
  const colors = useColors();
  const firstWeekday = weekStartOf(useCalendars()[0]?.firstWeekday);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<"save" | "stop" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (onSignUp) return <TextLink label={WAIT_WORDS.link} onPress={onSignUp} />;

  function begin() {
    setMarks(new Set(wait.mine ? marksInZone(wait.mine.marks, wait.mine.timeZone, zone, Date.now()) : []));
    setProblem(null);
    setOpen(true);
  }
  function toggle(mark: number) {
    setMarks((before) => {
      const after = new Set(before);
      if (!after.delete(mark)) after.add(mark);
      return after;
    });
  }
  async function send(what: "save" | "stop") {
    if (busy) return;
    setBusy(what);
    setProblem(null);
    const answer =
      what === "save"
        ? await ask<{ words?: unknown }>(`/api/app/hosts/${handle}/wait`, { body: { marks: [...marks].sort((a, b) => a - b), timeZone: zone, length: wait.length, ...(wait.mine ? { waitId: wait.mine.id } : {}) } })
        : await ask<{ words?: unknown }>(`/api/app/hosts/${handle}/wait/stop`, { body: {} });
    setBusy(null);
    if (answer.ok) {
      setOpen(false);
      onDone(typeof answer.data.words === "string" ? answer.data.words : null);
    } else setProblem(answer.message || WAIT_WORDS.wentWrong);
  }

  if (!open) {
    return wait.mine ? (
      <View>
        <Words>{WAIT_WORDS.saved}</Words>
        {problem ? <Notice>{problem}</Notice> : null}
        <View style={styles.row}>
          <TextLink label={WAIT_WORDS.change} onPress={begin} />
          <QuietLink label={WAIT_WORDS.stop} busy={busy === "stop"} onPress={() => void send("stop")} />
        </View>
      </View>
    ) : (
      <TextLink label={WAIT_WORDS.link} onPress={begin} />
    );
  }

  const days = weekdaysFrom(firstWeekday);
  return (
    <View>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {WAIT_WORDS.title}
      </Text>
      <View style={styles.week}>
        <View style={styles.line}>
          <View style={styles.hour} />
          {days.map((weekday) => (
            <Text key={weekday} allowFontScaling={false} style={[styles.day, { color: colors.text }]}>
              {dayShort(weekday)}
            </Text>
          ))}
        </View>
        {HOURS.map((hour) => (
          <View key={hour} style={styles.line}>
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.hour, styles.hourWords, { color: colors.soft }]}>
              {hourName(hour)}
            </Text>
            {days.map((weekday) => {
              const mark = markOf(weekday, hour);
              const on = marks.has(mark);
              return (
                <Pressable
                  key={mark}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${dayWhole(weekday)} ${hourName(hour)}`}
                  onPress={() => toggle(mark)}
                  style={[styles.square, { borderColor: on ? MARKED : colors.soft, backgroundColor: on ? MARKED : "transparent" }]}
                />
              );
            })}
          </View>
        ))}
      </View>
      {problem ? <Notice>{problem}</Notice> : null}
      <Button label={WAIT_WORDS.save} busy={busy === "save"} disabled={marks.size === 0} onPress={() => void send("save")} />
      <QuietLink label={WAIT_WORDS.cancel} disabled={busy !== null} onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 },
  title: { fontSize: type.body, fontWeight: "700", marginBottom: 8 },
  week: { marginBottom: 12 },
  line: { flexDirection: "row", alignItems: "center" },
  hour: { width: 46 },
  hourWords: { fontSize: 11 },
  day: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700", marginBottom: 4 },
  square: { flex: 1, height: 32, margin: 2, borderWidth: 1, borderRadius: 6 },
});
