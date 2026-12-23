/**
 * Handing on a video's own picture (plans/103-new-videos-as-posts.md, choice C5): the network's
 * picture of the video, fetched by Connect's server and handed on. The person's browser never
 * talks to the network for it, and Connect keeps no copy: only this program's memory holds it,
 * for an hour at most.
 *
 * Used for a post's picture and for the picture of a host's intro video
 * (plans/136-host-intro-video.md). Which video it is, is the caller's to decide, from Connect's
 * own lines; the address is built here from the video's number.
 */
import { fetchPicture } from "@/lib/profiles/photo-fetch";
import { pictureAddresses, type PostNetwork } from "./rules";

const HOUR_MS = 3_600_000;
/** The most pictures held in memory at once. The oldest leaves first. */
const HELD_MOST = 300;
/** A video's picture is well under this. */
const MAX_BYTES = 600 * 1024;

const held = new Map<string, { bytes: Buffer; at: number }>();

const isJpeg = (bytes: Buffer) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

export const noVideoPicture = () => new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

/**
 * A video's picture as bytes, fetched from the network or taken from this program's memory, where it is held for an
 * hour at most. Null when the network gave none. `small`: only the small picture (320 by 180), for a place that
 * shows it small and sends it inside an answer (the phone apps' row of a customer's videos: plans/166, part 2).
 */
async function videoPicture(network: PostNetwork, itemKey: string, now: number, small = false): Promise<{ bytes: Buffer; at: number } | null> {
  // Whatever has been held for an hour leaves first, whichever picture is asked for: nothing stays past its hour
  // because nobody asked for it again.
  for (const [key, one] of held) if (now - one.at >= HOUR_MS) held.delete(key);

  const key = `${network}:${itemKey}${small ? ":small" : ""}`;
  let picture = held.get(key);
  if (!picture) {
    const addresses = pictureAddresses(network, itemKey);
    for (const address of small ? addresses.slice(-1) : addresses) {
      const bytes = await fetchPicture(new URL(address), { withinMs: 5_000, maxBytes: MAX_BYTES });
      // Only a JPEG is handed on, and it is sent as one below.
      if (bytes && isJpeg(bytes)) {
        picture = { bytes, at: now };
        break;
      }
    }
    if (!picture) return null;
    held.set(key, picture);
    // A Map keeps the order things were put in: the first is the oldest.
    while (held.size > HELD_MOST) held.delete(held.keys().next().value as string);
  }
  return picture;
}

/** The small picture of a video, as bytes, or null. Whoever asks has decided that the asker may have it. */
export async function smallVideoPicture(network: PostNetwork, itemKey: string): Promise<Buffer | null> {
  return (await videoPicture(network, itemKey, Date.now(), true))?.bytes ?? null;
}

/**
 * `onlyForAsker`: the picture is handed to this one asker and may be kept by nothing, not by their browser and not by
 * anything in between (a customer's video shown to the host he books: plans/166, rule 13a). The address that asks
 * for it has decided, for this very request, that this person may have it.
 */
export async function handOnVideoPicture(network: PostNetwork, itemKey: string, options: { onlyForAsker?: boolean } = {}): Promise<Response> {
  const now = Date.now();
  const picture = await videoPicture(network, itemKey, now);
  if (!picture) return noVideoPicture();

  return new Response(new Uint8Array(picture.bytes), {
    headers: {
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "content-length": String(picture.bytes.length),
      // It is a video's own picture, which anyone with the video's link can see; a browser may keep it for what is left of its hour here.
      "cache-control": options.onlyForAsker ? "private, no-store" : `public, max-age=${Math.max(60, Math.floor((HOUR_MS - (now - picture.at)) / 1000))}`,
    },
  });
}
