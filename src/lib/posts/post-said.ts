/**
 * What "Insights", the feed and a post's card say, in a reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3u). The rules and the writers are plain logic
 * (src/lib/home/insights-words.ts, src/lib/home/feed-words.ts, src/lib/home/text-post-words.ts); this file reads
 * the translation files for them. A part of a page that runs in the browser holds no translations: the page that
 * draws it asks here and hands the answer on.
 *
 * For the server only.
 */
import type { HomeFeedSaid } from "@/components/home-feed";
import type { PostCardSaid, VideoSaid } from "@/components/video-posts";
import type { FriendlySaid } from "@/lib/home/feed-words";
import type { InsightsSaid } from "@/lib/home/insights-words";
import type { Language } from "@/lib/home/languages";
import type { PostsSaid } from "@/lib/home/text-post-words";
import { words } from "@/words/areas";

/** The area "insights" with the three it borrows from: a length of time, things said in a row, and "3 requests" as her calendar says it. */
export function insightsSaid(language: Language): InsightsSaid {
  return { words: words(language, "insights"), lengths: words(language, "lengths"), row: { list: words(language, "host-card").list }, asked: { askBlock: words(language, "host-calendar").askBlock }, language };
}

/** A text post's own words: the line she writes in, "Delete" and its box, what her own posts say to her. */
export function postsSaid(language: Language): PostsSaid {
  return { words: words(language, "posts"), language };
}

/** When a post was written: "Just now", "5 minutes ago", "Yesterday". */
export function friendlySaid(language: Language): FriendlySaid {
  const [feed, small] = [words(language, "feed"), words(language, "small")];
  return { feed: { justNow: feed.justNow, yesterday: feed.yesterday }, small: { minutesAgo: small.minutesAgo, hoursAgo: small.hoursAgo }, language };
}

/** What stands on every post's card beside a video's own words: the green dot, when it was written, the "…", a text post's words. */
export function postCardSaid(language: Language): PostCardSaid {
  return { available: words(language, "host-card").availableNow, friendly: friendlySaid(language), menu: words(language, "feed").menu, posts: postsSaid(language) };
}

/** Everything a post's card says, a video's or a text post's, on a host's page and in the home feed. */
export function videoSaid(language: Language): VideoSaid {
  const videos = words(language, "videos");
  return { words: { more: videos.more, report: videos.report, hide: videos.hide, showAgain: videos.showAgain, hiddenNote: videos.hiddenNote, play: videos.play }, language, card: postCardSaid(language) };
}

/** The home feed: its headings and small lines, and its cards. */
export function homeFeedSaid(language: Language): HomeFeedSaid {
  const feed = words(language, "feed");
  return { title: feed.title, titleSuggested: feed.titleSuggested, suggested: feed.suggested, cookies: feed.cookies, loading: feed.loading, end: feed.end, more: words(language, "videos").more, card: videoSaid(language) };
}
