/**
 * A host's new videos as posts, for the phone app (plans/103-new-videos-as-posts.md, part 3): what
 * the website's pages show, from the very same readings (src/lib/posts/views.ts), in the same words.
 *
 * Built field by field. A host's account id never travels: a host is named by her page's handle.
 */
import "server-only";
import { failingSources } from "@/lib/posts/jobs";
import { FEED, isPostNetwork, pagePosts, type After } from "@/lib/posts/rules";
import { TEXT_POSTS } from "@/lib/posts/text-rules";
import type { TextPostShown } from "@/lib/posts/text";
import { feedCards, feedFor, homeFeedCards, homeFeedFor, NETWORK_NAMES, slidesOf, type FeedCard, type HomeCard, type PostShown } from "@/lib/posts/views";
import { POST_WORDS, TEXT_WORDS } from "@/lib/posts/words";
import { HOST_ID_WORDS, hostIdNeededWords } from "@/lib/safety/identity-words";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { switches as siteSwitches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import type { AccountsSaid } from "@/lib/profiles/accounts-said";
import { say } from "@/lib/home/say";
import { VIDEO_WORDS, type VideoWords } from "@/lib/posts/video-words";
import type { AppFeed, AppFeedCard, AppFeedTextCard, AppPosts, AppTextPost, AppVideo, AppVideos, AppVideosSlide, AppWriteBox } from "./types";

/** How many of a host's videos her page shows before "Show more". */
const SHOWN_FIRST = 6;

/**
 * A video's sentences in the asker's language (the area "videos"; plans/171, piece 3e). A host's page hands them in;
 * English where they are left out, which the home feed does until its own piece (3u) of that plan.
 */
type VideosIn = { words: VideoWords; language: string };
const ENGLISH_VIDEOS: VideosIn = { words: VIDEO_WORDS, language: "en" };

const video = (post: { id: string; networkName: string; words: string; publishedIso: string; hidden: boolean; address: string; player: string }, said: VideosIn = ENGLISH_VIDEOS): AppVideo => ({
  id: post.id,
  network: post.networkName,
  words: post.words,
  publishedAt: post.publishedIso,
  hidden: post.hidden,
  picture: `/posts/${post.id}/picture`,
  player: post.player,
  address: post.address,
  play: say(said.words.play, { words: post.words }, said.language),
});

/** The videos on a host's page, from what the page's gathering read. Null when there are none. */
export function videosFor(hostName: string, videos: PostShown[], viewer: { own: boolean; signedIn: boolean }, said: VideosIn = ENGLISH_VIDEOS): AppVideos | null {
  if (videos.length === 0) return null;
  const networks = [...new Set(videos.map((one) => one.networkName))];
  const own = said.words;
  return {
    title: say(own.title, { name: hostName }, said.language),
    // (One whole sentence for each network, and one more for her: said one after the other, as the website's page says them.)
    note: `${networks.map((network) => say(own.cookies, { network }, said.language)).join(" ")}${viewer.own ? ` ${own.ownNote}` : ""}`,
    shownFirst: SHOWN_FIRST,
    more: own.more,
    list: videos.map((one) => video({ ...one, publishedIso: one.publishedAt.toISOString() }, said)),
    own: viewer.own,
    report: viewer.signedIn && !viewer.own ? own.report : null,
    hide: own.hide,
    showAgain: own.showAgain,
    hiddenNote: own.hiddenNote,
  };
}

const hostOf = (one: HomeCard): AppFeedCard["host"] => ({ handle: one.host.handle, name: one.host.name, photoId: one.host.photoId, price: one.host.price });
const card = (one: FeedCard): AppFeedCard => ({ suggested: one.suggested ? POST_WORDS.suggested : null, video: video(one.post), host: hostOf(one) });
const textPost = (post: { id: string; words: string; publishedIso: string; takenDown: string | null; waiting: boolean }): AppTextPost => ({ id: post.id, words: post.words, publishedAt: post.publishedIso, takenDown: post.takenDown, waiting: post.waiting });
/** A card of either kind (plans/144-text-posts-by-hosts.md, part 4): only for a copy of the app that knows text posts. */
const anyCard = (one: HomeCard): AppFeedCard | AppFeedTextCard => ("text" in one.post ? { text: textPost(one.post), host: hostOf(one) } : card(one as FeedCard));

/**
 * The home feed. `available`: the account ids of the followed hosts who are available now, as the home page worked
 * them out (empty while "available now" is switched off for the apps). Null when there is nothing to show.
 *
 * `texts`: this copy of the app knows text posts (`knowsTextPosts`). It is then handed the website's feed, with the
 * followed hosts' text posts among the videos; any other copy is handed the videos alone, exactly as before part 4.
 */
export async function feedForApp(personId: string, now: Date, available: ReadonlySet<string>, suggested: readonly string[], texts = false): Promise<AppFeed | null> {
  const feed = texts ? await homeFeedFor(personId, now, available, suggested) : await feedFor(personId, now, available, suggested);
  if (feed.cards.length === 0) return null;
  return {
    title: feed.cards.every((one) => one.suggested) ? POST_WORDS.feedTitleSuggested : POST_WORDS.feedTitle,
    note: POST_WORDS.feedCookies,
    cards: feed.cards.map(anyCard),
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
    ...(texts ? { videoHosts: feed.hosts.filter((host) => host.videos).map((host) => host.handle), menu: TEXT_WORDS.menu } : {}),
  };
}

/** The next cards of the feed, by the numbers the home answer gave. Each is looked up afresh for this person. Text posts only for a copy that knows them. */
export async function moreFeedForApp(personId: string, ids: readonly string[], now: Date, texts = false): Promise<Array<AppFeedCard | AppFeedTextCard>> {
  return texts ? (await homeFeedCards(personId, ids, now)).map(anyCard) : (await feedCards(personId, ids, now)).map(card);
}

/**
 * The line a host writes a post in. `stand`: how she stands with the ID check and whether two of her posts were
 * taken down (her own page, where a closed line says why); null where the line is only ever shown open (Home).
 */
export function writeBoxFor(host: { name: string; photoId: string | null }, stand: { idStand: HostIdStand; stopped: boolean } | null, see: string | null): AppWriteBox {
  return {
    name: host.name,
    photoId: host.photoId,
    ask: TEXT_WORDS.boxEmpty(host.name.trim().split(/\s+/)[0] ?? host.name),
    post: TEXT_WORDS.post,
    max: TEXT_POSTS.wordsMax,
    redFrom: TEXT_POSTS.countRedFrom,
    // The app writes the number before the word: "482 left", "3 over".
    left: TEXT_WORDS.left(0).replace(/^0 /, ""),
    over: TEXT_WORDS.over(0).replace(/^0 /, ""),
    closed: stand?.stopped ? `${TEXT_WORDS.stopped} ${SUPPORT_EMAIL}` : null,
    idNeeded: stand ? hostIdNeededWords(stand.idStand, HOST_ID_WORDS.toUse) : null,
    see: see ? { label: TEXT_WORDS.seePost, handle: see } : null,
  };
}

/**
 * A host's posts on her page for a copy that knows text posts: her videos and text posts in one order, cut as the
 * website's page cuts them (`pagePosts`: her first six, then ten more at each "Show more", by the place the list
 * ended at). Null when there is nothing to show and nothing to write in.
 */
export function postsFor(host: { name: string; photoId: string | null }, videos: PostShown[], texts: { posts: TextPostShown[]; box: { idStand: HostIdStand; stopped: boolean } | null }, after: After | null, viewer: { own: boolean; signedIn: boolean }, said: VideosIn = ENGLISH_VIDEOS): AppPosts | null {
  const listed = pagePosts(
    [
      ...videos.map((one) => ({ id: one.id, at: one.publishedAt, card: { video: video({ ...one, publishedIso: one.publishedAt.toISOString() }, said) } })),
      ...texts.posts.map((post) => ({ id: post.id, at: post.createdAt, card: { text: textPost({ ...post, publishedIso: post.createdAt.toISOString() }) } })),
    ],
    after,
  );
  if (listed.shown.length === 0 && !texts.box) return null;
  const networks = [...new Set(listed.shown.flatMap((post) => ("video" in post.card ? [post.card.video.network] : [])))];
  // Her videos' sentences are in the asker's language (plans/171, piece 3e); a text post's own are English until their piece (3u).
  const own = said.words;
  return {
    title: say(own.title, { name: host.name }, said.language),
    note: networks.length > 0 ? networks.map((network) => say(own.cookies, { network }, said.language)).join(" ") : null,
    list: listed.shown.map((post) => post.card),
    more: own.more,
    next: listed.next,
    own: viewer.own,
    report: viewer.signedIn && !viewer.own ? own.report : null,
    menu: TEXT_WORDS.menu,
    hide: own.hide,
    showAgain: own.showAgain,
    hiddenNote: own.hiddenNote,
    waiting: TEXT_WORDS.waiting,
    takenDown: TEXT_WORDS.takenDown,
    onlyYou: TEXT_WORDS.onlyYou,
    remove: viewer.own ? { label: TEXT_WORDS.remove, title: TEXT_WORDS.removeTitle, words: TEXT_WORDS.removeWords, yes: TEXT_WORDS.removeYes, no: TEXT_WORDS.removeNo } : null,
    write: viewer.own && texts.box ? writeBoxFor(host, texts.box, null) : null,
  };
}

/**
 * The slides under a host's confirmed accounts, by network: only for a network the founder has switched on, as on
 * the website's Hosting page.
 */
/**
 * `mine`: the sentences of her videos in the asker's language (plans/171, piece 3e; src/lib/profiles/accounts-said.ts).
 */
export async function videoSlidesFor(personId: string, now: Date, mine: Pick<AccountsSaid, "slide" | "slideOn" | "failing">): Promise<Map<string, AppVideosSlide>> {
  const on = (await siteSwitches()).postsNetworks;
  const out = new Map<string, AppVideosSlide>();
  if (on.length === 0) return out;
  const [slides, failing] = await Promise.all([slidesOf(personId), failingSources(now, personId)]);
  for (const network of on) {
    if (!isPostNetwork(network)) continue;
    const name = NETWORK_NAMES[network];
    const isOn = slides.get(network)?.on ?? false;
    out.set(network, {
      label: mine.slide(name),
      on: isOn,
      // While it is off the slide itself says so (the founder, 21 December 2026: less to read).
      words: isOn ? mine.slideOn(name) : "",
      failing: failing.some((one) => one.network === network) ? mine.failing(name) : null,
    });
  }
  return out;
}
