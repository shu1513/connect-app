import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppConversations } from "../../../../src/lib/app-door/types";
import { rowSaid } from "../../../../src/lib/home/messages-words";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { connectEntryOf, isConversations } from "@/lib/conversation-rules";
import { localTime } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useOpening } from "@/lib/opening";
import { Card, Loading, Notice, Page, Problem, Tick, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * Messages (plans/45-phone-apps/17b-messages-between-two-people.md, decision 5): the list of a
 * person's conversations with hosts and customers, those with something new first. Each leads to
 * its own screen. On top: "From Creator Blvd", the way to Connect's own messages (plans/142). At
 * the foot: the person's own switch for alerts about new messages, and how to reach Connect.
 *
 * It shows what the server says and decides nothing itself. It is asked again when this place
 * comes in front, when the app comes back to the front, and when the person pulls it down.
 *
 * What a screen reader says for a row is the app's own sentence, in the reader's language (plans/171, part 4,
 * piece 4e: the area "messages"), around the name and the mark the server sent. While that sentence still waits in
 * English for its translation, the mark and the entry's name inside it are English too (`rowSaid`).
 */
export default function MessagesPlace() {
  const colors = useColors();
  const signs = useSigns();
  const language = useLanguage();
  const said = useWords("messages");
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppConversations | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  /** The switch for alerts is being saved, and a reading of the list was asked for meanwhile. */
  const savingNow = useRef(false);
  const owed = useRef(false);

  /** Takes an answer that should be the list. Only the answer to the newest question is used. */
  const settle = useCallback(
    (answer: Answer<AppConversations>, mine: number) => {
      if (mine !== newest.current) return;
      if (answer.ok && isConversations(answer.data)) {
        setPage(answer.data);
        setProblem(null);
      } else if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_valid") {
        // Not for this person as things stand (signed out, messages off for the apps): nothing of the list stays,
        // and the opening question says where they belong.
        setPage(null);
        setProblem(answer.message);
        void askOpening();
      } else {
        // Not reached: what is on the screen stays, and it is said beside it.
        setProblem(answer.ok ? unreachable() : answer.message);
      }
    },
    [askOpening],
  );

  const load = useCallback(async () => {
    // Not while the switch for alerts is being saved: a reading begun now could bring the old position and push the
    // save's own answer aside. It is made once the save is through.
    if (savingNow.current) {
      owed.current = true;
      return;
    }
    const mine = ++newest.current;
    settle(await ask<AppConversations>("/api/app/conversations"), mine);
  }, [settle]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        listener.remove();
        // Leaving this place: an answer still on its way is no longer used.
        newest.current++;
      };
    }, [load]),
  );

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  /** The person's own switch for alerts. The server's answer is the list again, with the switch as it now stands. */
  async function setAlerts(on: boolean) {
    if (savingNow.current) return;
    savingNow.current = true;
    const mine = ++newest.current;
    settle(await ask<AppConversations>("/api/app/conversations/alerts", { body: { on } }), mine);
    savingNow.current = false;
    if (owed.current) {
      owed.current = false;
      void load();
    }
  }

  if (!page) return problem ? <Problem words={problem} onRetry={() => void load()} /> : <Loading />;
  // On top (plans/142, rule D): the way to Connect's own messages, with how many are new.
  const connect = connectEntryOf(page.connect);
  return (
    <Page title={page.title} refreshing={pulling} onRefresh={() => void pull()}>
      {problem ? <Notice>{problem}</Notice> : null}
      {connect ? (
        <Card>
          <Pressable accessibilityRole="link" accessibilityLabel={rowSaid(said, { label: connect.label, count: connect.count }, connect.new || null, language)} onPress={() => router.push("/connect-messages")} style={styles.row}>
            <View style={styles.rowMain}>
              <View style={styles.nameLine}>
                <Text style={[styles.name, { color: colors.text }]}>{connect.label}</Text>
                {connect.new ? <Text style={[styles.new, { backgroundColor: colors.accent, color: colors.onAccent }]}>{connect.new}</Text> : null}
              </View>
            </View>
            <Text style={[styles.small, { color: colors.accent }]}>{signs.opens}</Text>
          </Pressable>
        </Card>
      ) : null}
      {page.none ? <Words soft>{page.none}</Words> : null}
      {page.list.length > 0 ? (
        <Card>
          {page.list.map((one) => (
            <Pressable key={one.id} accessibilityRole="link" accessibilityLabel={rowSaid(said, { name: one.name }, one.new || null, language)} onPress={() => router.push({ pathname: "/conversations/[id]", params: { id: one.id } })} style={styles.row}>
              <View style={styles.rowMain}>
                <View style={styles.nameLine}>
                  <Text style={[styles.name, { color: colors.text }]}>{one.name}</Text>
                  {one.new ? <Text style={[styles.new, { backgroundColor: colors.accent, color: colors.onAccent }]}>{one.new}</Text> : null}
                </View>
                <Text style={[styles.small, { color: colors.soft }]}>{localTime(one.at)}</Text>
              </View>
              <Text style={[styles.small, { color: colors.accent }]}>{signs.opens}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
      <Tick label={page.alerts.label} checked={page.alerts.on} onChange={(on) => void setAlerts(on)} />
      <Words soft>{page.reach}</Words>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  rowMain: { flex: 1 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 24 },
  new: { fontSize: type.small, fontWeight: "700", lineHeight: 20, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" },
  small: { fontSize: type.small, lineHeight: 20 },
});
