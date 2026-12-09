import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppHostingDone } from "@/lib/app-door/types";
import { ACCOUNT_WORDS, accountReadyWords, HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES, toldAtConfirm } from "@/lib/posts/views";
import { slideWords } from "@/lib/posts/words";
import { chooseHeading, ProfileError, removeSocialName, socialNameReady, switchVideos, USE_TIKTOK_SIGN_IN, USE_YOUTUBE_SIGN_IN } from "@/lib/profiles/profiles";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The buttons beside a social media account, from the phone app
 * (plans/45-phone-apps/14-becoming-a-host.md, second piece), on the functions the website's
 * buttons call:
 *
 *   POST /api/app/hosting/accounts/[id]/ready    "Check now" or "I've done it": which of the two
 *                                                it is, is decided by the server from the entry
 *   POST /api/app/hosting/accounts/[id]/remove   with the rule about an approved host's last
 *                                                confirmed account as the server has it
 *   POST /api/app/hosting/accounts/[id]/heading  "Use as my heading" (plans/62-stand-in-hosts.md, "Heading
 *                                                choice"): only an account that counts for her page
 *   POST /api/app/hosting/accounts/[id]/videos-on   the slide "Show my new YouTube videos on Connect"
 *   POST /api/app/hosting/accounts/[id]/videos-off  (plans/103-new-videos-as-posts.md, part 3), on the function
 *                                                the website's slide calls; the answer is its sentence
 *
 * For an account that is not paused. An entry is only ever found among the signed-in person's own.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string; step: string }> }) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id, step } = await context.params;
  if (!IS_ID.test(id) || (step !== "ready" && step !== "remove" && step !== "heading" && step !== "videos-on" && step !== "videos-off")) return refuse("not_found");
  try {
    if (step === "videos-on" || step === "videos-off") {
      // The slide moves a network's videos, and the network is the one of this entry of hers: nothing else is taken from the app.
      const [mine] = await db
        .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, me.id)));
      if (!mine || !isPostNetwork(mine.network)) return refuse("not_found");
      const { outcome, code } = await switchVideos(me.id, mine.network, step === "videos-on");
      return answer({ said: slideWords(outcome, NETWORK_NAMES[mine.network], mine.nameKey, code) } satisfies AppHostingDone);
    }
    if (step === "remove") {
      await removeSocialName(me.id, id);
      return answer({ said: ACCOUNT_WORDS.removed } satisfies AppHostingDone);
    }
    if (step === "heading") {
      await chooseHeading(me.id, id);
      return answer({ said: ACCOUNT_WORDS.headingChanged } satisfies AppHostingDone);
    }
    const { outcome, network, nameKey } = await socialNameReady(me.id, id);
    // Her new videos are shown from this moment, and she is told so here too (plans/103-new-videos-as-posts.md, the founder's decision).
    return answer({ said: accountReadyWords(outcome, network, nameKey) + (await toldAtConfirm(me.id, outcome, network, "app")) } satisfies AppHostingDone);
  } catch (error) {
    // (A TikTok entry pressed after TikTok's sign-in was switched on: the server names a button the app does not have.)
    if (error instanceof ProfileError) return refuse("not_valid", error.message === USE_TIKTOK_SIGN_IN ? ACCOUNT_WORDS.tiktokOnWebsite : error.message === USE_YOUTUBE_SIGN_IN ? ACCOUNT_WORDS.youtubeOnWebsite : error.message);
    console.error("[app hosting] a step on an account failed", error instanceof Error ? error.message : error);
    return refuse("not_valid", HOSTING_WORDS.wentWrong);
  }
}
