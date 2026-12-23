import { readAsk, rowFor, rowMark } from "@/lib/customer-videos/shown";
import { getUser } from "@/lib/session";

/**
 * A customer's newest videos, for the host he books (plans/166-a-customers-videos-for-his-host.md). A page of hers
 * asks here after it is on the screen (rule 13), with the call or the person it is about (rule 13b). Who is shown
 * anything is decided afresh on every request (src/lib/customer-videos/shown.ts); everyone else is handed an
 * empty row, which says nothing about why. A row with videos comes with its mark, which each picture is then asked
 * for with (rule 13a).
 */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401, headers: { "cache-control": "no-store" } });
  const ask = readAsk(new URL(request.url).searchParams);
  const videos = ask ? await rowFor(user.id, ask, new Date()) : [];
  return Response.json(videos.length > 0 ? { videos, mark: rowMark(videos) } : { videos }, { headers: { "cache-control": "private, no-store" } });
}
