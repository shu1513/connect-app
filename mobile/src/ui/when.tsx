import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, View } from "react-native";
import { clockDate, clockOf, dayWithClock, stampDate, stampOf, stampWords } from "@/lib/calendar-rules";
import { Button, Words } from "./pieces";

/**
 * A time of day ("18:00"), or a day and time ("2026-12-24T09:00"), chosen with the phone's own
 * chooser (plans/45-phone-apps/15-a-hosts-hours.md, decisions 2 and 3).
 *
 * The chooser is told to work in UTC and its hands are taken as they stand: what the person sets
 * is what is kept, whatever zone the phone is in. Whose clock that is (a host's calendar zone) is
 * said by the screen, and read by the server.
 *
 * An Android phone asks in a window of its own (for a day and time: the day first, then the time).
 * An iPhone shows the wheels in the page, with "Done" under them. What the wheels show is taken
 * as they turn, and "Done" takes it too, so that the time they start on can be taken as it is.
 */
export function WhenField({ label, kind, value, onChange, disabled = false }: { label: string; kind: "clock" | "moment"; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<Date | null>(null);
  // When the form is emptied (its step was done), wheels that are still open are closed with it.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (!value) setDraft(null);
  }
  const shown = kind === "clock" ? value : stampWords(value);
  const start = () => (kind === "clock" ? clockDate(value) : stampDate(value));
  const written = (chosen: Date) => (kind === "clock" ? clockOf(chosen) : stampOf(chosen));

  function choose() {
    if (Platform.OS !== "android") {
      setDraft(start());
      return;
    }
    const time = (day: Date | null) =>
      DateTimePickerAndroid.open({
        value: start(),
        mode: "time",
        is24Hour: true,
        timeZoneName: "UTC",
        onValueChange: (_event, chosen) => onChange(written(day ? dayWithClock(day, chosen) : chosen)),
      });
    if (kind === "clock") time(null);
    else DateTimePickerAndroid.open({ value: start(), mode: "date", timeZoneName: "UTC", onValueChange: (_event, day) => time(day) });
  }

  return (
    <View>
      <Words>
        {label}: {shown || "not chosen yet"}
      </Words>
      {draft ? (
        <>
          {/* While the form is on its way (`disabled`), open wheels and "Done" do nothing: a time set then would be lost when the form is emptied. */}
          <DateTimePicker value={draft} mode={kind === "clock" ? "time" : "datetime"} display="spinner" timeZoneName="UTC" disabled={disabled} onValueChange={(_event, chosen) => (disabled ? undefined : (setDraft(chosen), onChange(written(chosen))))} />
          <Button
            label="Done"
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
        <Button label={shown ? `Change (${label.toLowerCase()})` : `Choose (${label.toLowerCase()})`} kind="plain" disabled={disabled} onPress={choose} />
      )}
    </View>
  );
}
