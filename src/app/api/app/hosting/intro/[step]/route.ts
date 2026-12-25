import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppHostingDone } from "@/lib/app-door/types";
import { removeIntroVideo, saveIntroVideo } from "@/lib/intro/intro";
import { introOutcomeSaid } from "@/lib/intro/words";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { words } from "@/words/areas";

/**
 * A host's intro video, from the phone app (plans/136-host-intro-video.md, part 3), on the functions the website's
 * buttons call:
 *
 *   POST /api/app/hosting/intro/save    { link }   the link she pasted; everything is decided in saveIntroVideo
 *   POST /api/app/hosting/intro/remove             "Remove"
 *
 * For an account that is not paused. The video is only ever the signed-in person's own. A link that was not
 * saved is answered as a refusal with the website's sentence, so that the app keeps what she typed. Every sentence
 * of the answer is said in the asker's language (plans/171, piece 3e).
 */
export async function POST(request: Request, context: { params: Promise<{ step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { step } = await context.params;
  if (step !== "save" && step !== "remove") return refuse("not_found", undefined, undefined, asked.language);
  const own = words(asked.language, "intro");
  try {
    if (step === "remove") {
      await removeIntroVideo(me.id);
      return answer({ said: own.removed } satisfies AppHostingDone);
    }
    const link = ((await request.json().catch(() => null)) as { link?: unknown } | null)?.link;
    const { outcome, name } = await saveIntroVideo({ userId: me.id, link: typeof link === "string" ? link : "" });
    const said = introOutcomeSaid(outcome, name, own, words(asked.language, "accounts"), asked.language);
    return outcome === "saved" ? answer({ said } satisfies AppHostingDone) : refuse("not_valid", said, undefined, asked.language);
  } catch (error) {
    console.error("[app hosting] a step on the intro video failed", error instanceof Error ? error.message : error);
    // plans/171, part 3: the Hosting screen's own sentence, moved with that screen's.
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
