import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Pressable, Share, StyleSheet, Text, View } from "react-native";
import type { AppInsights } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isInsights, sentenceOf, sentenceWords } from "@/lib/insights-rules";
import { useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { FollowersGraph } from "@/hosting/followers-graph";
import { InsightsGraph } from "@/hosting/insights-graph";
import { PostResult } from "@/hosting/post-result";
import { Photo } from "@/ui/photo";
import { RequestsChart } from "@/hosting/requests-chart";
import { ResultLine } from "@/posts/result-line";
import { BackLink, Button, Heading, Loading, Notice, Page, Problem, Title, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";

/**
 * "Insights" (plans/161-post-results.md, parts 4 and 5): the website's page /host/insights on a phone. From the
 * top: the one graph of the last 30 days (her followers as a line, the requests of the same days as bars, a change
 * of her price), with "Share my link" right under it (the founder, 22 December 2026); the lines about visits to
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
  // The screen's name while nothing has arrived yet: the app says it itself, in the reader's language.
  const words = useWords("insights");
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
      <Title>{page?.title ?? words.title}</Title>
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
              {page.customers ? <Customers customers={page.customers} /> : null}
              {page.orders.most ? (
                <TwoWords choices={[["most", page.orders.most.label], ["newest", page.orders.newest.label]] as const} chosen={order} onChoose={setOrder} />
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

/**
 * One rounded bar that holds two words with a thin line between them: a choice of two (the founder, 23 December
 * 2026). The chosen word stands strong on the page's own colour; the other is grey on grey. As the website's
 * `TWO_WORD_BAR`. Kept small on purpose (the founder, on the first try at 44 high: "a bit too big").
 */
function TwoWords<T extends string>({ choices, chosen, onChoose }: { choices: readonly (readonly [T, string])[]; chosen: T; onChoose: (which: T) => void }) {
  const colors = useColors();
  return (
    <View style={[styles.bar, { borderColor: colors.edge }]}>
      {choices.map(([which, label], at) => (
        <Pressable
          key={which}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === which }}
          onPress={() => onChoose(which)}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.half, at > 0 ? { borderLeftWidth: 1, borderLeftColor: colors.edge } : null, chosen === which ? null : { backgroundColor: colors.line }]}
        >
          <Text style={[styles.word, chosen === which ? [styles.bold, { color: colors.text }] : { color: colors.soft }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * "People I talked with" (plans/161-post-results.md, part 7): the people she earned from or talked with in the graph's
 * days, the one she earned the most from first, or by the time talked. The first few, then "Show all 23". A name
 * opens the screen about that person, where there is one.
 */
function Customers({ customers }: { customers: NonNullable<AppInsights["customers"]> }) {
  const colors = useColors();
  /** "Most earned" each time the screen is opened afresh, as her posts start with "Most requests". */
  const [order, setOrder] = useState<"earned" | "time">("earned");
  const [all, setAll] = useState(false);
  const ordered = order === "earned" ? customers.rows : customers.byTime.map((at) => customers.rows[at]);
  const listed = all ? ordered : ordered.slice(0, customers.shown);
  return (
    <>
      <Heading>{customers.title}</Heading>
      {customers.rows.length > 1 ? (
        <TwoWords choices={[["earned", customers.orders.earned], ["time", customers.orders.time]] as const} chosen={order} onChoose={setOrder} />
      ) : null}
      {listed.map((one, at) => (
        // The place in the list is the key: a row has no number of its own here.
        <View key={`${order}:${at}`} style={styles.person}>
          <Photo photoId={one.photoId ?? null} name={one.name} small />
          <View style={styles.beside}>
          <View style={styles.name}>
            {one.key ? (
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/contacts", params: { person: one.key! } })} hitSlop={8}>
                <Text style={[styles.words, styles.other, { color: colors.text }]}>{one.name}</Text>
              </Pressable>
            ) : (
              <Text style={[styles.words, { color: colors.text }]}>{one.name}</Text>
            )}
            {one.member ? <Text style={[styles.words, { color: colors.soft }]}>{` · ${one.member}`}</Text> : null}
          </View>
          {/* Each part stays in one piece and brings its dot before it; the row is pulled left by a dot's width and cut there, so a part that begins a line shows none (as the line over the graph does). */}
          <View style={styles.cut}>
            <View style={styles.parts}>
              {/* "$312.40 earned" and "4 hours 15 minutes talked", each as one sentence in her language with its amount standing out.
                  A server from before piece 3u of plans/171 sends the amount and the word apart: written one after the other, as before. */}
              {(
                [
                  one.earned ? (sentenceOf(one.earnedSaid) ?? [{ bold: one.earned }, ` ${customers.words.earned}`]) : null,
                  one.talked ? (sentenceOf(one.talkedSaid) ?? [{ bold: one.talked }, ` ${customers.words.talked}`]) : null,
                  one.calls ? [one.calls] : null,
                ] as const
              ).map((parts, at) =>
                parts ? (
                  <View key={at} accessible accessibilityLabel={sentenceWords(parts)} style={styles.part}>
                    <Text style={[styles.dot, { color: colors.soft }]}>·</Text>
                    <Text style={[styles.words, { color: at === 2 ? colors.soft : colors.text }]}>
                      {parts.map((part, index) =>
                        typeof part === "string" ? (
                          part
                        ) : (
                          <Text key={index} style={styles.bold}>
                            {part.bold}
                          </Text>
                        ),
                      )}
                    </Text>
                  </View>
                ) : null,
              )}
            </View>
          </View>
          </View>
        </View>
      ))}
      {!all && customers.showAll ? (
        // A button, not a link: it opens the rest of the list in place and goes nowhere.
        <Pressable accessibilityRole="button" onPress={() => setAll(true)} hitSlop={8} style={styles.all}>
          <Text style={[styles.order, styles.other, { color: colors.accent }]}>{customers.showAll}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  all: { alignSelf: "flex-start", paddingVertical: 6 },
  person: { flexDirection: "row", alignItems: "center", columnGap: 12 },
  beside: { flex: 1, gap: 2 },
  cut: { overflow: "hidden" },
  parts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginLeft: -16 },
  part: { flexDirection: "row", alignItems: "center", maxWidth: "100%" },
  dot: { width: 16, textAlign: "center", fontSize: type.small, lineHeight: 20 },
  bar: { flexDirection: "row", alignSelf: "flex-start", maxWidth: "100%", borderWidth: 1, borderRadius: 999, overflow: "hidden", marginTop: 4, marginBottom: 4 },
  half: { minHeight: 32, justifyContent: "center", paddingHorizontal: 12, flexShrink: 1 },
  word: { fontSize: 13, lineHeight: 18 },
  order: { fontSize: type.small, lineHeight: 22 },
  other: { textDecorationLine: "underline" },
  post: { gap: 2 },
  words: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
});
