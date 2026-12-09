/**
 * Reading YouTube for posts (plans/103-new-videos-as-posts.md, part 1; plans/105-posts-without-a-key.md).
 *
 * One question is asked, by a channel's own number, never by a name: "the newest videos of
 * channel UC…". That is YouTube's public list for the channel. It needs no key, costs nothing and
 * has no daily allowance. It holds the channel's newest public videos, fifteen at most, each with
 * its number, its title and its day. Connect asks YouTube nothing else about a video.
 *
 * Everything that can go wrong comes out as a plain result, as in the bio check. Nothing from an
 * answer is written to the log.
 */
import { askNetwork } from "@/lib/profiles/bio-check";
import { type Listed, YOUTUBE_CHANNEL, YOUTUBE_VIDEO } from "./rules";

export type Trouble =
  /** The network says we asked too often. */
  | { kind: "too_often"; code?: number }
  /** Anything else: no connection, too slow, or an answer we do not recognise. */
  | { kind: "unavailable"; code?: number };

export type ListAnswer =
  | { kind: "listed"; videos: Listed[] }
  /** YouTube knows no channel of that number (any more). */
  | { kind: "no_account" }
  | Trouble;

/** A letter written by its number ("&#39;", "&#x27;"). A number that is no letter is left out. */
const byNumber = (digits: string, base: number): string => {
  const point = Number.parseInt(digits, base);
  return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : "";
};

const NAMED: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };

/** The letters behind "&amp;", "&#39;" and the like. Each is read once: what comes out is never read again. */
const text = (value: string): string =>
  value.replace(/&(#\d{1,7}|#[xX][0-9a-fA-F]{1,6}|lt|gt|quot|apos|amp);/g, (_, name: string) =>
    /^#[xX]/.test(name) ? byNumber(name.slice(2), 16) : name.startsWith("#") ? byNumber(name.slice(1), 10) : NAMED[name],
  );

/** The words between a tag's opening and closing, when the tag is there exactly once. */
function one(block: string, tag: string): string | null {
  const found = [...block.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g"))];
  return found.length === 1 ? text(found[0][1].trim()) : null;
}

/** A video's title. The tag may carry a note of its own (`<title type="text">`), and its words may be wrapped as plain text. */
function titleOf(block: string): string | null {
  const found = [...block.matchAll(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/g)];
  if (found.length !== 1) return null;
  const inner = found[0][1].trim();
  const wrapped = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(inner);
  if (wrapped) return wrapped[1].trim();
  return inner.includes("<") ? null : text(inner);
}

/**
 * Reads YouTube's list of a channel's newest videos. The list must say it is this channel's, and
 * each video in it must say so too: anything else is left out. The video's number, title and day
 * are taken from here.
 *
 * A video of hers whose title or day cannot be read makes the whole answer one that is not
 * understood. A list with that video left out would say "this video is gone", and its post would
 * be deleted for it.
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
    if (!itemKey || !YOUTUBE_VIDEO.test(itemKey)) continue;
    if (one(block, "yt:channelId") !== accountKey) continue;
    const title = titleOf(block);
    const publishedAt = new Date(one(block, "published") ?? "");
    if (title === null || Number.isNaN(publishedAt.getTime())) return { kind: "unavailable" };
    if (!videos.some((video) => video.itemKey === itemKey)) videos.push({ itemKey, title, publishedAt });
  }
  return { kind: "listed", videos };
}

export type YouTubeReader = {
  list: (accountKey: string) => Promise<ListAnswer>;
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
};
