import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { WAIT_WORDS } from "@/lib/home/wait-hours";
import { handleProblem, tidyHandle } from "@/lib/profiles/handles";
import { stopWait } from "@/lib/waits/waits";

/**
 * Stops "Tell me when a time opens" for one host, from the phone app (plans/149, part 3):
 *
 *   POST /api/app/hosts/[handle]/wait/stop
 *
 * Anyone may stop their own, also with a paused account. The host is found whatever the state of her page, and the
 * answer is the same whether or not there is such a host or such a wait: nothing is given away about a handle.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/wait/stop">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const handle = tidyHandle((await ctx.params).handle);
  try {
    const [host] = handleProblem(handle) ? [] : await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.handle, handle));
    if (host) await stopWait({ customerId: asked.person!.id, hostId: host.userId });
  } catch (error) {
    console.error(`[time waits] could not stop from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", WAIT_WORDS.wentWrong);
  }
  return answer({ words: WAIT_WORDS.nowStopped });
}
