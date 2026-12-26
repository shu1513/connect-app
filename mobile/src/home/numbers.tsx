import { router } from "expo-router";
import { Share, StyleSheet, View } from "react-native";
import type { AppHome, AppInsights } from "../../../src/lib/app-door/types";
import { InsightsGraph } from "@/hosting/insights-graph";
import { PostResult } from "@/hosting/post-result";
import { homeNumbersKind } from "@/lib/insights-rules";
import { useWords } from "@/lib/language";
import { Button, Card, Heading, TextLink } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * A host's numbers on her home screen (plans/161-post-results.md, part 5, F18), as on the website: "Last 30 days"
 * with the link "Insights" beside it, the one graph, "Share my link", and at most three of her posts that
 * brought requests. Under everything of today, and right over the box for writing a post.
 *
 * The home page does not wait for it. Until the numbers' own answer is there, "Share my link" stands alone. With
 * a server from before part 5, or when no answer could be read at all, her button and the two links the home
 * screen had before stand here ("5 followers", "Insights"), so she is never without a way to them.
 *
 * What is shown is the server's: no graph while there is nothing to draw, no button while her page is not open to
 * everyone, no posts for a paused account. With nothing at all to show, the part is not there.
 */
export function HomeNumbers({ hosting, answer, failed, stale, paused }: { /** Her home answer's part about hosting. Not there for a host whose page has not been approved and who has never hosted: she then has no button, and her numbers if there are any. */ hosting: AppHome["hosting"]; answer: AppInsights | null; failed: boolean; /** The answer is an earlier one: the newest reading failed. */ stale: boolean; /** What the app knows now, whatever the answer was read under: a paused account's posts are not shown. */ paused: boolean }) {
  const colors = useColors();
  const kind = homeNumbersKind(answer, failed);
  const toInsights = () => router.push("/hosting/insights");
  // Her page's full address, into the phone's own share sheet (plans/70-open-times-calendar.md, choice R).
  const shareUrl = hosting?.shareUrl ?? null;
  const shareLabel = useWords("share-link").button;
  const share = shareUrl ? <Button label={shareLabel} kind="plain" onPress={() => void Share.share({ message: shareUrl }).catch(() => {})} /> : null;
  if (kind !== "new" || !answer?.home) {
    const links =
      kind === "old" ? (
        <>
          {hosting?.followers ? <TextLink label={hosting.followers} onPress={() => router.push("/hosting/followers")} /> : null}
          {hosting?.insights ? <TextLink label={hosting.insights} onPress={toInsights} /> : null}
        </>
      ) : null;
    if (!share && !(kind === "old" && (hosting?.followers || hosting?.insights))) return null;
    return (
      <Card>
        {share}
        {links}
      </Card>
    );
  }
  const { graph, home } = answer;
  if (!graph && !home.link && !share && home.posts.length === 0) return null;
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
      {share}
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
