/**
 * A host's new videos as posts, for the phone app (plans/103-new-videos-as-posts.md, part 3): what
 * the website's pages show, from the very same readings (src/lib/posts/views.ts), in the same words.
 *
 * Built field by field. A host's account id never travels: a host is named by her page's handle.
 */
import "server-only";
import { failingSources } from "@/lib/posts/jobs";
import { FEED, isPostNetwork } from "@/lib/posts/rules";
import { feedCards, feedFor, NETWORK_NAMES, slidesOf, type FeedCard, type PostShown } from "@/lib/posts/views";
import { POST_WORDS } from "@/lib/posts/words";
import { switches as siteSwitches } from "@/lib/safety/switches";
import type { AppFeed, AppFeedCard, AppVideo, AppVideos, AppVideosSlide } from "./types";

/** How many of a host's videos her page shows before "Show more". */
const SHOWN_FIRST = 6;

const video = (post: { id: string; networkName: string; words: string; publishedIso: string; hidden: boolean; address: string; player: string }): AppVideo => ({
  id: post.id,
  network: post.networkName,
  words: post.words,
  publishedAt: post.publishedIso,
  hidden: post.hidden,
  picture: `/posts/${post.id}/picture`,
  player: post.player,
  address: post.address,
  play: POST_WORDS.play(post.words),
  watch: POST_WORDS.watchOn(post.networkName),
});

/** The videos on a host's page, from what the page's gathering read. Null when there are none. */
export function videosFor(hostName: string, videos: PostShown[], viewer: { own: boolean; signedIn: boolean }): AppVideos | null {
  if (videos.length === 0) return null;
  const networks = [...new Set(videos.map((one) => one.networkName))];
  return {
    title: POST_WORDS.title(hostName),
    note: `${networks.map((name) => POST_WORDS.cookies(name)).join(" ")}${viewer.own ? ` ${POST_WORDS.ownNote}` : ""}`,
    shownFirst: SHOWN_FIRST,
    more: POST_WORDS.more,
    list: videos.map((one) => video({ ...one, publishedIso: one.publishedAt.toISOString() })),
    own: viewer.own,
    report: viewer.signedIn && !viewer.own ? POST_WORDS.report : null,
    hide: POST_WORDS.hide,
    showAgain: POST_WORDS.showAgain,
    hiddenNote: POST_WORDS.hiddenNote,
  };
}

const card = (one: FeedCard): AppFeedCard => ({ suggested: one.suggested ? POST_WORDS.suggested : null, video: video(one.post), host: { handle: one.host.handle, name: one.host.name, photoId: one.host.photoId, price: one.host.price } });

/**
 * The home feed. `available`: the account ids of the followed hosts who are available now, as the home page worked
 * them out (empty while "available now" is switched off for the apps). Null when there is nothing to show.
 */
export async function feedForApp(personId: string, now: Date, available: ReadonlySet<string>, suggested: readonly string[]): Promise<AppFeed | null> {
  const feed = await feedFor(personId, now, available, suggested);
  if (feed.cards.length === 0) return null;
  return {
    title: feed.cards.every((one) => one.suggested) ? POST_WORDS.feedTitleSuggested : POST_WORDS.feedTitle,
    note: POST_WORDS.feedCookies,
    cards: feed.cards.map(card),
    rest: feed.rest,
    atATime: FEED.page,
    hosts: feed.hosts.map((host) => host.handle),
    suggestedHosts: feed.hosts.filter((host) => host.suggested).map((host) => host.handle),
    available: feed.hosts.filter((host) => available.has(host.id)).map((host) => host.handle),
    report: POST_WORDS.report,
    callNow: POST_WORDS.feedCallNow,
    book: POST_WORDS.feedBook,
    loading: POST_WORDS.feedLoading,
    end: POST_WORDS.feedEnd,
    more: POST_WORDS.feedMore,
  };
}

/** The next cards of the feed, by the numbers the home answer gave. Each is looked up afresh for this person. */
export async function moreFeedForApp(personId: string, ids: readonly string[], now: Date): Promise<AppFeedCard[]> {
  return (await feedCards(personId, ids, now)).map(card);
}

/**
 * The slides under a host's confirmed accounts, by network: only for a network the founder has switched on, as on
 * the website's Hosting page.
 */
export async function videoSlidesFor(personId: string, now: Date): Promise<Map<string, AppVideosSlide>> {
  const on = (await siteSwitches()).postsNetworks;
  const out = new Map<string, AppVideosSlide>();
  if (on.length === 0) return out;
  const [slides, failing] = await Promise.all([slidesOf(personId), failingSources(now, personId)]);
  for (const network of on) {
    if (!isPostNetwork(network)) continue;
    const name = NETWORK_NAMES[network];
    const isOn = slides.get(network)?.on ?? false;
    out.set(network, {
      label: POST_WORDS.slide(name),
      on: isOn,
      words: isOn ? POST_WORDS.slideOn(name) : POST_WORDS.slideOff(name),
      failing: failing.some((one) => one.network === network) ? POST_WORDS.failing(name) : null,
    });
  }
  return out;
}
