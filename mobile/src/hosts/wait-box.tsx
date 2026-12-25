import { useCalendars } from "expo-localization";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AppHostPage } from "../../../src/lib/app-door/types";
import { marksInZone, sameMarks, WAIT_WORDS, weekdaysFrom } from "../../../src/lib/home/wait-hours";
import { zoneName } from "../../../src/lib/home/zone-list";
import { ask } from "@/lib/api";
import { weekStartOf } from "@/lib/host-rules";
import { useWords } from "@/lib/language";
import { Button, Notice, QuietLink, TextLink, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { WaitWeek } from "./wait-week";

/**
 * "Notify me when a time opens" on a host's screen (plans/149-tell-me-when-a-time-opens.md, part 3): the link, the
 * small week a person marks whole hours on (a calendar, `WaitWeek`, plans/150), and what stands in the link's place
 * once he has asked. As on the
 * website: the hours are on the clock the calendar above shows, and hold for every week. The small week names
 * that clock itself (a host with no open times has no calendar above it), its marks move with a zone picked
 * while it is open, and hours he did not touch are sent back exactly as they were saved.
 *
 * `name`: the host's name, for the heading over the small week. `wait`: what the server sent with her page. `phoneZone`: the phone's own zone, by which a zone is named. `onSignUp`: for someone who is not signed in, the way to sign-up in
 * place of the small week. `onDone`: it was saved or stopped; the screen says the words and reads her page again.
 * `onHold`: an edge of a block is held, or let go; the screen stands still meanwhile (the same function every time).
 */
export function WaitBox({ handle, name, wait, zone, phoneZone, onSignUp, onDone, onHold }: { handle: string; name: string; wait: NonNullable<AppHostPage["wait"]>; zone: string; phoneZone: string; onSignUp: (() => void) | null; onDone: (words: string | null) => void; onHold: (held: boolean) => void }) {
  const colors = useColors();
  // The names of the time zones in the language in effect (plans/171, piece 2a).
  const zoneWords = useWords("zones");
  // The link's own words are her page's (piece 2e); what it opens is piece 2f, and English until then.
  const link = useWords("host-page").notify;
  const firstWeekday = weekStartOf(useCalendars()[0]?.firstWeekday);
  // The marks with the clock they were made on, and whether he has touched them since the small week opened.
  const [edit, setEdit] = useState<{ id: string | null; marks: number[]; zone: string; at: number; touched: boolean } | null>(null);
  const [busy, setBusy] = useState<"save" | "stop" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (onSignUp) return <TextLink label={link} onPress={onSignUp} />;

  const marks = new Set(edit ? marksInZone(edit.marks, edit.zone, zone, edit.at) : []);
  function begin() {
    // With the hours it was opened for: the screen reads her page again by itself, and hours he stopped elsewhere in
    // the meantime must not come back with this save.
    setEdit({ id: wait.mine?.id ?? null, marks: wait.mine?.marks ?? [], zone: wait.mine?.timeZone ?? zone, at: Date.now(), touched: false });
    setProblem(null);
  }
  function change(after: number[]) {
    // A tap or a pull that leaves the hours as they are is not a change: untouched hours go back exactly as they were saved.
    if (!edit || sameMarks(after, marks)) return;
    setEdit({ ...edit, marks: after, zone, touched: true });
  }
  async function send(what: "save" | "stop") {
    if (busy) return;
    setBusy(what);
    setProblem(null);
    const answer =
      what === "save"
        ? await ask<{ words?: unknown }>(`/api/app/hosts/${handle}/wait`, { body: { ...(edit?.touched ? { marks: [...marks].sort((a, b) => a - b), timeZone: zone } : { marks: edit?.marks ?? [], timeZone: edit?.zone ?? zone }), length: wait.length, ...(edit?.id ? { waitId: edit.id } : {}) } })
        : await ask<{ words?: unknown }>(`/api/app/hosts/${handle}/wait/stop`, { body: {} });
    setBusy(null);
    if (answer.ok) {
      setEdit(null);
      onDone(typeof answer.data.words === "string" ? answer.data.words : null);
    } else setProblem(answer.message || WAIT_WORDS.wentWrong);
  }

  if (!edit) {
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
      <TextLink label={link} onPress={begin} />
    );
  }

  const days = weekdaysFrom(firstWeekday);
  return (
    <View>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
        {WAIT_WORDS.title(name)}
      </Text>
      <Text style={[styles.zone, { color: colors.soft }]}>Time zone: {zoneName(zoneWords, zone, phoneZone)}</Text>
      {/* Drawn anew for another time zone: a pull that was going on is over, and the marks stand where that clock puts them. */}
      <WaitWeek key={zone} days={days} marks={marks} onChange={change} onHold={onHold} />
      {problem ? <Notice>{problem}</Notice> : null}
      <Button label={WAIT_WORDS.save} busy={busy === "save"} disabled={marks.size === 0} onPress={() => void send("save")} />
      <QuietLink label={WAIT_WORDS.cancel} disabled={busy !== null} onPress={() => setEdit(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 },
  title: { fontSize: type.body, fontWeight: "700" },
  zone: { fontSize: 13, marginBottom: 8 },
});
