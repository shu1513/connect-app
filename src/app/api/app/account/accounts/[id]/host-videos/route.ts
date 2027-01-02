import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppAccountDone } from "@/lib/app-door/types";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES } from "@/lib/posts/views";
import { slideSaid } from "@/lib/posts/words";
import { signInOnFor } from "@/lib/profiles/sign-ins";
import { setVideosSlide } from "@/lib/profiles/videos-slide";
import { words } from "@/words/areas";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The one slide "Show my YouTube videos", from the phone app (plans/205-one-videos-slide.md), on the function the
 * website's slide calls: a person's newest videos for the hosts they book (plans/166-a-customers-videos-for-his-host.md,
 * rules 1 to 4) and, for a host, her new videos as posts on her page (plans/103-new-videos-as-posts.md).
 *
 *   POST /api/app/account/accounts/[id]/host-videos     { on: true | false, channel: "<what the screen was sent>" }
 *
 * For someone with no host profile it stands on the photo screen beside the linked channel; for a host, on her
 * accounts screen. A paused account can send it too: it is theirs to switch off at any time. "On" goes through only
 * for an account of the asker's own, and only while it is still the channel the screen showed; "off" always. A host
 * is told what became of her posts, in her language; otherwise nothing is said: the app reads its screen again and
 * shows the slide as it now stands.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { on?: unknown; channel?: unknown } | null;
  if (!IS_ID.test(id) || !body || typeof body.on !== "boolean" || typeof body.channel !== "string" || body.channel.length > 100) return refuse("not_valid");
  try {
    const moved = await setVideosSlide({ userId: me.id, accountId: id, channel: body.channel, on: body.on, paused: Boolean(me.paused) });
    const said = moved?.posts ? slideSaid(moved.posts, isPostNetwork(moved.network) ? NETWORK_NAMES[moved.network] : moved.network, moved.nameKey, signInOnFor(moved.network), words(asked.language, "videos"), words(asked.language, "accounts"), asked.language) : "";
    return answer({ said } satisfies AppAccountDone);
  } catch (error) {
    console.error("[app account] the videos slide could not be moved", error instanceof Error ? error.name : "error");
    // "Something went wrong. …" is the Following page's word (a sentence stands once).
    return refuse("not_valid", words(asked.language, "following").wentWrong, undefined, asked.language);
  }
}
