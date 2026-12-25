import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppReminder, AppReminderDone, AppReminderPerson } from "../../../src/lib/app-door/types";
import { REMINDER, tidyReminderText } from "../../../src/lib/home/check-in";
import { takeOffSaid } from "../../../src/lib/home/reminder-words";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { dayName, isReminderPeople } from "@/lib/home-rules";
import { Button, Field, Notice, TextLink, Words } from "@/ui/pieces";
import { shape, type, useColors } from "@/ui/theme";
import { WhenField } from "@/ui/when";
import { useReminderSaid } from "./reminder-said";

/**
 * What the box "Reminder" holds for a new one (plans/159-reminders-on-the-calendar.md, part 3), as on the website:
 * the day, one line for her words, the people she linked as chips (a touch takes one off), "Add a person" and
 * "Save". Nothing in it explains what a reminder is.
 *
 * "Add a person" asks the server, once, for the people a reminder of hers can be about; a field narrows them by
 * name. Whether she may, the day and the limits are decided on the server; a refusal is said here, and what she
 * typed stays. `refused`: the home screen's handler for "this person may not be here any more".
 *
 * Its words are the area "reminders", in the language in effect (plans/171, part 3, piece 3r).
 */
export function ReminderForm({ day: first, today, onSaved, refused }: { day: string; /** Today on this phone: the wheels can be turned to any day, and an earlier one is not sent. */ today: string; onSaved: () => void; refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const said = useReminderSaid();
  const [day, setDay] = useState(first);
  const [text, setText] = useState("");
  const [people, setPeople] = useState<AppReminderPerson[]>([]);
  const [choices, setChoices] = useState<AppReminderPerson[] | "loading" | null>(null);
  const [named, setNamed] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Whether this box is still on the screen: an answer that comes back after she closed it changes nothing.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // Nobody more can be added: ten are on it, or everyone she could add is.
  const full = people.length >= REMINDER.peopleMost || (Array.isArray(choices) && choices.length > 0 && choices.every((one) => people.some((person) => person.key === one.key)));
  const left = Array.isArray(choices) ? choices.filter((one) => !people.some((person) => person.key === one.key) && one.name.toLowerCase().includes(named.trim().toLowerCase())) : [];

  async function openChoices() {
    setChoices("loading");
    const answer = await ask<unknown>("/api/app/reminders/people");
    if (!here.current || refused(answer)) return;
    if (answer.ok && isReminderPeople(answer.data)) return setChoices(answer.data.people);
    setChoices(null);
    setProblem(answer.ok ? said.wentWrong : answer.message);
  }
  async function save() {
    if (busy) return;
    if (tidyReminderText(text) === "" && people.length === 0) return setProblem(said.words.needsSomething);
    if (day < today) return setProblem(said.words.notThisDay);
    setBusy(true);
    setProblem(null);
    const answer = await ask<AppReminderDone>("/api/app/reminders/add", { body: { day, text, people: people.map((person) => person.key) } });
    if (!here.current || refused(answer)) return;
    setBusy(false);
    if (answer.ok) onSaved();
    else setProblem(answer.message);
  }
  // While "Save" is on its way nothing in the box changes: what she changed then would not be what was kept.
  const add = (one: AppReminderPerson) => {
    if (busy) return;
    setPeople([...people, one]);
    setNamed("");
    setProblem(null);
  };

  return (
    <View style={styles.form}>
      <WhenField
        label={said.words.day}
        kind="day"
        value={day}
        onChange={(chosen) => {
          setDay(chosen);
          setProblem(null);
        }}
        disabled={busy}
      />
      <Field
        label={said.words.text}
        value={text}
        maxLength={REMINDER.textMost}
        editable={!busy}
        onChangeText={(typed) => {
          setText(typed);
          setProblem(null);
        }}
      />
      {people.length > 0 ? (
        <View style={styles.chips}>
          {people.map((person) => (
            // The whole chip is the button that takes the person off: a "×" alone would be too small to touch.
            <Pressable key={person.key} accessibilityRole="button" accessibilityLabel={takeOffSaid(said, person.name)} disabled={busy} onPress={() => setPeople(people.filter((one) => one.key !== person.key))} style={[styles.chip, { backgroundColor: colors.remind, borderColor: colors.remindLine }]}>
              <Text numberOfLines={1} style={[styles.chipWords, { color: colors.text }]}>
                {person.name}
              </Text>
              <Text style={[styles.chipWords, { color: colors.text }]}>×</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {choices === null && !full ? <Button label={said.words.addPerson} kind="plain" onPress={() => void openChoices()} /> : null}
      {Array.isArray(choices) && !full ? (
        choices.length === 0 ? (
          <Words soft>{said.words.nobodyToAdd}</Words>
        ) : (
          <View>
            <Field label={said.words.name} value={named} onChangeText={setNamed} autoCorrect={false} returnKeyType="done" onSubmitEditing={() => (left.length === 1 ? add(left[0]) : undefined)} />
            {left.map((one) => (
              <Pressable key={one.key} accessibilityRole="button" onPress={() => add(one)} style={styles.choice}>
                <Text numberOfLines={1} style={[styles.choiceWords, { color: colors.text }]}>
                  {one.name}
                </Text>
              </Pressable>
            ))}
          </View>
        )
      ) : null}
      {problem ? <Notice>{problem}</Notice> : null}
      <Button label={said.words.save} busy={busy} onPress={() => void save()} />
    </View>
  );
}

/**
 * A reminder, opened on her calendar: its day, her words, the names (each opens that person on "People you have
 * talked to", with her notes about them) and a small grey "Remove". Only its own host is ever sent one.
 */
export function ReminderShown({ reminder, busy, onPerson, onRemove }: { reminder: AppReminder; busy: boolean; onPerson: (key: string) => void; onRemove: () => void }) {
  const colors = useColors();
  const said = useReminderSaid();
  return (
    <View style={styles.shown}>
      <Text style={[styles.small, { color: colors.soft }]}>{dayName(reminder.day, true)}</Text>
      {reminder.text !== "" ? <Text style={[styles.words, { color: colors.text }]}>{reminder.text}</Text> : null}
      {reminder.people.length > 0 ? (
        <View style={styles.names}>
          {reminder.people.map((person) => (
            <TextLink key={person.key} label={person.name} onPress={() => onPerson(person.key)} />
          ))}
        </View>
      ) : null}
      {/* Small grey words, not a button: taking something away is never the loud thing in a box (plans/137). */}
      {busy ? null : <TextLink soft label={said.words.remove} onPress={onRemove} />}
    </View>
  );
}

/** The bell of a reminder, as beside the pencil on the People screen, at the size asked for. */
export function ReminderBell({ size, color }: { size: number; color: string }) {
  return <Ionicons name="notifications-outline" size={size} color={color} />;
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: shape.touch, maxWidth: "100%", borderWidth: 1, borderRadius: 22, paddingHorizontal: 14 },
  chipWords: { fontSize: type.small, lineHeight: 20, flexShrink: 1 },
  choice: { minHeight: shape.touch, justifyContent: "center", paddingHorizontal: 12 },
  choiceWords: { fontSize: type.body, lineHeight: 22 },
  shown: { gap: 6 },
  small: { fontSize: type.small, lineHeight: 20 },
  words: { fontSize: type.body, lineHeight: 24, fontWeight: "700" },
  names: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
});
