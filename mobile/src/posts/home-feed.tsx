import { router, useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppFeed, AppFeedCard, AppFeedMore } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { cardsNow, isFeedMore, nextIds, withMore } from "@/lib/post-rules";
import { Button, Card, Heading, TextLink, usePageView, Words } from "@/ui/pieces";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";
import { VideoCard } from "./video-card";

/** How far below what is in sight the end of the list may be when the next cards are asked for. */
const AHEAD = 800;

/**
 * "New from your hosts" on Home (plans/103-new-videos-as-posts.md, part 3): the newest videos of the hosts this
 * person follows, in the order the server made. The first cards come with the page; as the person nears the end,
 * the next ones are asked for by their numbers, a few at a time.
 *
 * The cards on the screen are kept while the page is read again every minute, so the list does not jump; but a
 * card stays only while the newest answer still names its host (someone blocked, or a page that closed, goes at
 * once). Pulling the page down starts the list afresh: the home page gives this piece a new key then.
 */
export function HomeFeed({ feed, refused }: { feed: AppFeed; refused: (answer: Answer<unknown>) => boolean }) {
  const view = usePageView();
  const [list, setList] = useState<{ cards: AppFeedCard[]; rest: string[] }>({ cards: feed.cards, rest: feed.rest });
  const [playing, setPlaying] = useState<string | null>(null);
  // The player stops when another screen comes over Home (a host's page, the report screen): a covered player would go on sounding.
  useFocusEffect(useCallback(() => () => setPlaying(null), []));
  const [asking, setAsking] = useState(false);
  /** The last asking failed: the next cards then wait for a press, and are not asked for again by themselves. */
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const here = useRef(true);
  const end = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const atATime = feed.atATime;
  const more = useCallback(async () => {
    if (busy.current || list.rest.length === 0) return;
    busy.current = true;
    setAsking(true);
    const ids = nextIds(list.rest, atATime);
    const answer = await ask<AppFeedMore>(`/api/app/feed?ids=${ids.join(",")}`);
    busy.current = false;
    if (!here.current) return;
    setAsking(false);
    if (refused(answer)) return;
    if (answer.ok && isFeedMore(answer.data)) {
      const got = answer.data.cards;
      setList((now) => withMore(now, ids, got));
      setFailed(false);
    } else setFailed(true);
  }, [list.rest, atATime, refused]);

  // When the page has come to rest with the end of the list in sight, or nearly: the next cards are asked for.
  useEffect(() => {
    if (failed || list.rest.length === 0 || view.bottom <= view.top) return;
    end.current?.measureInWindow((_x, y) => {
      if (y < view.bottom + AHEAD) void more();
    });
  }, [view.settled, view.top, view.bottom, failed, list.rest.length, more]);

  const cards = cardsNow(list.cards, feed);
  const available = new Set(feed.available);
  if (cards.length === 0 && list.rest.length === 0) return null;
  return (
    <Card>
      <Heading>{feed.title}</Heading>
      <Words soft>{feed.note}</Words>
      {cards.map((card, index) => (
        <OneCard
          key={card.video.id}
          card={card}
          first={index === 0}
          now={available.has(card.host.handle)}
          playing={playing === card.video.id}
          onPlay={() => setPlaying(card.video.id)}
          onOpen={() => router.push({ pathname: "/h/[handle]", params: { handle: card.host.handle } })}
          onReport={() => router.push({ pathname: "/report", params: { video: card.video.id } })}
          feed={feed}
        />
      ))}
      <View ref={end} collapsable={false} style={styles.end}>
        {asking ? <Words soft>{feed.loading}</Words> : failed && list.rest.length > 0 ? <Button label={feed.more} kind="plain" onPress={() => void more()} /> : list.rest.length === 0 && cards.length > feed.atATime ? <Words soft>{feed.end}</Words> : null}
      </View>
    </Card>
  );
}

/** One card of the feed: the host, her video, and the way to her page. `now`: she is available now. */
function OneCard({ card, first, now, playing, onPlay, onOpen, onReport, feed }: { card: AppFeedCard; first: boolean; now: boolean; playing: boolean; onPlay: () => void; onOpen: () => void; onReport: () => void; feed: Pick<AppFeed, "report" | "callNow" | "book"> }) {
  const colors = useColors();
  return (
    <View style={[styles.one, { borderTopColor: colors.line }, first ? styles.first : null]}>
      {card.suggested ? <Text style={[styles.small, styles.bold, { color: colors.soft }]}>{card.suggested}</Text> : null}
      <View style={styles.host}>
        <Photo photoId={card.host.photoId} name={card.host.name} small />
        <View style={styles.hostWords}>
          <Pressable accessibilityRole="link" accessibilityLabel={card.host.name} onPress={onOpen} style={styles.nameLink}>
            <Text style={[styles.name, { color: colors.text, textDecorationLine: "underline", textDecorationColor: colors.accent }]}>{card.host.name}</Text>
          </Pressable>
          {now ? (
            <View style={styles.availableLine}>
              <View style={styles.dot} />
              <Text style={[styles.small, styles.bold, { color: colors.text }]}>Available now</Text>
            </View>
          ) : null}
          <Text style={[styles.small, { color: colors.soft }]}>{card.host.price}</Text>
        </View>
      </View>
      <VideoCard video={card.video} playing={playing} onPlay={onPlay}>
        <TextLink label={feed.report} onPress={onReport} />
      </VideoCard>
      <Button label={now ? feed.callNow : feed.book} kind="plain" onPress={onOpen} />
    </View>
  );
}

const nothing = () => {};

/**
 * The feed the phone kept from last time (plans/119-kept-feed-on-the-phone.md): the same cards, to look at while
 * the app asks the server for the new feed. It takes no touch and is not read out: until the new feed is in,
 * nothing on it leads anywhere, no video plays, and nobody is said to be available now.
 */
export function KeptFeedCards({ feed }: { feed: AppFeed }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Card>
        <Heading>{feed.title}</Heading>
        <Words soft>{feed.note}</Words>
        {feed.cards.map((card, index) => (
          <OneCard key={card.video.id} card={card} first={index === 0} now={false} playing={false} onPlay={nothing} onOpen={nothing} onReport={nothing} feed={feed} />
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  one: { borderTopWidth: 1, paddingTop: 16, gap: 8 },
  first: { borderTopWidth: 0, paddingTop: 0 },
  host: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  hostWords: { flex: 1, gap: 2 },
  nameLink: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  availableLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#16a34a" },
  end: { minHeight: 1 },
});
