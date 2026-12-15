import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { readChoices } from "@/lib/app-door/people";
import type { AppBlockDone, AppFollowDone } from "@/lib/app-door/types";
import { saveChoices } from "@/lib/follows/emails";
import { follow, FollowError, unfollow } from "@/lib/follows/follows";
import { FOLLOWING_WORDS } from "@/lib/people/people-words";
import { handleProblem, tidyHandle } from "@/lib/profiles/handles";
import { publicProfile } from "@/lib/profiles/profiles";
import { BLOCK_WORDS } from "@/lib/safety/block-words";
import { block, BlockError } from "@/lib/safety/blocks";

const WRONG = FOLLOWING_WORDS.wentWrong;

/** The host a handle belongs to, whatever the state of her page: only ever used to end or adjust the asker's own following. */
async function hostOf(typed: string): Promise<string | null> {
  const handle = tidyHandle(typed);
  if (handleProblem(handle)) return null;
  const [found] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.handle, handle));
  return found?.userId ?? null;
}

/**
 * Following a host, from the phone app (plans/45-phone-apps/05-search-and-a-hosts-page.md,
 * decision 4), on the very functions the website's buttons use:
 *
 *   POST /api/app/hosts/[handle]/follow     follow her (not for a paused person)
 *   POST /api/app/hosts/[handle]/unfollow   stop following, or say "don't follow" before there is a following
 *   POST /api/app/hosts/[handle]/choices    { tellOnline?: boolean, hours?: { from, to } | null }
 *                                           the email about "available now", and its hours (minutes of the day)
 *   POST /api/app/hosts/[handle]/block      block her, from her page (plans/120, decision 29); also for a paused person
 *
 * Who follows comes from the sign-in, never from what is sent. **The choice about emails for new
 * diary posts is not among these, and is never touched from here:** the function underneath
 * changes only what it is handed, so the choice a person made on the website stays as it was.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/[step]">) {
  const { handle, step } = await ctx.params;
  if (step !== "follow" && step !== "unfollow" && step !== "choices" && step !== "block") {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found");
  }
  // Following is for someone who may act; ending it, and switching emails off, also for a paused person (as on the website).
  const asked = await appRequest(request, step === "follow" ? "active" : "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const now = new Date();

  if (step === "follow") {
    try {
      const host = await follow({ followerId: me.id, handle, now });
      const body: AppFollowDone = { words: `You follow ${host.displayName}. When they are available now, you see it on your home page.`, follow: "following" };
      return answer(body);
    } catch (error) {
      if (!(error instanceof FollowError)) console.error("[follows] could not follow", error);
      return refuse("not_valid", error instanceof FollowError ? error.message : WRONG);
    }
  }

  const hostId = await hostOf(handle);
  if (step === "block") {
    try {
      // Only a host whose page anyone may open, as the page offers it. With no such host, a hidden page, or one's own
      // page, this is quietly nothing and answered the same: nothing is given away about a handle, and no block is
      // made that the list of blocked people would then show.
      let words: string = BLOCK_WORDS.done;
      const open = await publicProfile(handle);
      if (open && open.userId !== me.id) {
        const { callsNotCancelled } = await block({ blockerId: me.id, blockedId: open.userId, now });
        if (callsNotCancelled > 0) words = BLOCK_WORDS.notCancelled(callsNotCancelled);
      }
      const body: AppBlockDone = { words };
      return answer(body);
    } catch (error) {
      if (!(error instanceof BlockError)) console.error("[safety] could not block from a host's page in the app", error);
      return refuse("not_valid", error instanceof BlockError ? error.message : BLOCK_WORDS.wrong);
    }
  }
  if (step === "unfollow") {
    try {
      // With no such host this is quietly nothing, and answered the same: nothing is given away about a handle.
      if (hostId) await unfollow({ followerId: me.id, hostId, now });
    } catch (error) {
      console.error("[follows] could not unfollow", error);
      return refuse("not_valid", WRONG);
    }
    // The very same answer whether or not there is such a host, and whatever the state of her page: the app
    // names hosts by their page's name, and an answer that differed would tell which names exist, hidden ones too.
    const body: AppFollowDone = { words: FOLLOWING_WORDS.unfollowed, follow: "ended" };
    return answer(body);
  }

  // The choices, read by the one reading the list "Hosts you follow" uses too (part 17).
  const choice = readChoices(await request.json().catch(() => null));
  if ("problem" in choice) return refuse("not_valid", choice.problem ?? undefined);
  try {
    // A name that is no host's is handed on as a host nobody can follow, so that it is answered by the very same
    // steps, in the same order and with the same sentences, as a host this person does not follow.
    // Only what was sent is handed on. The diary choice is never among it.
    await saveChoices({ followerId: me.id, hostId: hostId ?? "no-such-host", ...choice.given, now });
  } catch (error) {
    if (!(error instanceof FollowError)) console.error("[follows] could not save the choice of emails", error);
    return refuse("not_valid", error instanceof FollowError ? error.message : WRONG);
  }
  return answer({ words: FOLLOWING_WORDS.choicesSaved });
}
