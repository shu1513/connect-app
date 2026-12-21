import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import type { AppConnectMessages, AppConversationCount, AppMessageWay } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isConnectMessages, isConversationCount, messagesTotal, newToReport, wayOf } from "@/lib/conversation-rules";
import { localTime } from "@/lib/home-rules";
import { takeMessagesCount } from "@/lib/messages-count";
import { hostNoteOf } from "@/lib/proposal-rules";
import { HostNoteLine } from "@/requests/host-note";
import { BackLink, Card, Loading, Notice, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/** Opens the screen the app has for what a message is about. */
function open(to: AppMessageWay) {
  if (to.kind === "proposal") router.push({ pathname: "/proposals/[id]", params: { id: to.id } });
  else if (to.kind === "call") router.push({ pathname: "/calls/[id]", params: { id: to.id } });
  else if (to.kind === "kept") router.push({ pathname: "/book/[handle]", params: { handle: to.handle, kept: to.id } });
  else router.push({ pathname: "/h/[handle]", params: { handle: to.handle } });
}

/**
 * "From Creator Blvd" (plans/142-what-waits-is-on-top.md, rule D): Connect's own messages to the person, newest
 * first, behind the first entry of the place "Messages". Each has its subject, its day, its words, and a button to
 * the screen for what it is about where the app has one.
 *
 * It shows what the server says and decides nothing itself: which messages the apps may show is the server's list.
 * Once the messages stand on this screen, in front, the app says which ones it showed; they count as read, and the
 * number on "Messages" follows. The "New" marks stay for this visit.
 */
export default function ConnectMessages() {
  const colors = useColors();
  const [page, setPage] = useState<AppConnectMessages | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);
  const inFront = useRef(false);
  /** The messages already reported as shown: each once. */
  const reported = useRef(new Set<string>());
  /** Whether this screen still exists: an answer that comes after it is gone changes nothing (the next person's number least of all). */
  const there = useRef(true);
  useEffect(() => {
    there.current = true;
    return () => {
      there.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppConnectMessages>("/api/app/messages");
    if (mine !== newest.current) return;
    if (answer.ok && isConnectMessages(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable" && answer.code !== "not_valid") {
      // Not for this person as things stand (signed out, messages off for the apps): nothing of the list stays.
      setPage(null);
      setProblem(answer.message);
    } else setProblem(answer.ok ? UNREACHABLE : answer.message);
  }, []);

  useFocusEffect(
    useCallback(() => {
      inFront.current = true;
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        inFront.current = false;
        listener.remove();
        newest.current++;
      };
    }, [load]),
  );

  // "Shown": told to the server once the new messages stand on this screen, in front, in an app in front.
  useEffect(() => {
    const ids = newToReport(page, { screen: inFront.current, app: AppState.currentState === "active" }, reported.current);
    if (ids.length === 0) return;
    for (const id of ids) reported.current.add(id);
    void ask<AppConversationCount>("/api/app/messages/shown", { body: { ids } }).then((answer) => {
      if (!there.current) return;
      if (answer.ok && isConversationCount(answer.data)) takeMessagesCount(messagesTotal(answer.data));
      // Not told after all: they are reported with the next reading.
      else for (const id of ids) reported.current.delete(id);
    });
  }, [page]);

  async function pull() {
    setPulling(true);
    await load();
    setPulling(false);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/messages"));
  if (!page) return problem ? <Problem words={problem} onRetry={() => void load()} onBack={back} /> : <Loading />;
  return (
    <Page refreshing={pulling} onRefresh={() => void pull()}>
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {page.none ? <Words soft>{page.none}</Words> : null}
      {page.list.map((message) => {
        const to = wayOf(message.open);
        return (
          <Card key={message.id}>
            <View style={styles.subjectLine}>
              <Text style={[styles.subject, { color: colors.text }]}>{message.subject}</Text>
              {message.new ? <Text style={[styles.new, { backgroundColor: colors.accent, color: colors.onAccent }]}>{message.new}</Text> : null}
            </View>
            <Text style={[styles.small, { color: colors.soft }]}>{localTime(message.at)}</Text>
            <Words>{message.words}</Words>
            {/* Her own words with a "no", with proposed times or with an invitation (plans/155, part 4): under Creator Blvd's sentence, as hers. */}
            {hostNoteOf(message.note) ? <HostNoteLine note={hostNoteOf(message.note)!} /> : null}
            {to && message.open ? <TextLink label={message.open.label} onPress={() => open(to)} /> : null}
          </Card>
        );
      })}
      {page.latest ? <Words soft>{page.latest}</Words> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  subjectLine: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  subject: { fontSize: type.body, fontWeight: "700", lineHeight: 24, flexShrink: 1 },
  new: { fontSize: type.small, fontWeight: "700", lineHeight: 20, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" },
  small: { fontSize: type.small, lineHeight: 20 },
});
