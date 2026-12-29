import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { readChoices } from "@/lib/app-door/people";
import type { AppBlockDone, AppFollowDone } from "@/lib/app-door/types";
import { saveChoices } from "@/lib/follows/emails";
import { follow, FollowError, unfollow } from "@/lib/follows/follows";
import { handleShapeProblem, tidyHandle } from "@/lib/profiles/handles";
import { publicProfile } from "@/lib/profiles/profiles";
import { blockAfterSaid } from "@/lib/safety/block-words";
import { blockSaidIn } from "@/lib/safety/said";
import { block, BlockError } from "@/lib/safety/blocks";
import { words } from "@/words/areas";

/** The host a handle belongs to, whatever the state of her page: only ever used to end or adjust the asker's own following. */
async function hostOf(typed: string): Promise<string | null> {
  const handle = tidyHandle(typed);
  if (handleShapeProblem(handle)) return null;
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
 *
 * A refusal is answered in the language the app asked in (plans/171, piece 2e), and so is everything following says
 * (piece 2f), and what a block answers and is refused with (part 4, piece 4g).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/[step]">) {
  const { handle, step } = await ctx.params;
  if (step !== "follow" && step !== "unfollow" && step !== "choices" && step !== "block") {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found", undefined, undefined, anyone.language);
  }
  // Following is for someone who may act; ending it, and switching emails off, also for a paused person (as on the website).
  const asked = await appRequest(request, step === "follow" ? "active" : "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const now = new Date();
  const said = words(asked.language, "following");
  const WRONG = said.wentWrong;

  if (step === "follow") {
    try {
      await follow({ followerId: me.id, handle, now });
      // No sentence (the founder, 21 December 2026): the button that changes says it. The key stays for apps from before.
      const body: AppFollowDone = { words: "", follow: "following" };
      return answer(body);
    } catch (error) {
      if (!(error instanceof FollowError)) console.error("[follows] could not follow", error);
      return error instanceof FollowError ? refuseWith("not_valid", error, asked.language) : refuse("not_valid", WRONG, undefined, asked.language);
    }
  }

  const hostId = await hostOf(handle);
  if (step === "block") {
    const blockSaid = blockSaidIn(asked.language);
    try {
      // Only a host whose page anyone may open, as the page offers it. With no such host, a hidden page, or one's own
      // page, this is quietly nothing and answered the same: nothing is given away about a handle, and no block is
      // made that the list of blocked people would then show.
      let words: string = blockSaid.own.done;
      const open = await publicProfile(handle);
      if (open && open.userId !== me.id) words = blockAfterSaid(blockSaid, await block({ blockerId: me.id, blockedId: open.userId, now }));
      const body: AppBlockDone = { words };
      return answer(body);
    } catch (error) {
      if (!(error instanceof BlockError)) console.error("[safety] could not block from a host's page in the app", error);
      return error instanceof BlockError ? refuseWith("not_valid", error, asked.language) : refuse("not_valid", blockSaid.shared.wrong, undefined, asked.language);
    }
  }
  if (step === "unfollow") {
    try {
      // With no such host this is quietly nothing, and answered the same: nothing is given away about a handle.
      if (hostId) await unfollow({ followerId: me.id, hostId, now });
    } catch (error) {
      console.error("[follows] could not unfollow", error);
      return refuse("not_valid", WRONG, undefined, asked.language);
    }
    // The very same answer whether or not there is such a host, and whatever the state of her page: the app
    // names hosts by their page's name, and an answer that differed would tell which names exist, hidden ones too.
    const body: AppFollowDone = { words: "", follow: "ended" };
    return answer(body);
  }

  // The choices, read by the one reading the list "Hosts I follow" uses too (part 17).
  const choice = readChoices(await request.json().catch(() => null), asked.language);
  if ("problem" in choice) return refuse("not_valid", choice.problem ?? undefined, undefined, asked.language);
  try {
    // A name that is no host's is handed on as a host nobody can follow, so that it is answered by the very same
    // steps, in the same order and with the same sentences, as a host this person does not follow.
    // Only what was sent is handed on. The diary choice is never among it.
    await saveChoices({ followerId: me.id, hostId: hostId ?? "no-such-host", ...choice.given, now });
  } catch (error) {
    if (!(error instanceof FollowError)) console.error("[follows] could not save the choice of emails", error);
    return error instanceof FollowError ? refuseWith("not_valid", error, asked.language) : refuse("not_valid", WRONG, undefined, asked.language);
  }
  return answer({ words: said.choicesSaved });
}
