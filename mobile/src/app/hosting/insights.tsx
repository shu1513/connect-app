import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Share, StyleSheet, Text, View } from "react-native";
import type { AppInsights } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isInsights } from "@/lib/insights-rules";
import { useOpening } from "@/lib/opening";
import { FollowersGraph } from "@/hosting/followers-graph";
import { RequestsChart } from "@/hosting/requests-chart";
import { ResultLine } from "@/posts/result-line";
import { BackLink, Button, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * "Insights" (plans/161-post-results.md, part 4): the website's page /host/insights on a phone. From the top: how
 * many people followed this host on each of the last 28 days, with "Share your link" right under it (the founder,
 * 22 December 2026); the lines about visits to her page, while their switch is on; the requests sent to her on the
 * same 28 days, with a dot on each day she posted; and her newest posts with how each did.
 *
 * Every number and every sentence is the server's, and whose numbers they are is decided by the sign-in. Nothing
 * here can be changed. It is asked for again whenever the screen comes to the front and when the person comes back
 * to the app.
 */
export default function HostInsightsScreen() {
  const colors = useColors();
  const { refresh: askOpening } = useOpening();
  const [page, setPage] = useState<AppInsights | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** Only the newest reading counts. */
  const newest = useRef(0);

  const read = useCallback(async () => {
    const mine = ++newest.current;
    const answer = await ask<AppInsights>("/api/app/hosting/insights");
    if (mine !== newest.current) return;
    if (answer.ok && isInsights(answer.data)) {
      setPage(answer.data);
      setProblem(null);
    } else if (!answer.ok && answer.code !== "unreachable") {
      // The server no longer takes this person for who they were: none of her numbers stay on the screen.
      setPage(null);
      setProblem(answer.message);
      void askOpening();
    } else {
      // Connect could not be reached. What is on the screen is the last answer that came, with a line saying so.
      setProblem(UNREACHABLE);
    }
  }, [askOpening]);

  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Page
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        void read().finally(() => setPulling(false));
      }}
    >
      <BackLink onBack={back} />
      <Title>{page?.title ?? "Insights"}</Title>
      {page ? (
        <>
          {problem ? <Notice>{problem}</Notice> : null}
          <Heading>{page.followers.title}</Heading>
          {page.followers.days && page.followers.line && page.followers.said ? <FollowersGraph days={page.followers.days} line={page.followers.line} said={page.followers.said} /> : <Words>{page.followers.none}</Words>}
          {/* Right under her number: the button that brings her more followers, into the phone's own share sheet. */}
          {page.share ? <Button label={page.share.label} kind="plain" onPress={() => void Share.share({ message: page.share!.url }).catch(() => {})} /> : null}
          {page.visits?.length ? <Words soft>{page.visits.join("\n")}</Words> : null}
          <Heading>{page.requests.title}</Heading>
          <RequestsChart requests={page.requests} />
          {page.noPosts ? <Words>{page.noPosts}</Words> : null}
          {page.posts.map((post, at) => (
            // The place in the list is the key: the app is sent no number of a post here.
            <View key={at} style={styles.post}>
              <Text style={[styles.words, { color: colors.text }]}>
                <Text style={styles.bold}>{post.words}</Text>
                <Text style={{ color: colors.soft }}>{` · ${post.day}`}</Text>
              </Text>
              {post.line ? <ResultLine line={post.line} /> : null}
            </View>
          ))}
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
  post: { gap: 2 },
  words: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
