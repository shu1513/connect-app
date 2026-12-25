import { router } from "expo-router";
import { Fragment, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCheckInDue, AppReminder } from "../../../src/lib/app-door/types";
import { isBellKind } from "../../../src/lib/home/check-in";
import { doneNamedSaid, dueParts, dueSaid, namesParts } from "../../../src/lib/home/reminder-words";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { TextLink } from "@/ui/pieces";
import { ReminderBell } from "./reminder-box";
import { useReminderSaid } from "./reminder-said";
import { shape, type, useColors } from "@/ui/theme";

/**
 * A host's reminders whose day has come, as yellow rows on top of her home screen (plans/158-check-in.md, part 2;
 * plans/159-reminders-on-the-calendar.md, part 3). "Done" takes the reminder away. Nothing else is said.
 *
 * `reminders`: every such reminder, whole, from a server that knows them. The bell's kind, one person and no words:
 * "Check in with Sam", all of it one touch to Sam on "People I have talked to", with her notes open. With words
 * of her own: her words, and under them the names, each a touch to that person. With no words and several people:
 * "Check in with Sam and Priya". With nobody: her words alone.
 *
 * `rows`: what a server from before plan 159 sends in their place: one person each, the words made by the server.
 *
 * What the rows say is the area "reminders", in the language in effect (plans/171, part 3, piece 3r). "Check in
 * with …" is one sentence, cut around its names, so a language puts the names where they belong and joins them its
 * own way.
 */
export function CheckInRows({ reminders, rows, onChanged, refused }: { reminders: AppReminder[] | undefined; rows: AppCheckInDue[] | undefined; onChanged: () => void; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
  const said = useReminderSaid();
  const working = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  const shown: Row[] = reminders ? reminders.map((one) => ({ id: one.id, reminder: one })) : (rows ?? []).map((one) => ({ id: one.id, old: one }));
  if (shown.length === 0) return null;

  async function done(row: Row) {
    if (working.current) return;
    working.current = true;
    setBusy(row.id);
    const answer = row.old ? await ask<unknown>(`/api/app/contacts/${row.old.key}/check-in-remove`, { body: { id: row.id } }) : await ask<unknown>("/api/app/reminders/remove", { body: { id: row.id } });
    // Whatever came of it, the screen is read again: it shows the rows there are.
    if (!refused(answer)) onChanged();
    working.current = false;
    setBusy(null);
  }
  const person = (key: string) => () => router.push({ pathname: "/contacts", params: { person: key } });
  const bold = [styles.text, { color: colors.text }];

  return (
    <View style={styles.rows}>
      {shown.map((row) => {
        // One person and nothing else to say: the whole line is the touch.
        const one = row.old ? { key: row.old.key, words: row.old.words } : isBellKind(row.reminder) ? { key: row.reminder.people[0].key, words: dueSaid(said, [row.reminder.people[0].name]) } : null;
        // The row as one text, for "Done" to name: her own words where she wrote some, else "Check in with Sam and Priya".
        const what = row.old ? row.old.words : row.reminder!.text || { names: row.reminder!.people.map((who) => who.name) };
        return (
          <View key={row.id} style={[styles.row, { backgroundColor: colors.remind, borderColor: colors.remindLine }]}>
            {/* The bell her calendar marks a reminder with (the founder, 23 December 2026). Decoration only: a screen reader passes it by. */}
            <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <ReminderBell size={18} color={colors.text} />
            </View>
            {one ? (
              <Pressable accessibilityRole="link" style={styles.words} onPress={person(one.key)}>
                <Text style={bold}>{one.words}</Text>
              </Pressable>
            ) : (
              <View style={[styles.words, styles.several]}>
                {row.reminder!.text !== "" ? <Text style={bold}>{row.reminder!.text}</Text> : null}
                {row.reminder!.people.length > 0 ? (
                  <Text style={row.reminder!.text !== "" ? [styles.names, { color: colors.text }] : bold}>
                    {(row.reminder!.text !== "" ? namesParts(said, row.reminder!.people.length) : dueParts(said, row.reminder!.people.length)).map((part, index) =>
                      typeof part === "string" ? (
                        <Fragment key={index}>{part}</Fragment>
                      ) : (
                        <Text key={index} accessibilityRole="link" style={styles.name} onPress={person(row.reminder!.people[part].key)}>
                          {row.reminder!.people[part].name}
                        </Text>
                      ),
                    )}
                  </Text>
                ) : null}
              </View>
            )}
            {/* One at a time: while one "Done" is on its way, no row offers it. */}
            {busy !== null ? null : <TextLink soft label={said.done} name={doneNamedSaid(said, what)} onPress={() => void done(row)} />}
          </View>
        );
      })}
    </View>
  );
}

/** A row from a server that sends reminders whole, or one from a server from before it. */
type Row = { id: string; reminder: AppReminder; old?: undefined } | { id: string; old: AppCheckInDue; reminder?: undefined };

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: shape.field, paddingHorizontal: 14, minHeight: 52 },
  words: { flex: 1, minHeight: shape.touch, justifyContent: "center" },
  text: { fontSize: type.body, lineHeight: 24, fontWeight: "600" },
  several: { paddingVertical: 10 },
  names: { fontSize: type.body, lineHeight: 24 },
  name: { textDecorationLine: "underline" },
});
