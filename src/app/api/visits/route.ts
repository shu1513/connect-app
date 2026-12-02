import type { BetterAuthOptions } from "better-auth";
import { auth } from "@/lib/auth";
import { fromThisSite } from "@/lib/same-site";
import { signedInFrom } from "@/lib/session";
import { countVisit } from "@/lib/visits/count";
import { visitorAddress } from "@/lib/visits/rules";

/** The same answer every time, with nothing in it: nobody learns which handles exist, or whether they were already counted (choice H). */
const nothing = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/**
 * The small signal a host's page sends from the visitor's browser once it is in front of them
 * (plans/72-page-visits.md, part 1; src/components/visit-signal.tsx). Only this signal counts a visit, so a robot
 * that fetches the page for a link's preview and never runs its script drops out by itself.
 *
 * Only from one of our own pages. A POST, because an older iPhone's browser says where a request comes from only
 * with a POST. Who is logged in is read without extending the login (reading never writes), and only so that a
 * host's own visit is not counted. The internet address goes into the scramble and nowhere else, also not to a log.
 */
export async function POST(request: Request) {
  try {
    if (!fromThisSite(request.headers)) return nothing();
    const sent: unknown = await request.json().catch(() => null);
    const handle = sent && typeof sent === "object" && "handle" in sent && typeof sent.handle === "string" ? sent.handle.slice(0, 100) : "";
    if (!handle) return nothing();
    const viewer = await signedInFrom(request.headers, { renew: false });
    await countVisit({
      handle,
      viewerId: viewer?.id ?? null,
      from: "website",
      // By the login tool's own rule and settings (the hosting company's machines are named there, once it is chosen).
      address: visitorAddress(request.headers, (auth.options as BetterAuthOptions).advanced?.ipAddress),
      browser: request.headers.get("user-agent") ?? "",
    });
  } catch (error) {
    // Never the error itself: a database error can carry the statement's values.
    console.error(`[visits] counting a visit failed (${error instanceof Error ? error.name : "unknown error"})`);
  }
  return nothing();
}
