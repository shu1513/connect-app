/**
 * Reading YouTube for posts (plans/103-new-videos-as-posts.md, part 1).
 *
 * Two questions are asked, both by a channel's or a video's own number, never by a name:
 * 1. "The newest videos of channel UC…": YouTube's public list for the channel. It needs no key
 *    and costs nothing. It only says which videos there are.
 * 2. "Tell me about these videos": the YouTube Data API, with Connect's own key in a header. Up
 *    to 50 videos in one request. Only this answer decides whether a video becomes a post.
 *
 * Everything that can go wrong comes out as a plain result, as in the bio check. Nothing from an
 * answer is written to the log.
 */
import { askNetwork, bioSettings, googleFailure } from "@/lib/profiles/bio-check";
import { type Listed, type VideoFacts, YOUTUBE_CHANNEL, YOUTUBE_VIDEO } from "./rules";

export type Trouble =
  /** The network says we asked too often. */
  | { kind: "too_often"; code?: number }
  /** The network did not accept our own key. Never about the host's channel. */
  | { kind: "refused"; code?: number }
  /** Anything else: no connection, too slow, an answer we do not recognise, or no key set. */
  | { kind: "unavailable"; code?: number };

export type ListAnswer =
  | { kind: "listed"; videos: Listed[] }
  /** YouTube knows no channel of that number (any more). */
  | { kind: "no_account" }
  | Trouble;

/** `videos` holds only what YouTube answered about. A video that was asked for and is not in it is private, deleted or never existed. */
export type FactsAnswer = { kind: "facts"; videos: VideoFacts[] } | Trouble;

const text = (value: string): string =>
  value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** The words between a tag's opening and closing, when the tag is there exactly once. */
