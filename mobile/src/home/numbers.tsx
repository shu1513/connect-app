import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import type { AppHome, AppInsights } from "../../../src/lib/app-door/types";
import { InsightsGraph } from "@/hosting/insights-graph";
import { PostResult } from "@/hosting/post-result";
import { homeNumbersKind } from "@/lib/insights-rules";
import { Card, Heading, TextLink } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * A host's numbers on her home screen (plans/161-post-results.md, part 5, F18), as on the website: "Last 30 days"
 * with the link "Insights" beside it, the one graph, and at most three of her posts that brought requests. Under
 * everything of today, and right over the box for writing a post.
 *
 * "Share my link" stood here from part 5 until 29 December 2026: it is at the top of Home now, beside her page's
 * address, as on the website (`ShareRow`).
 *
 * The home page does not wait for it. Until the numbers' own answer is there, nothing is drawn. With a server from
 * before part 5, or when no answer could be read at all, the two links the home screen had before stand here
 * ("5 followers", "Insights"), so she is never without a way to them.
 *
 * What is shown is the server's: no graph while there is nothing to draw, no posts for a paused account. With
 * nothing at all to show, the part is not there.
 */
export function HomeNumbers({ hosting, answer, failed, stale, paused }: { /** Her home answer's part about hosting. Not there for a host whose page has not been approved and who has never hosted: she then has her numbers alone, if there are any. */ hosting: AppHome["hosting"]; answer: AppInsights | null; failed: boolean; /** The answer is an earlier one: the newest reading failed. */ stale: boolean; /** What the app knows now, whatever the answer was read under: a paused account's posts are not shown. */ paused: boolean }) {
  const colors = useColors();
  const kind = homeNumbersKind(answer, failed);
  const toInsights = () => router.push("/hosting/insights");
  if (kind !== "new" || !answer?.home) {
    if (!(kind === "old" && (hosting?.followers || hosting?.insights))) return null;
    return (
      <Card>
        {hosting?.followers ? <TextLink label={hosting.followers} onPress={() => router.push("/hosting/followers")} /> : null}
        {hosting?.insights ? <TextLink label={hosting.insights} onPress={toInsights} /> : null}
      </Card>
    );
  }
  const { graph, home } = answer;
  if (!graph && !home.link && home.posts.length === 0) return null;
  return (
    <Card>
      {graph ? (
        <>
          <View style={styles.top}>
            <View style={styles.title}>
              <Heading>{graph.title}</Heading>
            </View>
            {home.link ? <TextLink label={home.link} onPress={toInsights} /> : null}
          </View>
          <InsightsGraph graph={graph} onFollowers={() => router.push("/hosting/followers")} />
        </>
      ) : home.link ? (
        <TextLink label={home.link} onPress={toInsights} />
      ) : null}
      {/* Not after a reading that failed: what stays then is her last graph, and her posts may no longer be shown to anyone. */}
      {home.posts.length > 0 && !stale && !paused ? (
        <View style={[styles.posts, { borderTopColor: colors.line }]}>
          {home.posts.map((post, at) => (
            // The place in the list is the key: the app is sent no number of a post here.
            <PostResult key={at} post={post} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", columnGap: 16 },
  title: { flexShrink: 1 },
  posts: { gap: 14, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 14, marginTop: 4 },
});
