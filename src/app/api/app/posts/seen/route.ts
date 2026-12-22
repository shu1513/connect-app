import { answer, appRequest } from "@/lib/app-door/gate";
import { countViews } from "@/lib/posts/result-counting";

/**
 * Posts that were on the person's screen in the app's home feed (plans/161-post-results.md, R1 and part 4): one
 * view each, on the function the website's signal calls.
 *
 *   POST /api/app/posts/seen   { ids: ["…", "…"] }
 *
 * Whose feed it is comes from the sign-in; what the app sends is only read as a few numbers, and each is believed
 * only for a post that person may really have in their feed (`countViews`), ten at most. A paused person's views
 * are not counted. Always the same empty answer, counted or not.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const person = asked.person!;
  if (!person.paused && Array.isArray(sent.ids)) {
    try {
      await countViews(person.id, sent.ids.filter((id): id is string => typeof id === "string").slice(0, 10), new Date());
    } catch (error) {
      // Counting never stands in the app's way. Never the error itself: a database error can carry the statement's values.
      console.error(`[post results] the app's views were not counted (${error instanceof Error ? error.name : "unknown error"})`);
    }
  }
  return answer({});
}
