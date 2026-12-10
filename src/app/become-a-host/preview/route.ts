import { drawBecomeCard } from "@/lib/profiles/become-picture";

/**
 * The picture of the card a chat app makes from the address of "Become a host" (plans/108-become-a-host-page.md).
 * It is the same for everyone and never asks who is signed in, so a browser or a chat app may keep it for a day.
 */
// The same picture for everyone: drawn once and kept, not drawn again for every request.
export const dynamic = "force-static";

export async function GET() {
  const picture = await drawBecomeCard();
  return new Response(new Uint8Array(picture), {
    headers: {
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "content-length": String(picture.length),
      "cache-control": "public, max-age=86400",
    },
  });
}
