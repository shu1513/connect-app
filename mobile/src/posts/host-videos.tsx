import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { AppHostingDone, AppVideos } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { useWords } from "@/lib/language";
import { Button, Card, Heading, Notice, TextLink, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";
import { VideoCard } from "./video-card";

/**
 * "New from Anna" on a host's page (plans/103-new-videos-as-posts.md, part 3): her newest videos, the first few and
 * then "Show more". To the host herself, each has "Hide" or "Show again"; to anyone else signed in, "Report".
 * Every sentence is the server's, and so is which videos there are.
 */
export function HostVideos({ videos, onChanged }: { videos: AppVideos; /** A video was hidden or shown again: the page is read again. */ onChanged: () => Promise<void> | void }) {
  const colors = useColors();
  /** Said when the press of "Hide" or "Show again" got no answer that can be read. */
  const notKnown = useWords("feed").notKnown;
  const [all, setAll] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  // The player stops when another screen comes over this one (the report screen): a covered player would go on sounding.
  useFocusEffect(useCallback(() => () => setPlaying(null), []));
  const [busy, setBusy] = useState<string | null>(null);
  // What the server said about the last press, shown at the video that was pressed: the list can be long.
  const [said, setSaid] = useState<{ id: string; words: string } | null>(null);
  const shown = all ? videos.list : videos.list.slice(0, videos.shownFirst);

  async function setHidden(id: string, hidden: boolean) {
    if (busy) return;
    setBusy(id);
    setSaid(null);
    const answer = await ask<AppHostingDone>(`/api/app/posts/${id}/hidden`, { body: { hidden } });
    // An answer that never came, or cannot be read, is "not known": the step may have been done. A refusal is the server's own sentence.
    const words = answer.ok ? (typeof answer.data?.said === "string" ? answer.data.said : notKnown) : answer.code === "unreachable" ? notKnown : answer.message;
    await onChanged();
    setSaid({ id, words });
    setBusy(null);
  }

  return (
    <Card>
      <Heading>{videos.title}</Heading>
      <Words soft>{videos.note}</Words>
      {shown.map((video, index) => (
        <View key={video.id} style={[styles.one, { borderTopColor: colors.line }, index === 0 ? styles.first : null]}>
          {video.hidden ? <Words soft>{videos.hiddenNote}</Words> : null}
          <VideoCard video={video} playing={playing === video.id} onPlay={() => setPlaying(video.id)}>
            {videos.report ? <TextLink label={videos.report} onPress={() => router.push({ pathname: "/report", params: { video: video.id } })} /> : null}
            {videos.own ? <TextLink label={video.hidden ? videos.showAgain : videos.hide} onPress={() => void setHidden(video.id, !video.hidden)} /> : null}
          </VideoCard>
          {said?.id === video.id ? <Notice>{said.words}</Notice> : null}
        </View>
      ))}
      {!all && videos.list.length > videos.shownFirst ? <Button label={videos.more} kind="plain" onPress={() => setAll(true)} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  one: { borderTopWidth: 1, paddingTop: 16, gap: 4 },
  first: { borderTopWidth: 0, paddingTop: 0 },
});
