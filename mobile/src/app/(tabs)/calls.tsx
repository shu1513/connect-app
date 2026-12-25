import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCalls } from "../../../../src/lib/app-door/types";
import { CallRow } from "@/home/call-row";
import { ask, unreachable } from "@/lib/api";
import { isCalls } from "@/lib/call-rules";
import { say } from "../../../../src/lib/home/say";
import { useLanguage, useWords } from "@/lib/language";
import { useSigns } from "@/ui/signs";
import { useOpening } from "@/lib/opening";
import { Button, Card, Heading, Loading, Notice, Page, Problem, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/** How often the coming calls are read again while the place is in front (a room opens, a call is cancelled). */
const REFRESH_SECONDS = 30;

/**
 * Calls (plans/45-phone-apps/08-the-calls-page.md, decision 6): a person's coming calls, the
 * soonest first, and below them the past ones, the newest first. Every coming call is here, also
 * one far ahead, which the home page does not load. Each leads to its own page. A past call shows
 * the stars this person gave it, or "Rate" while it can still be rated, which opens its results
 * (plans/69-home-page-in-order.md, decision 5). Never what the other person gave.
 *
 * It shows what the server says, a page at a time, and decides nothing itself. Its own few sentences are the area
 * "call" (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k).
 */
export default function CallsPlace() {
  const { refresh: askOpening } = useOpening();
  const W = useWords("call");
  const app = useWords("app");
  const [coming, setComing] = useState<AppCalls | null>(null);
  const [past, setPast] = useState<AppCalls | null>(null);
  const [pages, setPages] = useState({ coming: 1, past: 1 });
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++newest.current;
    const [first, second] = await Promise.all([ask<AppCalls>(`/api/app/calls?kind=coming&page=${pages.coming}`), ask<AppCalls>(`/api/app/calls?kind=past&page=${pages.past}`)]);
    if (mine !== newest.current) return;
    const refused = [first, second].find((answer) => !answer.ok && answer.code !== "unreachable");
    if (refused && !refused.ok) {
      // Not for this person as things stand: the sentence, and the opening question says where they belong.
      setComing(null);
      setPast(null);
      setProblem(refused.message);
      void askOpening();
      return;
    }
    const gotComing = first.ok && isCalls(first.data) && first.data.kind === "coming" ? first.data : null;
    const gotPast = second.ok && isCalls(second.data) && second.data.kind === "past" ? second.data : null;
    if (gotComing) setComing(gotComing);
    if (gotPast) setPast(gotPast);
    // What could not be read is said beside what is on the screen.
    setProblem(gotComing && gotPast ? null : !first.ok ? first.message : !second.ok ? second.message : unreachable());
  }, [pages, askOpening]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      const timer = setInterval(() => (AppState.currentState === "active" ? void load() : undefined), REFRESH_SECONDS * 1000);
      return () => {
        listener.remove();
        clearInterval(timer);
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

  if (!coming || !past) return problem ? <Problem words={problem} onRetry={() => void load()} /> : <Loading />;
  return (
    <Page title={app.placeCalls} refreshing={pulling} onRefresh={() => void pull()}>
      {problem ? <Notice>{problem}</Notice> : null}
      <Calls list={coming} earlier={W.earlierCalls} further={W.laterCalls} onPage={(page) => setPages({ ...pages, coming: page })} />
      <Calls list={past} earlier={W.newerCalls} further={W.olderCalls} onPage={(page) => setPages({ ...pages, past: page })} />
    </Page>
  );
}

/** One of the two lists, with its way to the page before and the page after. */
function Calls({ list, earlier, further, onPage }: { list: AppCalls; earlier: string; further: string; onPage: (page: number) => void }) {
  const colors = useColors();
  const signs = useSigns();
  const W = useWords("call");
  const language = useLanguage();
  return (
    <Card>
      <Heading>{list.title}</Heading>
      {list.empty ? <Words soft>{list.empty}</Words> : null}
      {list.calls.map((call, index) => (
        <View key={call.id}>
          <Pressable accessibilityRole="link" accessibilityLabel={say(W.openLabel, { name: call.name }, language)} onPress={() => router.push({ pathname: "/calls/[id]", params: { id: call.id } })} style={styles.row}>
            <View style={styles.rowMain}>
              <CallRow call={call} plain alone={index === 0} status={call.status} />
            </View>
            <Text style={[styles.small, { color: colors.accent }]}>{signs.opens}</Text>
          </Pressable>
          {/* Her own rating, under the row and outside its link: "Rate" leads to the call's results, where the stars are. */}
          {call.ownRating === "open" ? (
            <Pressable accessibilityRole="link" accessibilityLabel={say(W.rateLabel, { name: call.name }, language)} onPress={() => router.push({ pathname: "/results", params: { call: call.id } })} style={styles.rate} hitSlop={4}>
              <Text style={[styles.small, styles.rateWords, { color: colors.accent }]}>{W.rate}</Text>
            </Pressable>
          ) : call.ownRating ? (
            <Text style={[styles.small, { color: colors.soft }]}>{say(W.myRating, { stars: say(W.stars, { stars: call.ownRating }, language) }, language)}</Text>
          ) : null}
        </View>
      ))}
      {list.page > 1 ? <Button label={earlier} kind="plain" onPress={() => onPage(list.page - 1)} /> : null}
      {list.more ? <Button label={further} kind="plain" onPress={() => onPage(list.page + 1)} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowMain: { flex: 1 },
  small: { fontSize: type.small, lineHeight: 20 },
  rate: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  rateWords: { fontWeight: "700", textDecorationLine: "underline" },
});
