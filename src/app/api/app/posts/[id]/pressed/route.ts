import { answer, appRequest } from "@/lib/app-door/gate";
import { notePress } from "@/lib/posts/result-counting";

/**
 * The person pressed a host's name on a post in the app's home feed (plans/161-post-results.md, R2 and part 4), on
 * the function the website's signal calls.
 *
 *   POST /api/app/posts/[id]/pressed
 *
 * Who pressed comes from the sign-in; the number in the address is believed only for a post that person may really
 * have in their feed (`notePress`). A paused person's presses are not counted. Always the same empty answer.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const { id } = await context.params;
  const person = asked.person!;
  if (!person.paused) {
    try {
      await notePress(person.id, id, new Date());
    } catch (error) {
      console.error(`[post results] the app's press was not counted (${error instanceof Error ? error.name : "unknown error"})`);
    }
  }
  return answer({});
}
