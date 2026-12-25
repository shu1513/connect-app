import { router } from "expo-router";
import { Fragment, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCheckInDue, AppReminder } from "../../../src/lib/app-door/types";
import { CHECK_IN_WORDS, isBellKind, nameJoin } from "../../../src/lib/home/check-in";
import { ENGLISH } from "../../../src/lib/home/languages";
import { LIST_WORDS, listSaid } from "../../../src/lib/home/list-words";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { TextLink } from "@/ui/pieces";
import { ReminderBell } from "./reminder-box";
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
 */
export function CheckInRows({ reminders, rows, onChanged, refused }: { reminders: AppReminder[] | undefined; rows: AppCheckInDue[] | undefined; onChanged: () => void; /** True when the answer says this person may not be here any more: the home screen then takes itself off. */ refused: (answer: Answer<unknown>) => boolean }) {
  const colors = useColors();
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
        const one = row.old ? { key: row.old.key, words: row.old.words } : isBellKind(row.reminder) ? { key: row.reminder.people[0].key, words: CHECK_IN_WORDS.due(row.reminder.people[0].name) } : null;
        // plans/171, part 3: a host's screen, moved later. The names are joined by the one list helper, in English like the words before them.
        const said = one ? one.words : row.reminder!.text || `${CHECK_IN_WORDS.dueLead} ${listSaid(LIST_WORDS, row.reminder!.people.map((who) => who.name), ENGLISH)}`;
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
                    {row.reminder!.text === "" ? `${CHECK_IN_WORDS.dueLead} ` : null}
                    {row.reminder!.people.map((who, index, all) => (
                      <Fragment key={who.key}>
                        {row.reminder!.text !== "" ? (index > 0 ? ", " : "") : nameJoin(index, all.length)}
                        <Text accessibilityRole="link" style={styles.name} onPress={person(who.key)}>
                          {who.name}
                        </Text>
                      </Fragment>
                    ))}
                  </Text>
                ) : null}
              </View>
            )}
            {/* One at a time: while one "Done" is on its way, no row offers it. */}
            {busy !== null ? null : <TextLink soft label={CHECK_IN_WORDS.done} name={`${CHECK_IN_WORDS.done}: ${said}`} onPress={() => void done(row)} />}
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
