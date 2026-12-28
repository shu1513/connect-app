import { collectFor } from "@/lib/app-door/earnings";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppEarningsCollected } from "@/lib/app-door/types";

/**
 * "Collect earnings" from the phone app (plans/45-phone-apps/16-a-hosts-earnings.md): the
 * website's button, on the same function.
 *
 *   POST /api/app/hosting/earnings/collect   { collectionId, seen?, from? }
 *
 * For whoever is signed in, a paused account too, as on the website: pausing does not keep back
 * money already earned. The host, the payout account and who pressed are all the signed-in
 * person; the app sends only the collection's number it was given with the button, so the same
 * press sent twice is one collection.
 *
 * Accepted: the sentence for that; from the box on her home screen (`from: "home"`, plans/186), what the
 * collection did, since that screen shows no "My last collection". Refused before anything was accepted: the reason in the app's
 * words, with "nothing was sent". A fault after which nobody can say what happened: the sentence
 * for that, never "nothing was sent". The app then reads the earnings again and shows what stands.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const body = (await request.json().catch(() => null)) as unknown;
  const sent = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  const done = await collectFor(asked.person!.id, sent.collectionId, asked.language, sent.seen, sent.from === "home");
  if ("refused" in done) return refuse("not_valid", done.refused ?? undefined, undefined, asked.language);
  return answer(done satisfies AppEarningsCollected);
}
