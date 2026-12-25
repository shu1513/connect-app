import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, View } from "react-native";
import { sentenceLanguage } from "../../../src/lib/home/day-names";
import { HOURS_WORDS } from "../../../src/lib/home/hours-words";
import { say } from "../../../src/lib/home/say";
import { clockDate, clockOf, clockRead, dayRead, dayWithClock, stampDate, stampOf, stampWords } from "@/lib/calendar-rules";
import { useLanguage, useWords } from "@/lib/language";
import { Button, Words } from "./pieces";

/**
 * A time of day ("18:00"), a day and time ("2026-12-24T09:00"), or a day alone ("2026-12-24", for
 * a note with a date), chosen with the phone's own chooser
 * (plans/45-phone-apps/15-a-hosts-hours.md, decisions 2 and 3).
 *
 * The chooser is told to work in UTC and its hands are taken as they stand: what the person sets
 * is what is kept, whatever zone the phone is in. Whose clock that is (a host's calendar zone) is
 * said by the screen, and read by the server.
 *
 * An Android phone asks in a window of its own (for a day and time: the day first, then the time).
 * An iPhone shows the wheels in the page, with "Done" under them. What the wheels show is taken
 * as they turn, and "Done" takes it too, so that the time they start on can be taken as it is.
 */
export function WhenField({ label, kind, value, onChange, disabled = false }: { label: string; kind: "clock" | "moment" | "day"; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<Date | null>(null);
  // When the form is emptied (its step was done), wheels that are still open are closed with it.
  const [seen, setSeen] = useState(value);
  const language = useLanguage();
  // The field's own sentences (plans/171, part 4, piece 4a). Two of them stand in other areas already, once: "From:
  // 6:00 PM" is the line of one of a host's choices (the area "hours"), and "Done" the hours calendar's ("hours-grid").
  const own = useWords("app-pieces");
  const { chosen } = useWords("hours").app;
  const { done } = useWords("hours-grid");
  // What is chosen, written as the language of its line writes a day and a time (plans/171, part 2, rule 7): the
  // language in effect, or English while that line still waits for its translation.
  const lineIn = sentenceLanguage(chosen, HOURS_WORDS.app.chosen, language);
  const shown = kind === "clock" ? clockRead(value, lineIn) : kind === "day" ? dayRead(value, lineIn) : stampWords(value, lineIn);
  // (A day alone is kept as noon of that day while it is being chosen, and written back without the time.)
  const start = () => (kind === "clock" ? clockDate(value) : stampDate(kind === "day" && value ? `${value}T12:00` : value));
  const written = (chosen: Date) => (kind === "clock" ? clockOf(chosen) : kind === "day" ? stampOf(chosen).slice(0, 10) : stampOf(chosen));
  if (seen !== value) {
    setSeen(value);
    if (!value) setDraft(null);
    // The time was set from outside (a tap on a calendar beside this field) while the wheels were open: they turn to it, so that "Done" does not write the old time back.
    else if (draft && written(draft) !== value) setDraft(start());
  }

  function choose() {
    if (Platform.OS !== "android") {
      setDraft(start());
      return;
    }
    const time = (day: Date | null) =>
      DateTimePickerAndroid.open({
        value: start(),
        mode: "time",
        is24Hour: false,
        timeZoneName: "UTC",
        onValueChange: (_event, chosen) => onChange(written(day ? dayWithClock(day, chosen) : chosen)),
      });
    if (kind === "clock") time(null);
    else if (kind === "day") DateTimePickerAndroid.open({ value: start(), mode: "date", timeZoneName: "UTC", onValueChange: (_event, day) => onChange(written(day)) });
    else DateTimePickerAndroid.open({ value: start(), mode: "date", timeZoneName: "UTC", onValueChange: (_event, day) => time(day) });
  }

  return (
    <View>
      <Words>{shown ? say(chosen, { label, value: shown }, language) : say(own.notChosen, { label }, language)}</Words>
      {draft ? (
        <>
          {/* While the form is on its way (`disabled`), open wheels and "Done" do nothing: a time set then would be lost when the form is emptied. */}
          <DateTimePicker value={draft} mode={kind === "clock" ? "time" : kind === "day" ? "date" : "datetime"} display="spinner" timeZoneName="UTC" disabled={disabled} onValueChange={(_event, chosen) => (disabled ? undefined : (setDraft(chosen), onChange(written(chosen))))} />
          <Button
            label={done}
            kind="plain"
            disabled={disabled}
            onPress={() => {
              if (disabled) return;
              onChange(written(draft));
              setDraft(null);
            }}
          />
        </>
      ) : (
        <Button label={say(shown ? own.change : own.choose, { label }, language)} kind="plain" disabled={disabled} onPress={choose} />
      )}
    </View>
  );
}
