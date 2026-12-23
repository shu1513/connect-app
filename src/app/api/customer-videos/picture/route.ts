import { pictureAt, readAsk, readMark, readPlace } from "@/lib/customer-videos/shown";
import { handOnVideoPicture, noVideoPicture } from "@/lib/posts/picture";
import { getUser } from "@/lib/session";

/**
 * The picture of one video in a customer's row (plans/166-a-customers-videos-for-his-host.md, rule 13a). Not the
 * public address of a post's picture: every request is from a signed-in host, his yes and the rules of who is shown
 * the row are asked again, and the picture is the one of the video standing at that place of her row at this
 * moment. It is asked for by its place (0 to 2) and never by the video's number, so that no log holds a video
 * beside who asked for it; and with the mark of the row its title came from (`v`), so that a row that changed
 * meanwhile gives "not found" and not another video's picture. The answer may be kept by nothing. Anyone else is
 * told "not found".
 */
export async function GET(request: Request) {
  const user = await getUser();
  const params = new URL(request.url).searchParams;
  const ask = readAsk(params);
  const place = readPlace(params);
  const mark = readMark(params);
  if (!user || !ask || place === null || !mark) return noVideoPicture();
  const video = await pictureAt(user.id, ask, place, new Date(), { mark });
  return video ? handOnVideoPicture("youtube", video, { onlyForAsker: true }) : noVideoPicture();
}
