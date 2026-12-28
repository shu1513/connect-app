import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { AppEarnings } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { isEarnings } from "@/lib/earnings-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { BackLink, Loading, Page, Problem, TextLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * What a host's ready money is from (plans/186-collect-on-home.md): the screen that "2 calls" in the box on her
 * home screen opens. Headed by the ready amount; each call with its time and her share, and the way to the call's
 * own screen, which says who it was with. Nothing is collected here.
 *
 * Every line is the server's, with its times written for her account's time zone. Asked afresh whenever the
 * screen comes to the front.
 */
export default function ReadyScreen() {
  const { refresh: askOpening } = useOpening();
  const myCalls = useWords("call").myCalls;
  const [page, setPage] = useState<AppEarnings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const newest = useRef(0);

  const read = useCallback(
    async (afresh = false) => {
      const mine = ++newest.current;
      if (afresh) {
        setPage(null);
        setProblem(null);
      }
      const answer = await ask<AppEarnings>("/api/app/hosting/earnings");
      if (mine !== newest.current) return;
      if (answer.ok && isEarnings(answer.data)) {
        setPage(answer.data);
        setProblem(null);
      } else {
        setPage(null);
        setProblem(answer.ok ? unreachable() : answer.message);
        if (!answer.ok && answer.code !== "unreachable") void askOpening();
      }
    },
    [askOpening],
  );
  useFocusEffect(
    useCallback(() => {
      void read(true);
    }, [read]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const box = page?.box ?? null;
  return (
    <Page
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      {page ? (
        <>
          {/* A host with no earnings box has the sentence that says so, as on "My earnings". */}
          {box?.readyFrom ? <Title>{box.readyFrom.stressed}</Title> : page.none ? <Words>{page.none}</Words> : null}
          {(box?.readyLines ?? []).map((line, index) => {
            const row = (
              <View style={styles.row}>
                <View style={styles.what}>
                  <Sentence parts={line.what} />
                </View>
                <Words>{line.share}</Words>
              </View>
            );
            return line.callId ? (
              // A call's line leads to that call's own screen.
              <Pressable key={index} accessibilityRole="link" onPress={() => router.push({ pathname: "/results", params: { call: line.callId! } })}>
                {row}
              </Pressable>
            ) : (
              <View key={index}>{row}</View>
            );
          })}
          <TextLink label={myCalls} onPress={() => router.navigate("/calls")} />
        </>
      ) : problem ? (
        <Problem words={problem} onRetry={() => void read()} />
      ) : (
        <Loading />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", columnGap: 16, minHeight: 44 },
  what: { flexShrink: 1 },
});
