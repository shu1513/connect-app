import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppHostingDone } from "@/lib/app-door/types";
import { removeIntroVideo, saveIntroVideo } from "@/lib/intro/intro";
import { INTRO_WORDS } from "@/lib/intro/words";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";

/**
 * A host's intro video, from the phone app (plans/136-host-intro-video.md, part 3), on the functions the website's
 * buttons call:
 *
 *   POST /api/app/hosting/intro/save    { link }   the link she pasted; everything is decided in saveIntroVideo
 *   POST /api/app/hosting/intro/remove             "Remove"
 *
 * For an account that is not paused. The video is only ever the signed-in person's own. A link that was not
 * saved is answered as a refusal with the website's sentence, so that the app keeps what she typed.
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  if (step !== "save" && step !== "remove") return refuse("not_found");
  try {
    if (step === "remove") {
      await removeIntroVideo(me.id);
      return answer({ said: INTRO_WORDS.removed } satisfies AppHostingDone);
    }
    const link = ((await request.json().catch(() => null)) as { link?: unknown } | null)?.link;
    const { outcome, name } = await saveIntroVideo({ userId: me.id, link: typeof link === "string" ? link : "" });
    const said = INTRO_WORDS.outcome(outcome, name);
    return outcome === "saved" ? answer({ said } satisfies AppHostingDone) : refuse("not_valid", said);
  } catch (error) {
    console.error("[app hosting] a step on the intro video failed", error instanceof Error ? error.message : error);
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
