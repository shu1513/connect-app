import { router, useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { AppFeed, AppFeedMore } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import type { Answer } from "@/lib/api-rules";
import { useWords } from "@/lib/language";
import { type AnyCard, cardId, cardsNow, isFeedMore, nextIds, withMore } from "@/lib/post-rules";
import { Button, Card, Heading, usePageView, Words } from "@/ui/pieces";
import { type, useColors } from "@/ui/theme";
import { PostTop } from "./post-top";
import { useSeenPosts } from "./seen-posts";
import { TextCard } from "./text-card";
import { VideoCard } from "./video-card";

/** How far below what is in sight the end of the list may be when the next cards are asked for. */
const AHEAD = 800;

/**
 * "New from my hosts" on Home (plans/103-new-videos-as-posts.md, part 3): the newest videos of the hosts this
 * person follows, and their short text posts among them (plans/144-text-posts-by-hosts.md, part 4), in the order
 * the server made. The first cards come with the page; as the person nears the end,
 * the next ones are asked for by their numbers, a few at a time.
 *
 * The cards on the screen are kept while the page is read again every minute, so the list does not jump; but a
 * card stays only while the newest answer still names its host (someone blocked, or a page that closed, goes at
 * once). Pulling the page down starts the list afresh: the home page gives this piece a new key then.
 */
export function HomeFeed({ feed, refused }: { feed: AppFeed; refused: (answer: Answer<unknown>) => boolean }) {
  const view = usePageView();
  const [list, setList] = useState<{ cards: AnyCard[]; rest: string[] }>({ cards: feed.cards, rest: feed.rest });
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
  // Which posts were really on the screen is told to the server (plans/161-post-results.md, part 4): a host sees how often each of her posts was seen.
  const seen = useSeenPosts(cards.map(cardId));
  if (cards.length === 0 && list.rest.length === 0) return null;
  return (
    <Card>
      <Heading>{feed.title}</Heading>
      {/* The line about the players' cookies is said only while a video is in the list. */}
      {cards.some((card) => !("text" in card)) ? <Words soft>{feed.note}</Words> : null}
      {cards.map((card, index) => (
        <OneCard
          key={cardId(card)}
          card={card}
          first={index === 0}
          now={available.has(card.host.handle)}
          playing={playing === cardId(card)}
          onPlay={() => setPlaying(cardId(card))}
          onOpen={() => {
            // A press on her name is told to the server (plans/161, R2), every press. Her page opens whether or not the telling gets through.
            void ask(`/api/app/posts/${cardId(card)}/pressed`, { body: {} });
            router.push({ pathname: "/h/[handle]", params: { handle: card.host.handle } });
          }}
          box={seen(cardId(card))}
          onReport={() => router.push({ pathname: "/report", params: "text" in card ? { textpost: card.text.id, quote: `${card.host.name}: ${card.text.words}` } : { video: card.video.id } })}
          feed={feed}
        />
      ))}
      <View ref={end} collapsable={false} style={styles.end}>
        {asking ? <Words soft>{feed.loading}</Words> : failed && list.rest.length > 0 ? <Button label={feed.more} kind="plain" onPress={() => void more()} /> : list.rest.length === 0 && cards.length > feed.atATime ? <Words soft>{feed.end}</Words> : null}
      </View>
    </Card>
  );
}

/**
 * One card of the feed, a video or a text post alike (plans/144, part 4), as on the website: her photo, her name
 * (it leads to her page) and when; then the video or her words; after her name a green dot while she is available
 * now, and nowhere a price, a button, "Call now" or "Book a call" (the founder, 19 December 2026). A small "…" opens "Report". `now`: she is available now. `onReport`: none on a kept card, which takes no touch.
 */
function OneCard({ card, first, now, playing, onPlay, onOpen, onReport, feed, box }: { card: AnyCard; first: boolean; now: boolean; playing: boolean; onPlay: () => void; onOpen: () => void; onReport: (() => void) | null; /** Handed the card's own box, so the feed can tell whether the card is in sight. None on a kept card. */ box?: (card: ComponentRef<typeof View> | null) => void; feed: Pick<AppFeed, "report" | "menu"> }) {
  const colors = useColors();
  // What a screen reader says for the "…" when a server from before the words were sent says nothing: the app's own, in the reader's language.
  const menu = useWords("feed").menu;
  const isText = "text" in card;
  return (
    <View ref={box} collapsable={false} style={[styles.one, { borderTopColor: colors.line }, first ? styles.first : null]}>
      {!isText && card.suggested ? <Text style={[styles.small, styles.bold, { color: colors.soft }]}>{card.suggested}</Text> : null}
      <PostTop
        name={card.host.name}
        photoId={card.host.photoId}
        iso={isText ? card.text.publishedAt : card.video.publishedAt}
        network={isText ? undefined : card.video.network}
        onOpen={onOpen}
        menu={feed.menu ?? menu}
        actions={onReport ? [{ label: feed.report, onPress: onReport }] : []}
        now={now}
      />
      {isText ? <TextCard post={card.text} /> : <VideoCard video={card.video} playing={playing} onPlay={onPlay} plain />}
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
          <OneCard key={cardId(card)} card={card} first={index === 0} now={false} playing={false} onPlay={nothing} onOpen={nothing} onReport={null} feed={feed} />
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  one: { borderTopWidth: 1, paddingTop: 16, gap: 8 },
  first: { borderTopWidth: 0, paddingTop: 0 },
  small: { fontSize: type.small, lineHeight: 20 },
  bold: { fontWeight: "700" },
  end: { minHeight: 1 },
});
