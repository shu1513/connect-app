import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { switchesForApps } from "@/lib/app-door/start";
import { readMarks } from "@/lib/home/wait-hours";
import { hostProfileFor } from "@/lib/profiles/host-page";
import { saveWait, WaitError } from "@/lib/waits/waits";
import { words } from "@/words/areas";

/**
 * "Tell me when a time opens", from the phone app (plans/149-tell-me-when-a-time-opens.md, part 3), on the very
 * function the website's small week uses:
 *
 *   POST /api/app/hosts/[handle]/wait   { marks: number[], timeZone: string, length: number, waitId?: string }
 *
 * `marks`: the hours of the week he marked (src/lib/home/wait-hours.ts), on the clock of `timeZone`. `waitId`: the
 * hours he is changing, as the host's screen sent them; hours that are gone by now (he booked, or stopped it
 * elsewhere) are not brought back. Who asks comes from the sign-in, never from what is sent. Every "no" has the
 * website's own words, in the language the app asked in (plans/171, piece 2f), and none of them says whether there
 * is such a host or a block.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/wait">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { handle } = await ctx.params;
  const sent = (await request.json().catch(() => null)) as { marks?: unknown; timeZone?: unknown; length?: unknown; waitId?: unknown } | null;
  const marks = readMarks(sent?.marks);
  const said = words(asked.language, "notify");
  const refusals = words(asked.language, "notify-refusals");
  if (!marks) return refuse("not_valid", refusals.noMarks, undefined, asked.language);
  // Only for a host whose screen the app opens for him: with memberships switched off for the apps nobody is a member
  // here (host-page.ts), and a page that only a member may open takes no hours from an app either.
  if (!(await hostProfileFor(switchesForApps(asked.switches).memberships === "off" ? null : asked.person!, handle))) return refuse("not_valid", refusals.notNow, undefined, asked.language);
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
    return saved ? answer({ words: said.nowSaved }) : refuse("not_valid", refusals.notNow, undefined, asked.language);
  } catch (error) {
    if (!(error instanceof WaitError)) console.error(`[time waits] could not save from the app (${error instanceof Error ? error.name : "unknown error"})`);
    return error instanceof WaitError ? refuseWith("not_valid", error, asked.language) : refuse("not_valid", said.wentWrong, undefined, asked.language);
  }
}
