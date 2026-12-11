import type { BetterAuthOptions } from "better-auth";
import { answer, appRequest } from "@/lib/app-door/gate";
import { auth } from "@/lib/auth";
import { countVisit } from "@/lib/visits/count";
import { visitorAddress } from "@/lib/visits/rules";

/**
 * The phone app's small signal that a host's page was opened (plans/72-page-visits.md, part 2): sent once for each
 * opening of the page, not with the reading the app repeats every minute. For anyone, signed in or not.
 *
 * It hands on to the one counting the website uses (src/lib/visits/count.ts), which decides everything: the
 * founder's switch, whether the page is open to all, and that a host's own visit does not count. The robot names
 * are not asked: only the app comes through this gate. For the "browser's name" it takes what the app says about
 * itself (the kind of phone and the app's version; choice P). The internet address goes into the scramble and
 * nowhere else, also not to a log.
 *
 * Always the same answer, counted or not: an empty answer in the door's usual form. Not an answer with no body at
 * all: the app's one way of asking reads that as "cannot reach Connect".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/visit">) {
  const asked = await appRequest(request, "anyone");
  if (asked instanceof Response) return asked;
  const { handle } = await ctx.params;
  try {
    await countVisit({
      handle: handle.slice(0, 100),
      // The login itself, as the website's signal reads it: a host who has "18 and terms" still to do is still the host.
      viewerId: asked.person?.id ?? null,
      from: "app",
      address: visitorAddress(request.headers, (auth.options as BetterAuthOptions).advanced?.ipAddress),
      // Nobody reads this: it is part of the mark that counts a phone once a day (visits/count.ts). It keeps the
      // old name on purpose, so a new name for the app never counts the same phone a second time that day.
      browser: `Connect app ${asked.client.platform} ${asked.client.version}`,
    });
  } catch (error) {
    // Never the error itself: a database error can carry the statement's values.
    console.error(`[visits] counting a visit from the app failed (${error instanceof Error ? error.name : "unknown error"})`);
  }
  return answer({});
}
