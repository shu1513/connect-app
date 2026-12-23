/**
 * A channel's public list of newest videos, asked when a host looks and remembered for a short while
 * (plans/166-a-customers-videos-for-his-host.md, rule 12). Only this program's memory holds it: nothing about a
 * customer's videos is written to the database.
 *
 * It is the same question, with no key, that reads a host's videos (src/lib/posts/youtube.ts). Who may be shown
 * the answer is not decided here (see shown.ts): this file only knows channels.
 */
import { YOUTUBE_CHANNEL, type Listed } from "@/lib/posts/rules";
import { youtube, type YouTubeReader } from "@/lib/posts/youtube";
import { CUSTOMER_VIDEOS } from "./rules";

const MINUTE_MS = 60_000;

/** What is remembered of one channel: its list, or that a look got none (`videos` null), and until when. */
const remembered = new Map<string, { videos: Listed[] | null; until: number }>();

/**
 * The channel's newest public videos, or null when there is no answer to show: YouTube did not answer in time, or
 * not with a list. A list is remembered for three hours; a look that got none, for a few minutes, so that a channel
 * that is gone is not asked for on every page that opens.
 */
export async function newestOf(channelKey: string, now: Date, reader: YouTubeReader = youtube): Promise<Listed[] | null> {
  if (!YOUTUBE_CHANNEL.test(channelKey)) return null;
  const at = now.getTime();
  // Whatever has run out leaves first, whichever channel is asked for: nothing stays because nobody asked again.
  for (const [key, one] of remembered) if (one.until <= at) remembered.delete(key);
  const known = remembered.get(channelKey);
  if (known) return known.videos;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), CUSTOMER_VIDEOS.withinMs);
  });
  // An answer that comes after the limit is still remembered, for the next page that asks.
  const asked = reader
    .list(channelKey)
    .then(
      (answer) => (answer.kind === "listed" ? answer.videos : answer.kind === "no_account" ? [] : null),
      () => null,
    )
    .then((videos) => {
      remembered.set(channelKey, { videos, until: Date.now() + (videos ? CUSTOMER_VIDEOS.rememberedMinutes : CUSTOMER_VIDEOS.failedWaitMinutes) * MINUTE_MS });
      // A Map keeps the order things were put in: the first is the oldest.
      while (remembered.size > CUSTOMER_VIDEOS.rememberedMost) remembered.delete(remembered.keys().next().value as string);
      return videos;
    });
  try {
    return await Promise.race([asked, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** For a check script only: forget everything, so that a look asks again. */
export function forgetLists(): void {
  remembered.clear();
}
