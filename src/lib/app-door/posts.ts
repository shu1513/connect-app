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
import { stoppedSaid, type TextPostShown } from "@/lib/posts/text";
import { feedCards, feedFor, homeFeedCards, homeFeedFor, NETWORK_NAMES, slidesOf, type FeedCard, type HomeCard, type PostShown } from "@/lib/posts/views";
import { idNeededSaid } from "@/lib/safety/identity-said";
import type { HostIdStand } from "@/lib/safety/identity-rules";
import { switches as siteSwitches } from "@/lib/safety/switches";
import type { AccountsSaid } from "@/lib/profiles/accounts-said";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, isLanguage, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { boxEmptySaid, takenDownSaid, TEXT_POST_WORDS, type PostsSaid } from "@/lib/home/text-post-words";
import { VIDEO_WORDS, type VideoWords } from "@/lib/posts/video-words";
import { words } from "@/words/areas";
import type { AppFeed, AppFeedCard, AppFeedTextCard, AppPosts, AppTextPost, AppVideo, AppVideos, AppVideosSlide, AppWriteBox } from "./types";

/** How many of a host's videos her page shows before "Show more". */
const SHOWN_FIRST = 6;

/**
 * A video's sentences in the asker's language (the area "videos"; plans/171, piece 3e). A host's page and the home
 * feed hand them in; English where they are left out.
 */
type VideosIn = { words: VideoWords; language: string };
const ENGLISH_VIDEOS: VideosIn = { words: VIDEO_WORDS, language: "en" };
const videosIn = (language: Language): VideosIn => ({ words: words(language, "videos"), language });
/** A text post's own sentences in that language (the area "posts"; piece 3u). */
const postsIn = (language: Language): PostsSaid => ({ words: words(language, "posts"), language });
const languageOf = (said: VideosIn): Language => (isLanguage(said.language) ? said.language : ENGLISH);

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
const card = (one: FeedCard, language: Language): AppFeedCard => ({ suggested: one.suggested ? words(language, "feed").suggested : null, video: video(one.post, videosIn(language)), host: hostOf(one) });
/** `takenDownSaid`: the whole sentence on a post the founder took down, with the founder's few words in it as they were written. */
const textPost = (post: { id: string; words: string; publishedIso: string; takenDown: string | null; waiting: boolean }, language: Language): AppTextPost => ({
  id: post.id,
  words: post.words,
  publishedAt: post.publishedIso,
  takenDown: post.takenDown,
  waiting: post.waiting,
  takenDownSaid: post.takenDown === null ? null : takenDownSaid(APP_NAME, post.takenDown, postsIn(language)),
});
/** A card of either kind (plans/144-text-posts-by-hosts.md, part 4): only for a copy of the app that knows text posts. */
const anyCard = (one: HomeCard, language: Language): AppFeedCard | AppFeedTextCard => ("text" in one.post ? { text: textPost(one.post, language), host: hostOf(one) } : card(one as FeedCard, language));

/**
 * The home feed. `available`: the account ids of the followed hosts who are available now, as the home page worked
 * them out (empty while "available now" is switched off for the apps). Null when there is nothing to show.
 *
 * `texts`: this copy of the app knows text posts (`knowsTextPosts`). It is then handed the website's feed, with the
 * followed hosts' text posts among the videos; any other copy is handed the videos alone, exactly as before part 4.
 *
 * `language`: the asker's (plans/171, piece 3u). "Report" and "Show more" are a video's words (the area "videos"),
 * "Call now" is the area "call-now"'s: a sentence stands once.
 */
export async function feedForApp(personId: string, now: Date, available: ReadonlySet<string>, suggested: readonly string[], texts = false, language: Language = ENGLISH): Promise<AppFeed | null> {
  const feed = texts ? await homeFeedFor(personId, now, available, suggested) : await feedFor(personId, now, available, suggested);
  if (feed.cards.length === 0) return null;
  const [said, videos] = [words(language, "feed"), words(language, "videos")];
  return {
    title: feed.cards.every((one) => one.suggested) ? said.titleSuggested : said.title,
    note: said.cookies,
    cards: feed.cards.map((one) => anyCard(one, language)),
    rest: feed.rest,
    atATime: FEED.page,
    hosts: feed.hosts.map((host) => host.handle),
    suggestedHosts: feed.hosts.filter((host) => host.suggested).map((host) => host.handle),
    available: feed.hosts.filter((host) => available.has(host.id)).map((host) => host.handle),
    report: videos.report,
    callNow: words(language, "call-now").callNow,
    book: said.book,
    loading: said.loading,
    end: said.end,
    more: videos.more,
    ...(texts ? { videoHosts: feed.hosts.filter((host) => host.videos).map((host) => host.handle), menu: said.menu } : {}),
  };
}

