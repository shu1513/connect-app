import { callsForMember } from "@/lib/quality-member/calls";
import { fromMember } from "@/lib/quality-member/switch";
import { videoServerUrl } from "@/lib/video/livekit";

export const dynamic = "force-dynamic";

/**
 * The first private address of the hidden member's program (plans/77-bad-connection-refund.md):
 * "which calls should I be in right now?" Only the program is answered, by its secret; everyone
 * else gets "not found", as if the address were not there. With the switch "off" the answer names
 * no call.
 */
export async function GET(request: Request) {
  if (!fromMember(request.headers)) return new Response("Not found", { status: 404 });
  const calls = await callsForMember(new Date());
  return Response.json({ url: videoServerUrl(), calls }, { headers: { "cache-control": "no-store" } });
}