function one(block: string, tag: string): string | null {
  const found = [...block.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g"))];
  return found.length === 1 ? text(found[0][1].trim()) : null;
}

/**
 * Reads YouTube's list of a channel's newest videos. The list must say it is this channel's, and
 * each video in it must say so too: anything else is left out. Only the video's number and day
 * are taken from here. (A title in this list is never used; the second question gives it.)
 */
export function readListAnswer(status: number, body: string, accountKey: string): ListAnswer {
  if (!YOUTUBE_CHANNEL.test(accountKey)) return { kind: "unavailable" };
  if (status === 404) return { kind: "no_account" };
  if (status === 429) return { kind: "too_often", code: status };
  if (status !== 200) return { kind: "unavailable", code: status };
  const start = body.indexOf("<feed");
  if (start < 0 || !body.includes("</feed>")) return { kind: "unavailable" };
  const [head, ...entries] = body.slice(start).split("<entry>");
  // The list names its channel without the leading "UC" (seen for real on 8 December 2026); with it is accepted too.
  const named = one(head, "yt:channelId");
  if (named !== accountKey.slice(2) && named !== accountKey) return { kind: "unavailable" };
  const videos: Listed[] = [];
  for (const entry of entries) {
    const block = entry.split("</entry>")[0];
    const itemKey = one(block, "yt:videoId");
    const published = one(block, "published");
    if (!itemKey || !YOUTUBE_VIDEO.test(itemKey) || !published) continue;
    if (one(block, "yt:channelId") !== accountKey) continue;
    const publishedAt = new Date(published);
    if (Number.isNaN(publishedAt.getTime())) continue;
    if (!videos.some((video) => video.itemKey === itemKey)) videos.push({ itemKey, publishedAt });
  }
  return { kind: "listed", videos };
}

function parsed(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Reads Google's answer to "tell me about these videos". Only videos that were asked about are
 * taken, each once. A video whose answer lacks anything the rules need is left out, which keeps
 * it from being shown.
 */
export function readFactsAnswer(body: string, asked: readonly string[]): FactsAnswer {
  const answer = parsed(body);
  if (!answer) return { kind: "unavailable" };
  const failure = googleFailure(answer);
  if (failure) return failure;
  if (answer.kind !== "youtube#videoListResponse") return { kind: "unavailable" };
  // Videos that are all private or deleted are a good answer with nothing in it.
  if (answer.items === undefined) return { kind: "facts", videos: [] };
  if (!Array.isArray(answer.items)) return { kind: "unavailable" };
  const videos: VideoFacts[] = [];
  for (const item of answer.items as unknown[]) {
    if (!item || typeof item !== "object") continue;
    const { id, snippet, status, contentDetails } = item as {
      id?: unknown;
      snippet?: { channelId?: unknown; title?: unknown; publishedAt?: unknown; liveBroadcastContent?: unknown };
      status?: { privacyStatus?: unknown; embeddable?: unknown; madeForKids?: unknown };
      contentDetails?: { contentRating?: { ytRating?: unknown } };
    };
    if (typeof id !== "string" || !asked.includes(id) || videos.some((video) => video.itemKey === id)) continue;
    if (!snippet || typeof snippet !== "object" || !status || typeof status !== "object") continue;
    if (typeof snippet.channelId !== "string" || typeof snippet.title !== "string" || typeof snippet.publishedAt !== "string") continue;
    if (typeof status.privacyStatus !== "string" || typeof status.embeddable !== "boolean") continue;
    const publishedAt = new Date(snippet.publishedAt);
    if (Number.isNaN(publishedAt.getTime())) continue;
    videos.push({
      itemKey: id,
      accountKey: snippet.channelId,
      title: snippet.title,
      publishedAt,
      privacy: status.privacyStatus,
      embeddable: status.embeddable,
      // Not said: counted as made for children, the careful side.
      madeForKids: status.madeForKids !== false,
      adultsOnly: contentDetails?.contentRating?.ytRating === "ytAgeRestricted",
      broadcast: typeof snippet.liveBroadcastContent === "string" ? snippet.liveBroadcastContent : "none",
    });
  }
  return { kind: "facts", videos };
}

/** The most videos one request may ask about (Google's own limit). */
export const FACTS_PER_REQUEST = 50;

export type YouTubeReader = {
  list: (accountKey: string) => Promise<ListAnswer>;
  facts: (itemKeys: readonly string[]) => Promise<FactsAnswer>;
};

function note(what: string, answer: { kind: string; code?: number }): void {
  // Only the question, the result and the network's own number are written down. Never an answer.
  console.error(`[posts] youtube ${what}: ${answer.kind}${answer.code === undefined ? "" : ` (${answer.code})`}`);
}

/** The real YouTube. One request per question, no second try. */
export const youtube: YouTubeReader = {
  async list(accountKey) {
    let answer: ListAnswer = { kind: "unavailable" };
    if (YOUTUBE_CHANNEL.test(accountKey)) {
      const address = new URL("https://www.youtube.com/feeds/videos.xml");
      address.searchParams.set("channel_id", accountKey);
      const got = await askNetwork(address, {});
      if (got) answer = readListAnswer(got.status, got.body, accountKey);
    }
    if (answer.kind !== "listed" && answer.kind !== "no_account") note("list", answer);
    return answer;
  },
  async facts(itemKeys) {
    const key = bioSettings().youtube?.key;
    const asked = [...new Set(itemKeys)].filter((itemKey) => YOUTUBE_VIDEO.test(itemKey)).slice(0, FACTS_PER_REQUEST);
    if (asked.length === 0) return { kind: "facts", videos: [] };
    let answer: FactsAnswer = { kind: "unavailable" };
    if (key) {
      const address = new URL("https://www.googleapis.com/youtube/v3/videos");
      address.searchParams.set("part", "snippet,status,contentDetails");
      // Only what the rules need. A video's whole description and tags would make fifty videos longer than any answer that is read.
      address.searchParams.set("fields", "kind,items(id,snippet(channelId,title,publishedAt,liveBroadcastContent),status(privacyStatus,embeddable,madeForKids),contentDetails(contentRating(ytRating)))");
      // (No "maxResults": Google's own page says it is not for a question by video numbers. Every video asked for is answered, up to fifty.)
      address.searchParams.set("id", asked.join(","));
      const got = await askNetwork(address, { "x-goog-api-key": key });
      if (got) answer = readFactsAnswer(got.body, asked);
    }
    if (answer.kind !== "facts") note("facts", answer);
    return answer;
  },
};
