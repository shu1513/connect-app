import { photoFor, photosOf } from "@/lib/profiles/photo";
import { drawPreview } from "@/lib/profiles/preview-picture";
import { previewLines } from "@/lib/profiles/preview-words";
import { publicProfile } from "@/lib/profiles/profiles";

// Always drawn fresh, as the page is: hiding a page or removing a photo takes effect at once.
export const dynamic = "force-dynamic";

/**
 * The picture of the card a chat app makes from a host's link (plans/71-link-preview.md). It is always made as a
 * stranger would see the page and never asks who is signed in: a page that is unknown, hidden, waiting,
 * declined, suspended or of a closed account answers the same plain "Not found.", also to a member who can
 * open the hidden page. The photo comes from `photoFor` asked with no viewer, the one place that hands out a
 * photo's bytes; when it gives nothing (no photo, or a locked one) the letter is drawn. The code in the
 * address (`?v=`) is not read: it only makes the address new when the picture is.
 */
export async function GET(_request: Request, ctx: RouteContext<"/h/[handle]/preview">) {
  const { handle } = await ctx.params;
  const profile = await publicProfile(handle);
  if (!profile) return new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  const photoId = (await photosOf([profile.userId])).get(profile.userId);
  const photo = photoId ? await photoFor(null, photoId) : null;
  const picture = await drawPreview(previewLines(profile), photo?.bytes ?? null);
  return new Response(new Uint8Array(picture), {
    headers: {
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "content-length": String(picture.length),
      // A browser may keep it for five minutes, the same as the photo itself (choice K). Nothing longer.
      "cache-control": "private, max-age=300",
    },
  });
}
