import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";
import { readMarks, WAIT_WORDS } from "@/lib/home/wait-hours";
import { hostProfileFor } from "@/lib/profiles/host-page";
import { saveWait, WaitError } from "@/lib/waits/waits";

/**
 * "Tell me when a time opens", from the phone app (plans/149-tell-me-when-a-time-opens.md, part 3), on the very
 * function the website's small week uses:
 *
 *   POST /api/app/hosts/[handle]/wait   { marks: number[], timeZone: string, length: number, waitId?: string }
 *
 * `marks`: the hours of the week he marked (src/lib/home/wait-hours.ts), on the clock of `timeZone`. `waitId`: the
 * hours he is changing, as the host's screen sent them; hours that are gone by now (he booked, or stopped it
 * elsewhere) are not brought back. Who asks comes from the sign-in, never from what is sent. Every "no" has the
 * website's own words, and none of them says whether there is such a host or a block.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/wait">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { handle } = await ctx.params;
  const sent = (await request.json().catch(() => null)) as { marks?: unknown; timeZone?: unknown; length?: unknown; waitId?: unknown } | null;
  const marks = readMarks(sent?.marks);
  if (!marks) return refuse("not_valid", WAIT_WORDS.noMarks);
  // Only for a host whose screen the app opens for him: with memberships switched off for the apps nobody is a member
  // here (host-page.ts), and a page that only a member may open takes no hours from an app either.
  if (!(await hostProfileFor(switchesForApps(asked.switches).memberships === "off" ? null : asked.person!, handle))) return refuse("not_valid", WAIT_WORDS.notNow);
  try {
    const saved = await saveWait({
      customerId: asked.person!.id,
      handle,
      marks,
      timeZone: typeof sent?.timeZone === "string" ? sent.timeZone : "",
      lengthMinutes: Number(sent?.length),
      now: new Date(),
      waitId: typeof sent?.waitId === "string" && sent.waitId ? sent.waitId : null,
    });
    return saved ? answer({ words: WAIT_WORDS.nowSaved }) : refuse("not_valid", WAIT_WORDS.notNow);
  } catch (error) {
    if (!(error instanceof WaitError)) console.error(`[time waits] could not save from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return refuse("not_valid", error instanceof WaitError ? error.message : WAIT_WORDS.wentWrong);
  }
}
