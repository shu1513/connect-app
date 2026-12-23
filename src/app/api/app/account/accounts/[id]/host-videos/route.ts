import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone } from "@/lib/app-door/types";
import { setShown } from "@/lib/customer-videos/shown";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A person's own slide "Show my newest videos to hosts I book", from the phone app
 * (plans/166-a-customers-videos-for-his-host.md, rules 1 to 4), on the function the website's slide calls.
 *
 *   POST /api/app/account/accounts/[id]/host-videos     { on: true | false, channel: "<what the screen was sent>" }
 *
 * For someone with no host profile it stands on the photo screen beside the linked channel; for a host, on her
 * accounts screen. A paused account can send it too: it is theirs to switch off at any time. "On" goes through only
 * for an account of the asker's own, and only while it is still the channel the screen showed; "off" always. Nothing
 * is said afterwards: the app reads its screen again and shows the slide as it now stands.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { on?: unknown; channel?: unknown } | null;
  if (!IS_ID.test(id) || !body || typeof body.on !== "boolean" || typeof body.channel !== "string" || body.channel.length > 100) return refuse("not_valid");
  await setShown(me.id, id, body.channel, body.on, new Date());
  return answer({ said: "" } satisfies AppAccountDone);
}