/** The next cards of the feed, by the numbers the home answer gave. Each is looked up afresh for this person. Text posts only for a copy that knows them. */
export async function moreFeedForApp(personId: string, ids: readonly string[], now: Date, texts = false, language: Language = ENGLISH): Promise<Array<AppFeedCard | AppFeedTextCard>> {
  return texts ? (await homeFeedCards(personId, ids, now)).map((one) => anyCard(one, language)) : (await feedCards(personId, ids, now)).map((one) => card(one, language));
}

/**
 * The line a host writes a post in. `stand`: how she stands with the ID check and whether two of her posts were
 * taken down (her own page, where a closed line says why); null where the line is only ever shown open (Home).
 * `language`: the asker's (English when left out).
 */
export function writeBoxFor(host: { name: string; photoId: string | null }, stand: { idStand: HostIdStand; stopped: boolean } | null, see: string | null, language: Language = ENGLISH): AppWriteBox {
  const said = postsIn(language);
  return {
    name: host.name,
    photoId: host.photoId,
    ask: boxEmptySaid(host.name, said),
    post: said.words.post,
    max: TEXT_POSTS.wordsMax,
    redFrom: TEXT_POSTS.countRedFrom,
    // For a copy of the app from before piece 3u of plans/171, which writes the number and then one of these two
    // English words: "482 left", "3 over". A copy of today says the whole sentence itself, in its own language.
    left: say(TEXT_POST_WORDS.left, { count: 0 }, ENGLISH).replace(/^0 /, ""),
    over: say(TEXT_POST_WORDS.over, { count: 0 }, ENGLISH).replace(/^0 /, ""),
    closed: stand?.stopped ? stoppedSaid(language) : null,
    idNeeded: stand ? idNeededSaid(stand.idStand, "toUse", language) : null,
    see: see ? { label: said.words.seePost, handle: see } : null,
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
      ...texts.posts.map((post) => ({ id: post.id, at: post.createdAt, card: { text: textPost({ ...post, publishedIso: post.createdAt.toISOString() }, languageOf(said)) } })),
    ],
    after,
  );
  if (listed.shown.length === 0 && !texts.box) return null;
  const networks = [...new Set(listed.shown.flatMap((post) => ("video" in post.card ? [post.card.video.network] : [])))];
  // Her videos' sentences are in the asker's language (plans/171, piece 3e), and so are a text post's own (piece 3u).
  const own = said.words;
  const language = languageOf(said);
  const text = postsIn(language).words;
  return {
    title: say(own.title, { name: host.name }, said.language),
    note: networks.length > 0 ? networks.map((network) => say(own.cookies, { network }, said.language)).join(" ") : null,
    list: listed.shown.map((post) => post.card),
    more: own.more,
    next: listed.next,
    own: viewer.own,
    report: viewer.signedIn && !viewer.own ? own.report : null,
    menu: words(language, "feed").menu,
    hide: own.hide,
    showAgain: own.showAgain,
    hiddenNote: own.hiddenNote,
    waiting: text.waiting,
    // What a copy of the app from before piece 3u writes before the founder's few words, in English. A copy of
    // today shows each post's own whole sentence (`takenDownSaid`).
    takenDown: say(TEXT_POST_WORDS.takenDown, { app: APP_NAME, note: "" }, ENGLISH),
    onlyYou: text.onlyYou,
    remove: viewer.own ? { label: text.remove, title: text.removeTitle, words: text.removeWords, yes: text.remove, no: text.removeNo } : null,
    write: viewer.own && texts.box ? writeBoxFor(host, texts.box, null, language) : null,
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
