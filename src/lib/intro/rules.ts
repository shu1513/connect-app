/**
 * A host's introduction video (plans/136-host-intro-video.md): the rules that need no database.
 *
 * The video is one YouTube video of her own connected channel. Connect keeps its number and
 * nothing else of it. Whether it is hers is asked of YouTube once, when she saves it, with
 * Connect's own key, and answered by the channel's lasting number, never by a name.
 */
import { playerAddress, YOUTUBE_CHANNEL, YOUTUBE_VIDEO } from "@/lib/posts/rules";

export const INTRO = {
  /** How often one host may ask YouTube about a video in an hour. Each "Save" is one question with Connect's own key. */
  savesPerHour: 10,
  /** The longest text taken for a link. A real link is under 100 letters. */
  linkMax: 300,
  /** How long the page waits for a video to start by itself before it shows the still picture with a play button. */
  startWithinMs: 6_000,
  /** How long the page waits for YouTube's own player script. */
  scriptWithinMs: 8_000,
} as const;

/** What `bio_checks` calls a question about an intro video: a refusal of Connect's own key shows on the founder's page. */
export const YOUTUBE_INTRO = "youtube_intro";

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

/**
 * The video's number out of a link as YouTube hands it out: "Share" (youtu.be/…), the address bar
 * (youtube.com/watch?v=…), a Short, a live video, or an embed. Null for anything else. Only the
 * number is ever kept; nothing else of what she pasted reaches a page or a request.
 */
export function videoKeyFromLink(pasted: string): string | null {
  const text = pasted.trim();
  if (text.length === 0 || text.length > INTRO.linkMax) return null;
  let address: URL;
  try {
    address = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (address.protocol !== "https:" && address.protocol !== "http:") return null;
  const host = address.hostname.toLowerCase();
  const parts = address.pathname.split("/").filter(Boolean);
  let key: string | null = null;
  if (host === "youtu.be") key = parts.length === 1 ? parts[0] : null;
  else if (HOSTS.has(host)) {
    if (parts.length === 1 && parts[0] === "watch") key = address.searchParams.get("v");
    else if (parts.length === 2 && ["shorts", "embed", "live", "v"].includes(parts[0])) key = parts[1];
  }
  return key !== null && YOUTUBE_VIDEO.test(key) ? key : null;
}

export type VideoAnswer =
  /** YouTube says: this video belongs to that channel, may play on other sites and is not marked "made for kids". */
  | { kind: "ok" }
  /** No such video for anyone with the link: deleted, or private. */
  | { kind: "no_video" }
  /** It belongs to another channel. */
  | { kind: "other_channel" }
  /** Its owner does not let it play on other sites. */
  | { kind: "no_embedding" }
  /** Marked "made for kids". YouTube asks every site that shows its player to look this up (plan 136, rule 10). */
  | { kind: "for_kids" }
  /** Google's limits. */
  | { kind: "too_often"; code?: number }
  /** Our own key or permission, never her video. */
  | { kind: "refused"; code?: number }
  /** No answer that can be read. */
  | { kind: "unavailable"; code?: number };

/**
 * Reads Google's answer to "the video with this number" (its `snippet` and `status`). `status` is
 * the HTTP number the answer came with. The answer must be about the very video asked for, and
 * every fact used must be in it: a fact that is missing is never taken as "fine".
 */
export function readVideoAnswer(status: number, body: string, videoKey: string, channelId: string): VideoAnswer {
  // The same four words as for a channel's photo (profiles/youtube-photo.ts).
  if (status === 429 || (status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded|userRateLimitExceeded/.test(body))) return { kind: "too_often", code: status };
  if (status === 400 || status === 401 || status === 403) return { kind: "refused", code: status };
  if (status !== 200) return { kind: "unavailable", code: status };
  let answer: unknown;
  try {
    answer = JSON.parse(body);
  } catch {
    return { kind: "unavailable" };
  }
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) return { kind: "unavailable" };
  const items = (answer as { items?: unknown }).items;
  // A video that is gone, or private, comes back as an answer with no video in it.
  if (items === undefined || (Array.isArray(items) && items.length === 0)) return { kind: "no_video" };
  if (!Array.isArray(items) || items.length !== 1) return { kind: "unavailable" };
  const found = items[0] as { id?: unknown; snippet?: { channelId?: unknown }; status?: { privacyStatus?: unknown; embeddable?: unknown; madeForKids?: unknown } } | null;
  if (!found || typeof found !== "object" || found.id !== videoKey) return { kind: "unavailable" };
  const owner = found.snippet?.channelId;
  if (typeof owner !== "string" || !YOUTUBE_CHANNEL.test(owner)) return { kind: "unavailable" };
  if (owner !== channelId) return { kind: "other_channel" };
  const facts = found.status;
  if (!facts || typeof facts !== "object") return { kind: "unavailable" };
  if (facts.privacyStatus === "private") return { kind: "no_video" };
  if (facts.privacyStatus !== "public" && facts.privacyStatus !== "unlisted") return { kind: "unavailable" };
  if (typeof facts.embeddable !== "boolean" || typeof facts.madeForKids !== "boolean") return { kind: "unavailable" };
  if (facts.madeForKids) return { kind: "for_kids" };
  if (!facts.embeddable) return { kind: "no_embedding" };
  return { kind: "ok" };
}

/**
 * The address of YouTube's player for the intro video: the same player as for her posts (no
 * cookies before play, suggestions from her own channel only), able to play inside the page on
 * a phone and to tell the page when the video has ended. `muted` is the start by itself; a start
 * by a press plays with sound. `origin` is Connect's own address, which the player asks for
 * before it tells a page anything.
 */
export function introPlayerAddress(videoKey: string, options: { muted: boolean; origin: string }): string | null {
  const base = playerAddress("youtube", videoKey);
  if (!base) return null;
  const address = new URL(base);
  address.searchParams.set("playsinline", "1");
  address.searchParams.set("enablejsapi", "1");
  if (options.muted) address.searchParams.set("mute", "1");
  if (/^https?:\/\/[a-z0-9.:-]+$/i.test(options.origin)) address.searchParams.set("origin", options.origin);
  return address.toString();
}

/** The player's own numbers for "this video cannot be played": a wrong number, gone or private, or closed to other sites. */
export const PLAYER_CANNOT_PLAY = [2, 100, 101, 150] as const;

/**
 * Whether her own page offers her "Add my intro video" (the founder, 28 December 2026), which leads to the part
 * "My intro video" on her Hosting page. Only while she has no video, and only while that part has something she
 * can do right now: paste a link, or sign in with YouTube and then paste one. A link that led to "Not open yet."
 * would be a dead end, so it is not drawn. (Nor for a paused account, which can save nothing: `canAddIntroVideo`.)
 *
 * `open`: intro videos can be saved (Connect's own YouTube key is set). `channel`: her connected YouTube channel, and
 * whether Connect holds its lasting number (without it she signs in with YouTube once more). `youtubeOn`: whether
 * that sign-in is switched on.
 */
export function introToAdd(stand: { open: boolean; videoKey: string | null; channel: { hasNumber: boolean } | null; youtubeOn: boolean }): boolean {
  if (!stand.open || stand.videoKey) return false;
  return stand.channel?.hasNumber ? true : stand.youtubeOn;
}
