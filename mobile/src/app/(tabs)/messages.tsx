import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { AppConversations } from "../../../../src/lib/app-door/types";
import { rowSaid } from "../../../../src/lib/home/messages-words";
import { ask, unreachable } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { isConversations, linesOf } from "@/lib/conversation-rules";
import { shortMoment } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { takeMessagesCount } from "@/lib/messages-count";
import { useOpening } from "@/lib/opening";
import { Photo } from "@/ui/photo";
import { Card, Loading, Notice, Page, Problem, Tick, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * Messages (plans/45-phone-apps/17b-messages-between-two-people.md, decision 5): the list of a
 * person's conversations with hosts and customers. Each leads to its own screen. At the foot: the
 * person's own switch for alerts about new messages, and how to reach Connect.
 *
 * One list, as on the website (plans/202-messages-bubble-and-split-screen.md, part 2): newest first, each line
 * with the other person's photo or letters, their name, the first words of the latest message and a short time.
 * What Creator Blvd itself wrote (plans/142) is one line among them. A line with something new is bold with a
 * dot; there is no "New" label. Against a server from before, a line has no words, and Creator Blvd's stands on top.
 *
 * It shows what the server says and decides nothing itself. It is asked again when this place
 * comes in front, when the app comes back to the front, and when the person pulls it down.
 *
 * What a screen reader says for a row is the app's own sentence, in the reader's language (plans/171, part 4,
 * piece 4e: the area "messages"), around the name and the mark the server sent. While that sentence still waits in
 * English for its translation, the mark and the entry's name inside it are English too (`rowSaid`).
 */
/** From this text size on (the phone's setting; 1 is the ordinary size), the time no longer fits beside the name. */
const LARGE_TEXT = 1.3;

export default function MessagesPlace() {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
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
        // The number on this place is the number of bold lines just drawn, from this very answer: the two cannot
        // disagree after a pull, or after something was read on another phone (plans/202, rule E1).
        takeMessagesCount(linesOf(answer.data).filter((one) => one.mark !== null).length);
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
  // One list (plans/202, part 2): the conversations, and what Creator Blvd itself wrote as a line among them.
  const lines = linesOf(page);
  // With large text the short time goes under the words: beside the name it would leave the name no room.
  const timeBelow = fontScale >= LARGE_TEXT;
  return (
    <Page title={page.title} refreshing={pulling} onRefresh={() => void pull()}>
      {problem ? <Notice>{problem}</Notice> : null}
      {lines.length > 0 ? (
        <Card>
          {lines.map((one) => (
            <Pressable
              key={one.key}
              accessibilityRole="link"
              // (What a screen reader hears: the row's own sentence, then the first words and the time that are drawn.)
              accessibilityLabel={[rowSaid(said, one.conversationId === null ? { label: one.label, count: one.count } : { name: one.name }, one.mark, language), one.words, one.at ? shortMoment(one.at) : ""].filter(Boolean).join(" ")}
              onPress={() => (one.conversationId === null ? router.push("/connect-messages") : router.push({ pathname: "/conversations/[id]", params: { id: one.conversationId } }))}
              style={styles.row}
            >
              <Photo photoId={one.photoId} name={one.name} small />
              <View style={styles.rowMain}>
                <View style={styles.nameLine}>
                  <Text numberOfLines={1} style={[styles.name, { color: colors.text, fontWeight: one.mark ? "700" : "400" }]}>
                    {one.name}
                  </Text>
                  {one.at && !timeBelow ? <Text style={[styles.small, { color: one.mark ? colors.text : colors.soft }]}>{shortMoment(one.at)}</Text> : null}
                </View>
                <View style={styles.nameLine}>
                  <Text numberOfLines={1} style={[styles.words, { color: one.mark ? colors.text : colors.soft, fontWeight: one.mark ? "600" : "400" }]}>
                    {one.words}
                  </Text>
                  {one.mark ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
                </View>
                {one.at && timeBelow ? <Text style={[styles.small, { color: one.mark ? colors.text : colors.soft }]}>{shortMoment(one.at)}</Text> : null}
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {page.none ? <Words soft>{page.none}</Words> : null}
      <Tick label={page.alerts.label} checked={page.alerts.on} onChange={(on) => void setAlerts(on)} />
      <Words soft>{page.reach}</Words>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 6 },
  rowMain: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: type.body, lineHeight: 24 },
  words: { flex: 1, fontSize: type.small, lineHeight: 20 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  small: { fontSize: type.small, lineHeight: 20 },
});
