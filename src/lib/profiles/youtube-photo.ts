/**
 * "Use my YouTube photo" (plans/129-customers-connect-accounts.md): the public picture of a channel
 * the person has connected by signing in at Google.
 *
 * Connect kept no key from that sign-in, so the picture is asked for with Connect's own key
 * (`YOUTUBE_API_KEY`), by the channel's lasting number and never by its name. The key travels in a
 * header, never in the address. Only what anyone can see on the channel's page is read.
 *
 * Everything that can go wrong comes out as a plain result, as in bio-check.ts.
 */
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { askNetwork, type PhotoAnswer, type PhotoReader } from "./bio-check";
import { youtubeSignInOn } from "./youtube";

/** Connect's own key for YouTube's public data. Null while it is not set. (Also asked with about an intro video, intro/intro.ts.) */
export function youtubeKey(): string | null {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  return key && /^[\x21-\x7e]{10,200}$/.test(key) ? key : null;
}

/**
 * True while a photo can be taken from YouTube: "Connect your YouTube" is switched on and Connect's
 * own key is set. While either is missing, the button is out of sight.
 */
export function youtubePhotoOn(): boolean {
  return youtubeSignInOn() && youtubeKey() !== null;
}

/** Google's largest picture first: "high" is 800 pixels, "medium" 240, "default" 88. */
const SIZES = ["high", "medium", "default"] as const;

/**
 * Reads Google's answer to "the channel with this number". `status` is the HTTP number it came
 * with: Google tells a failure by it. The answer must be about the very channel that was asked for.
 */
export function readYouTubePhotoAnswer(status: number, body: string, channelId: string): PhotoAnswer {
  // Too many requests, or the allowance is used up. Google answers 403 for that, with one of four words (the same
  // four the sign-in knows, `ALLOWANCE` in youtube.ts).
  if (status === 429 || (status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded|userRateLimitExceeded/.test(body))) return { kind: "too_often", code: status };
  // Our own key or permission, never the person's channel.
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
  // A channel that is gone comes back as an answer without any channel in it.
  if (items === undefined || (Array.isArray(items) && items.length === 0)) return { kind: "no_account" };
  if (!Array.isArray(items) || items.length !== 1) return { kind: "unavailable" };
  const found = items[0] as { id?: unknown; snippet?: { thumbnails?: unknown } } | null;
  if (!found || typeof found !== "object" || found.id !== channelId) return { kind: "unavailable" };
  const pictures = found.snippet?.thumbnails;
  if (!pictures || typeof pictures !== "object") return { kind: "no_picture" };
  for (const size of SIZES) {
    const address = (pictures as Record<string, { url?: unknown } | undefined>)[size]?.url;
    if (typeof address === "string" && address.length > 0 && address.length <= 2000) return { kind: "picture", accountId: channelId, address };
  }
  return { kind: "no_picture" };
}

/**
 * Asks Google for one channel's picture. `channelId` is the lasting number Connect keeps for the
 * channel; it is checked again here, so nothing else can ever be put into a request. One request,
 * no second try.
 */
export const readYouTubePhoto: PhotoReader = async (channelId) => {
  const key = youtubeKey();
  let answer: PhotoAnswer = { kind: "unavailable" };
  if (key && YOUTUBE_CHANNEL.test(channelId)) {
    const address = new URL("https://www.googleapis.com/youtube/v3/channels");
    address.searchParams.set("part", "snippet");
    address.searchParams.set("id", channelId);
    const got = await askNetwork(address, { "x-goog-api-key": key });
    if (got) answer = readYouTubePhotoAnswer(got.status, got.body, channelId);
  }
  if (answer.kind === "too_often" || answer.kind === "refused" || answer.kind === "unavailable") {
    console.error(`[host-photo] youtube: ${answer.kind}${answer.code === undefined ? "" : ` (${answer.code})`}`);
  }
  return answer;
};
