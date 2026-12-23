import { pictureAllowed, readAsk } from "@/lib/customer-videos/shown";
import { handOnVideoPicture, noVideoPicture } from "@/lib/posts/picture";
import { YOUTUBE_VIDEO } from "@/lib/posts/rules";
import { getUser } from "@/lib/session";

/**
 * The picture of one video in a customer's row (plans/166-a-customers-videos-for-his-host.md, rule 13a). Not the
 * public address of a post's picture: every request is from a signed-in host, his yes and the rules of who is shown
 * the row are asked again, and the video must stand in her row at this moment. The answer may be kept by nothing.
 * Anyone else is told "not found", whether or not there is such a video.
 */
export async function GET(request: Request) {
  const user = await getUser();
  const params = new URL(request.url).searchParams;
  const ask = readAsk(params);
  const video = params.get("video") ?? "";
  if (!user || !ask || !YOUTUBE_VIDEO.test(video)) return noVideoPicture();
  if (!(await pictureAllowed(user.id, ask, video, new Date()))) return noVideoPicture();
  return handOnVideoPicture("youtube", video, { onlyForAsker: true });
}
