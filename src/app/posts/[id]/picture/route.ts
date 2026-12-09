import { fetchPicture } from "@/lib/profiles/photo-fetch";
import { pictureAddresses } from "@/lib/posts/rules";
import { pictureOf } from "@/lib/posts/views";

/**
 * The picture of one post (plans/103-new-videos-as-posts.md, the founder's decision of 8 December
 * 2026): the network's own picture of the video, fetched by Connect's server and handed on. The
 * person's browser never talks to the network for it, and Connect keeps no copy: only this
 * program's memory holds it, for an hour at most.
 *
 * Which picture is fetched is never said by the request. The request names a post; the video's
 * number comes from Connect's own line, and the address is built from that number.
 */

const HOUR_MS = 3_600_000;
/** The most pictures held in memory at once. The oldest leaves first. */
const HELD_MOST = 300;
/** A video's picture is well under this. */
const MAX_BYTES = 600 * 1024;

const held = new Map<string, { bytes: Buffer; at: number }>();

const isJpeg = (bytes: Buffer) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

const notFound = () => new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function GET(_request: Request, ctx: RouteContext<"/posts/[id]/picture">) {
  const { id } = await ctx.params;
  const now = Date.now();
  // Whatever has been held for an hour leaves first, whichever picture is asked for: nothing stays past its hour
  // because nobody asked for it again.
  for (const [key, one] of held) if (now - one.at >= HOUR_MS) held.delete(key);
  // Asked afresh for every request: a post that was hidden by Connect, or whose network was switched off, has no picture any more.
  const video = await pictureOf(id);
  if (!video) return notFound();

  const key = `${video.network}:${video.itemKey}`;
  let picture = held.get(key);
  if (!picture) {
    for (const address of pictureAddresses(video.network, video.itemKey)) {
      const bytes = await fetchPicture(new URL(address), { withinMs: 5_000, maxBytes: MAX_BYTES });
      // Only a JPEG is handed on, and it is sent as one below.
      if (bytes && isJpeg(bytes)) {
        picture = { bytes, at: now };
        break;
      }
    }
    if (!picture) return notFound();
    held.set(key, picture);
    // A Map keeps the order things were put in: the first is the oldest.
    while (held.size > HELD_MOST) held.delete(held.keys().next().value as string);
  }

  return new Response(new Uint8Array(picture.bytes), {
    headers: {
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "content-length": String(picture.bytes.length),
      // It is a public video's public picture; a browser may keep it for what is left of its hour here.
      "cache-control": `public, max-age=${Math.max(60, Math.floor((HOUR_MS - (now - picture.at)) / 1000))}`,
    },
  });
}
