import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, Share, StyleSheet, Text, View } from "react-native";
import type { AppInsights } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isInsights } from "@/lib/insights-rules";
import { useOpening } from "@/lib/opening";
import { FollowersGraph } from "@/hosting/followers-graph";
import { InsightsGraph } from "@/hosting/insights-graph";
import { PostResult } from "@/hosting/post-result";
import { RequestsChart } from "@/hosting/requests-chart";
import { ResultLine } from "@/posts/result-line";
import { BackLink, Button, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * "Insights" (plans/161-post-results.md, parts 4 and 5): the website's page /host/insights on a phone. From the
 * top: the one graph of the last 28 days (her followers as a line, the requests of the same days as bars, a change
 * of her price), with "Share your link" right under it (the founder, 22 December 2026); the lines about visits to
 * her page, while their switch is on; and her posts with how each did, in two orders: "Most requests" first, the
 * one she sees when she opens the screen, and "Newest". The order row is not there while no post has a request.
 *
 * A server from before part 5 sends no such graph: the screen then draws what it drew before, the followers'
 * line, the requests' bars with a dot on each day she posted, and her newest posts with one line each.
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
  /** Which order of her posts is shown: "Most requests" each time the screen is opened afresh (the founder: selected by default every time). Coming back from her followers keeps what she chose. */
  const [order, setOrder] = useState<"most" | "newest">("most");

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
          {page.graph !== undefined && page.orders ? (
            <>
              {/* With neither a line nor a bar there is no graph and no heading for one: only the sentence. */}
              {page.graph ? (
                <>
                  <Heading>{page.graph.title}</Heading>
                  <InsightsGraph graph={page.graph} onFollowers={() => router.push("/hosting/followers")} />
                  {/* The title and the line alone (part 6): the sentence stands under them, as on the website. */}
                  {page.followers.none && !page.graph.requests ? <Words>{page.followers.none}</Words> : null}
                </>
              ) : (
                <Words>{page.followers.none}</Words>
              )}
              {/* Right under her number: the button that brings her more followers, into the phone's own share sheet. */}
              {page.share ? <Button label={page.share.label} kind="plain" onPress={() => void Share.share({ message: page.share!.url }).catch(() => {})} /> : null}
              {page.visits?.length ? <Words soft>{page.visits.join("\n")}</Words> : null}
              {page.orders.most ? (
                <View style={styles.orders}>
                  {([["most", page.orders.most.label], ["newest", page.orders.newest.label]] as const).map(([which, label]) => (
                    <Pressable key={which} accessibilityRole="button" accessibilityState={{ selected: order === which }} onPress={() => setOrder(which)} hitSlop={8}>
                      <Text style={[styles.order, order === which ? [styles.bold, { color: colors.text }] : [styles.other, { color: colors.accent }]]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {page.noPosts ? <Words>{page.noPosts}</Words> : null}
              {(order === "most" && page.orders.most ? page.orders.most : page.orders.newest).posts.map((post, at) => (
                // The place in the list is the key: the app is sent no number of a post here.
                <PostResult key={`${order}:${at}`} post={post} />
              ))}
            </>
          ) : (
            <>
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
          )}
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
  orders: { flexDirection: "row", flexWrap: "wrap", columnGap: 20, rowGap: 8, marginTop: 4 },
  order: { fontSize: type.small, lineHeight: 22 },
  other: { textDecorationLine: "underline" },
  post: { gap: 2 },
  words: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
