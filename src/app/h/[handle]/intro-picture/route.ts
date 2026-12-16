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
export async function GET(request: Request, ctx: RouteContext<"/h/[handle]/intro-picture">) {
  const { handle } = await ctx.params;
  const videoKey = await introVideoByHandle(handle);
  // The page names the video it was drawn with ("?v="). When she has saved another one since, that address has no
  // picture: the new video's picture is never handed on, and kept by a browser, under the old video's address.
  // (What is named only ever says "no": the picture fetched is always the one of her own line.)
  const named = new URL(request.url).searchParams.get("v");
  return videoKey && (named === null || named === videoKey) ? handOnVideoPicture("youtube", videoKey) : noVideoPicture();
}
