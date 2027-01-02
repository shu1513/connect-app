import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { signInOnFor } from "@/lib/profiles/sign-ins";
import type { AppHostingDone } from "@/lib/app-door/types";
import { and, eq } from "drizzle-orm";
import { setShown } from "@/lib/customer-videos/shown";
import { db, schema } from "@/db";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES } from "@/lib/posts/views";
import { slideSaid } from "@/lib/posts/words";
import { chooseHeading, ProfileError, removeSocialName, switchVideos } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The buttons beside a social media account, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, second piece), on the functions the website's
 * buttons call:
 *
 *   POST /api/app/hosting/accounts/[id]/remove   with the rule about an approved host's last
 *                                                confirmed account as the server has it
 *   POST /api/app/hosting/accounts/[id]/heading  "Use as my heading" (plans/62-stand-in-hosts.md, "Heading
 *                                                choice"): only an account that counts for her page
 *   POST /api/app/hosting/accounts/[id]/videos-on   the slide "Show my new YouTube videos on Connect"
 *   POST /api/app/hosting/accounts/[id]/videos-off  (plans/103-new-videos-as-posts.md, part 3), on the function
 *                                                the website's slide calls; the answer is its sentence
 *
 * For an account that is not paused. An entry is only ever found among the signed-in person's own. Every sentence
 * of the answer is said in the asker's language (plans/171, piece 3e).
 */
export async function POST(request: Request, context: { params: Promise<{ id: string; step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id, step } = await context.params;
  if (!IS_ID.test(id) || (step !== "remove" && step !== "heading" && step !== "videos-on" && step !== "videos-off")) return refuse("not_found", undefined, undefined, asked.language);
  const said = words(asked.language, "accounts");
  try {
    if (step === "videos-on" || step === "videos-off") {
      // The slide moves a network's videos, and the network is the one of this entry of hers: nothing else is taken from the app.
      const [mine] = await db
        .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, me.id)));
      if (!mine || !isPostNetwork(mine.network)) return refuse("not_found", undefined, undefined, asked.language);
      // An app from before the one slide (plans/205-one-videos-slide.md) presses this. Its "off" switches off both
      // halves, so that off means nothing is shown; its "on" moves her posts only, as it always did.
      if (step === "videos-off") await setShown(me.id, id, "", false, new Date());
      const { outcome } = await switchVideos(me.id, mine.network, step === "videos-on");
      return answer({ said: slideSaid(outcome, NETWORK_NAMES[mine.network], mine.nameKey, signInOnFor(mine.network), words(asked.language, "videos"), said, asked.language) } satisfies AppHostingDone);
    }
    if (step === "remove") {
      // As the website's button (src/app/host/actions.ts, `removeSocial`): "Instagram unlinked.", and where her
      // profile photo went with the account, the app is told so and opens her photo screen.
      const gone = await removeSocialName(me.id, id);
      const unlinked = gone ? say(said.unlinked, { network: isNetwork(gone.network) ? NETWORKS[gone.network].label : gone.network }, asked.language) : said.removed;
      return answer({ said: unlinked, ...(gone?.photoGone ? { photoGone: true as const } : {}) } satisfies AppHostingDone);
    }
    await chooseHeading(me.id, id);
    return answer({ said: said.headingChanged } satisfies AppHostingDone);
  } catch (error) {
    if (error instanceof ProfileError) return refuseWith("not_valid", error, asked.language);
    console.error("[app hosting] a step on an account failed", error instanceof Error ? error.message : error);
    // "Something went wrong. …" is the Following page's word (a sentence stands once).
    return refuse("not_valid", words(asked.language, "following").wentWrong, undefined, asked.language);
  }
}
