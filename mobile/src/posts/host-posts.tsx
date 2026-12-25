import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppHostingDone, AppPostDone, AppPosts } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { useWords } from "@/lib/language";
import { firstWords } from "@/lib/post-rules";
import { Button, Card, Heading, Notice, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";
import { PostTop, type PostAction } from "./post-top";
import { ResultLine } from "./result-line";
import { TextCard } from "./text-card";
import { VideoCard } from "./video-card";
import { WritePost } from "./write-post";

/**
 * "New from Anna" on a host's page (plans/144-text-posts-by-hosts.md, part 4): her videos and her short text posts
 * in one list, the newest first, each with the same top line. Her first few, then ten more at each "Show more",
 * until her first post: no page numbers, and nothing loads by itself. To her, the line to write in stands on top,
 * and the "…" on a post holds "Hide" or "Show again" (a video) or "Delete" (a text post, asked once more); to
 * anyone else signed in it holds "Report". Every sentence is the server's, and so is which posts there are.
 */
export function HostPosts({ posts, host, onChanged, onMore }: { posts: AppPosts; host: { name: string; photoId: string | null }; /** Something changed: the page is read again. */ onChanged: () => Promise<void> | void; /** "Show more": the page is read again down to ten posts further. */ onMore: (next: string) => Promise<void> | void }) {
  const colors = useColors();
  /** Said when a press got no answer that can be read. */
  const notKnown = useWords("feed").notKnown;
  const [playing, setPlaying] = useState<string | null>(null);
  // The player stops when another screen comes over this one (the report screen): a covered player would go on sounding.
  useFocusEffect(useCallback(() => () => setPlaying(null), []));
  // One change at a time. While it is under way no post offers its "•••": a second step pressed meanwhile would be
  // dropped without a word.
  const [busy, setBusy] = useState<string | null>(null);
  const sending = useRef(false);
  const [more, setMore] = useState(false);
  // What the server said about the last press, shown at the post that was pressed: the list can be long.
  const [said, setSaid] = useState<{ id: string | null; words: string } | null>(null);

  async function change(id: string, path: string, body: Record<string, unknown>, deleted: boolean) {
    if (sending.current) return;
    sending.current = true;
    setBusy(id);
    setSaid(null);
    const answer = await ask<AppHostingDone | AppPostDone>(path, { body });
    // An answer that never came, or cannot be read, is "not known": the step may have been done. A refusal is the server's own sentence.
    const words = answer.ok ? (typeof answer.data?.said === "string" ? answer.data.said : notKnown) : answer.code === "unreachable" ? notKnown : answer.message;
    await onChanged();
    // A deleted post is no longer in the list: its sentence stands on top.
    setSaid({ id: deleted ? null : id, words });
    sending.current = false;
    setBusy(null);
  }

  const actionsFor = (one: AppPosts["list"][number]): PostAction[] => {
    if ("text" in one) {
      const id = one.text.id;
      if (posts.own) {
        const sure = posts.remove;
        // A post that was taken down stays where it is, with the founder's words: it cannot be deleted away. Nor can
        // one that three reports have hidden, until our team has looked (the website offers no "Delete" there either).
        if (!sure || one.text.takenDown !== null || one.text.waiting) return [];
        // Which post it is, in the box that asks: the box covers the list.
        const which = `“${firstWords(one.text.words)}”\n\n${sure.words}`;
        return [
          {
            label: sure.label,
            danger: true,
            onPress: () =>
              askAt(sure.title, which, [
                { text: sure.no, style: "cancel" },
                { text: sure.yes, style: "destructive", onPress: () => void change(id, `/api/app/posts/text/${id}/delete`, {}, true) },
              ]),
          },
        ];
      }
      return posts.report ? [{ label: posts.report, onPress: () => router.push({ pathname: "/report", params: { textpost: id, quote: `${host.name}: ${one.text.words}` } }) }] : [];
    }
    const video = one.video;
    if (posts.own) return [{ label: video.hidden ? posts.showAgain : posts.hide, onPress: () => void change(video.id, `/api/app/posts/${video.id}/hidden`, { hidden: !video.hidden }, false) }];
    return posts.report ? [{ label: posts.report, onPress: () => router.push({ pathname: "/report", params: { video: video.id } }) }] : [];
  };

  return (
    <Card>
      <Heading>{posts.title}</Heading>
      {posts.write ? <WritePost box={posts.write} onPosted={onChanged} /> : null}
      {said && said.id === null ? <Notice>{said.words}</Notice> : null}
      {posts.note ? <Words soft>{posts.note}</Words> : null}
      {posts.list.map((one) => {
        const id = "text" in one ? one.text.id : one.video.id;
        // What only she sees: a video she hid, a post that three reports have hidden, a post that was taken down.
        const onlyShe = "text" in one ? one.text.waiting || one.text.takenDown !== null : one.video.hidden;
        return (
          <View key={id} style={[styles.one, { borderColor: colors.line }, onlyShe ? [styles.onlyShe, { backgroundColor: colors.page, borderColor: colors.edge }] : null]}>
            <PostTop name={host.name} photoId={host.photoId} iso={"text" in one ? one.text.publishedAt : one.video.publishedAt} network={"text" in one ? undefined : one.video.network} menu={posts.menu} actions={busy ? [] : actionsFor(one)} soft={onlyShe} />
            {"text" in one ? <TextCard post={one.text} soft={onlyShe} /> : <VideoCard video={one.video} playing={playing === one.video.id} onPlay={() => setPlaying(one.video.id)} plain />}
            {"text" in one && one.text.waiting ? <Words>{posts.waiting}</Words> : null}
            {"text" in one && one.text.takenDown !== null ? <Words>{`${one.text.takenDownSaid ?? `${posts.takenDown}${one.text.takenDown}`} ${posts.onlyYou}`}</Words> : null}
            {!("text" in one) && one.video.hidden ? <Words>{posts.hiddenNote}</Words> : null}
            {/* How the post did, for her alone (plans/161-post-results.md, part 4): "320 views · 32 opened your page (10%) · 3 requests". */}
            {posts.results?.[id] ? <ResultLine line={posts.results[id]} /> : null}
            {said?.id === id ? <Notice>{said.words}</Notice> : null}
          </View>
        );
      })}
      {posts.next ? (
        <Button
          label={posts.more}
          kind="plain"
          busy={more}
          onPress={() => {
            if (more || !posts.next) return;
            setMore(true);
            void Promise.resolve(onMore(posts.next)).then(
              () => setMore(false),
              () => setMore(false),
            );
          }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  one: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  onlyShe: { borderStyle: "dashed" },
});
