import { introVideoByHandle } from "@/lib/intro/intro";
import { handOnVideoPicture, noVideoPicture } from "@/lib/posts/picture";

/**
 * The still picture of a host's intro video (plans/136-host-intro-video.md): YouTube's own picture
 * of the video, fetched by Connect's server and handed on, as for her posts. It stands in the
 * video's place before the player is there, when the video does not start by itself, and after
 * it has ended.
 *
 * The request names a host's page and nothing else. Which video it is comes from her own line,
 * and only while that video is shown: a page that is hidden, paused or closed has no picture.
 */
export async function GET(_request: Request, ctx: RouteContext<"/h/[handle]/intro-picture">) {
  const { handle } = await ctx.params;
  const videoKey = await introVideoByHandle(handle);
  return videoKey ? handOnVideoPicture("youtube", videoKey) : noVideoPicture();
}
