/**
 * The sentences of the feed of posts on the home page, "New from my hosts", and of what stands on every post
 * wherever it is shown: when it was written, the "…" at its top right (plans/103-new-videos-as-posts.md,
 * plans/144-text-posts-by-hosts.md; the area "feed", plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3u). A customer reads them on Home and on a host's page; a host reads them on her own posts.
 *
 * Not here, on purpose (a sentence stands once):
 *  - "Available now", the green dot after a host's name: the area "host-card" (`availableNow`).
 *  - "Call now", on a card in a copy of the phone app from before the green dot: the area "call-now".
 *  - "Show more" and "Report": the area "videos" (src/lib/posts/video-words.ts), which a host's page says too.
 *  - "5 minutes ago", "2 hours ago": the small words (./small-words.ts).
 *  - A text post's own words ("Delete", "Post", the count beside it): the area "posts" (./text-post-words.ts).
 *
 * Sentences only. The function that picks one stands below the object.
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { say } from "./say";
import { SMALL_WORDS } from "./small-words";

export const FEED_WORDS = {
  /** The feed's heading on the home page. */
  title: "New from my hosts",
  /** The heading when every card in it is a suggested host's (the person follows nobody yet, or their hosts published nothing). */
  titleSuggested: "New from hosts I might like",
  /** The mark on the card of a host the person does not follow. Never why she is suggested. */
  suggested: "Suggested",
  /** Said once under the heading, where a video is in the list: the player is only loaded when a person presses play. */
  cookies: "Playing loads the network's own player, which sets its own cookies.",
  /** On a card in a copy of the phone app from before the green dot: the way to her calendar. */
  book: "Book a call",
  loading: "Loading more…",
  end: "That is everything new from your hosts.",

  /** When a post was written, under her name (`friendlyTime`). Between the two: whole minutes, then whole hours (the small words). From the day before yesterday on, the day itself. */
  justNow: "Just now",
  yesterday: "Yesterday",

  /** What a screen reader says for the "…" at the top right of a post. It opens "Delete" for her, "Report" for a signed-in reader. */
  menu: "More",

  /** In the phone apps: a press under a post whose answer never arrived. */
  notKnown: "We could not confirm that. Pull down to see how things stand.",
} as const;

export type FeedWords = typeof FEED_WORDS;

/** What `friendlyTime` says with: the two sentences above, the small words' "ago", and the reader's language. English when a caller hands none. */
export type FriendlySaid = { feed: Pick<FeedWords, "justNow" | "yesterday">; small: Pick<typeof SMALL_WORDS, "minutesAgo" | "hoursAgo">; language: string };
export const FRIENDLY_ENGLISH: FriendlySaid = { feed: FEED_WORDS, small: SMALL_WORDS, language: "en" };

/**
 * When a post was written, in friendly words: "Just now" in its first minute, then whole minutes, then whole hours
 * up to a day. A post older than 24 hours reads "Yesterday" when it was written on the day before today, by the
 * reader's own calendar (the two dates are read in the zone the code runs in, which in a browser and on a phone is
 * the reader's). Null from the day before yesterday on: the page then writes the day, as it writes days everywhere.
 * A post from a moment that has not come yet (two clocks that differ) reads "Just now".
 */
export function friendlyTime(then: Date, now: Date, said: FriendlySaid = FRIENDLY_ENGLISH): string | null {
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return said.feed.justNow;
  if (minutes < 60) return say(said.small.minutesAgo, { minutes }, said.language);
  if (minutes < 24 * 60) return say(said.small.hoursAgo, { hours: Math.floor(minutes / 60) }, said.language);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const sameDay = then.getFullYear() === yesterday.getFullYear() && then.getMonth() === yesterday.getMonth() && then.getDate() === yesterday.getDate();
  return sameDay ? said.feed.yesterday : null;
}
