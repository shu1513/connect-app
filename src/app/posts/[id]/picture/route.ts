import { handOnVideoPicture, noVideoPicture } from "@/lib/posts/picture";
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

export async function GET(_request: Request, ctx: RouteContext<"/posts/[id]/picture">) {
  const { id } = await ctx.params;
  // Asked afresh for every request: a post that was hidden by Connect, or whose network was switched off, has no picture any more.
  const video = await pictureOf(id);
  return video ? handOnVideoPicture(video.network, video.itemKey) : noVideoPicture();
}
