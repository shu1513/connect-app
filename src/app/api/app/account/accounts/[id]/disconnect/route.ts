import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import type { AppAccountDone } from "@/lib/app-door/types";
import { disconnectOwn } from "@/lib/profiles/disconnect";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { ProfileError } from "@/lib/profiles/profiles";
import { words } from "@/words/areas";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * "Unlink" beside a connected account, from the photo screen the phone app opens from its Account screen
 * (plans/137-disconnect-an-account.md), on the function the website's Account page calls.
 *
 *   POST /api/app/account/accounts/[id]/disconnect
 *
 * For an account that is not paused, as on the website. An entry is only ever found among the signed-in person's
 * own: someone else's id, or one that is no longer there, takes nothing away and is answered the same. The answer
 * is the website's one sentence when the person's photo came from that account and went with it, and empty
 * otherwise. (A host disconnects on her Hosting screens. Sent here, hers goes through the same rule about an
 * approved host's last confirmed account.)
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id } = await context.params;
  if (!IS_ID.test(id)) return refuse("not_found");
  try {
    return answer({ said: await disconnectOwn(me.id, id, words(asked.language, "accounts")) } satisfies AppAccountDone);
  } catch (error) {
    if (error instanceof ProfileError) return refuseWith("not_valid", error, asked.language);
    console.error("[app account] disconnecting an account failed", error instanceof Error ? error.name : "error");
    // plans/171, part 3: the Hosting screen's own sentence, moved with that screen's.
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
